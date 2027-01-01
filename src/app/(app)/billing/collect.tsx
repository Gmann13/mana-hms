import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { CustomFields } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { askReason, DateField, PatientPicker } from '@/components/pickers';
import { toothLabel } from '@/components/teeth';
import { Button, ChipSelect, Columns, Divider, Empty, FieldRow, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { CustomValues, Patient, PaymentMode } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { ledgerFor } from '@/lib/billing';
import { dayKey, fmtDate, fmtMoney, toDate } from '@/lib/format';
import { cleanCustom, useDefaultOption, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

/** Collect a payment, or with ?id=… correct a recorded one (admins only). */
export default function CollectPayment() {
  const { patientId, id } = useLocalSearchParams<{ patientId?: string; id?: string }>();
  const me = useMe()!;
  const st = useStore();
  const existing = st.payments.find((p) => p.id === id);
  const [patient, setPatient] = useState<Patient | undefined>(st.patients.find((p) => p.id === (existing?.patientId ?? patientId)));
  // While correcting a payment, the account is shown as it stands without it.
  const ledger = patient ? ledgerFor(patient.id, st.visits, existing ? st.payments.filter((p) => p !== existing) : st.payments) : undefined;
  const [date, setDate] = useState<string | undefined>(existing && dayKey(existing.at));
  const [amount, setAmount] = useState(existing ? String(existing.amount) : ledger?.due ? String(ledger.due) : '');
  const [concession, setConcession] = useState(existing?.concession ? String(existing.concession) : '');
  const [reason, setReason] = useState(existing?.concessionReason ?? '');
  const setup = useFormSetup('payment');
  const modes = useOptions('paymentMode', existing?.mode);
  const firstMode = useDefaultOption('paymentMode', 'Cash');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});
  const [mode, setMode] = useState<PaymentMode>(existing?.mode ?? firstMode);
  const [reference, setReference] = useState(existing?.reference ?? '');
  const [error, setError] = useState('');

  const amt = Number(amount) || 0;
  const conc = Number(concession) || 0;

  if (patient && !canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Payment" />;

  if (id && me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" text="Ask an admin to correct a payment." />;
  if (id && !existing) return <Empty title="Receipt not found" />;

  const save = async () => {
    if (!patient || !ledger) return setError('Choose a patient');
    if (amt <= 0 && conc <= 0) return setError('Enter an amount');
    if (conc > 0 && !reason.trim()) return setError('Give a reason for the concession');
    if (amt + conc > ledger.due && ledger.due > 0) return setError(`Amount plus concession is more than the due of ${fmtMoney(ledger.due)}`);
    if ((mode === 'UPI' || mode === 'Card') && !reference.trim()) return setError(`Enter the ${mode} transaction reference`);
    const [missing] = setup.check({}, custom);
    if (missing) return setError(missing);
    const values = {
      amount: amt,
      concession: conc,
      concessionReason: reason.trim() || undefined,
      mode,
      reference: reference.trim() || undefined,
      custom: cleanCustom(custom),
    };
    if (existing) {
      const comment = await askReason({ title: `Save changes to receipt ${existing.receiptNo}?` });
      if (!comment) return;
      // A new day keeps the time of day, so the order of receipts stays sensible.
      const at = date ? toDate(date) : new Date(existing.at);
      const old = new Date(existing.at);
      at.setHours(old.getHours(), old.getMinutes(), old.getSeconds(), old.getMilliseconds());
      st.updateRecord('payments', existing.id, { ...values, reference: mode === 'Cash' ? undefined : values.reference, at: at.toISOString() }, comment);
      st.showToast('Receipt updated');
      router.replace(`/billing/receipt/${existing.id}`);
      return;
    }
    const pay = st.addPayment({ ...values, patientId: patient.id });
    st.showToast(`Received ${fmtMoney(amt)} · receipt ${pay.receiptNo}`);
    router.replace(`/billing/receipt/${pay.id}`);
  };

  return (
    <Screen
      maxWidth={1000}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack('/billing')} />
          <Button title={existing ? 'Save changes' : `Receive ${fmtMoney(amt)}`} icon="checkmark" onPress={save} disabled={!patient} />
        </FooterBar>
      }>
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>• {error}</T>
        </View>
      )}
      {existing && <Stack.Screen options={{ title: `Edit Receipt ${existing.receiptNo}` }} />}
      {!patientId && !existing && (
        <PatientPicker
          value={patient}
          onChange={(p) => {
            setPatient(p);
            const due = ledgerFor(p.id, st.visits, st.payments).due;
            setAmount(due ? String(due) : '');
          }}
        />
      )}

      {patient && ledger && (
        <Columns>
          <Section title={`Account · ${patient.name}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="muted">Billed</T>
              <T>{fmtMoney(ledger.billed)}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="muted">Paid</T>
              <T>{fmtMoney(ledger.paid)}</T>
            </Row>
            {ledger.concession > 0 && (
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="muted">Concessions</T>
                <T>{fmtMoney(ledger.concession)}</T>
              </Row>
            )}
            <Row style={{ justifyContent: 'space-between', backgroundColor: ledger.due ? '#FEF3C7' : C.primarySoft, padding: 10, borderRadius: 10 }}>
              <T style={{ fontWeight: '700' }}>Due</T>
              <T style={{ fontWeight: '800', fontSize: 18 }}>{fmtMoney(ledger.due)}</T>
            </Row>
            <Divider />
            <T variant="label">Charges</T>
            {ledger.charges.length === 0 && <T variant="muted">No charges yet.</T>}
            {ledger.charges.slice(0, 8).map(({ visit, amount: a }) => (
              <View key={visit.id} style={{ gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T style={{ flex: 1 }} numberOfLines={1}>
                    {fmtDate(visit.date)} · {deptById(visit.departmentId).short}
                  </T>
                  <T style={{ fontWeight: '600' }}>{fmtMoney(a)}</T>
                </Row>
                <T variant="small" numberOfLines={1}>
                  {visit.procedures.map((p) => p.name + (p.tooth ? ` (${toothLabel(p.tooth)})` : '')).join(', ')}
                </T>
              </View>
            ))}
          </Section>

          <Section title="Payment">
            <FieldRow>
              <Input label="Amount received (₹)" required value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ''))} keyboardType="number-pad" />
              <Input label="Concession (₹)" value={concession} onChangeText={(t) => setConcession(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="0" />
            </FieldRow>
            {conc > 0 && <Input label="Concession reason" required value={reason} onChangeText={setReason} placeholder="e.g. Senior citizen, staff family, HOD approved" />}
            {existing && <DateField label="Date" required value={date} onChange={(d) => setDate(d ?? date)} />}
            <ChipSelect label="Mode" value={mode} onChange={setMode} options={modes} />
            {mode !== 'Cash' && (
              <Input
                label={mode === 'Insurance' ? 'Claim / policy no.' : 'Transaction reference'}
                required={mode === 'UPI' || mode === 'Card'}
                value={reference}
                onChangeText={setReference}
              />
            )}
            <CustomFields form="payment" value={custom} onChange={setCustom} />
            {ledger.due > 0 && (
              <Row wrap gap={8}>
                <Button small variant="secondary" title="Full due" onPress={() => setAmount(String(ledger.due - conc))} />
                <Button small variant="secondary" title="Half" onPress={() => setAmount(String(Math.round((ledger.due - conc) / 2)))} />
              </Row>
            )}
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="muted">Balance after this payment</T>
              <T style={{ fontWeight: '700' }}>{fmtMoney(Math.max(0, ledger.due - amt - conc))}</T>
            </Row>
          </Section>
        </Columns>
      )}
    </Screen>
  );
}
