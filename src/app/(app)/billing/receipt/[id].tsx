import { router, Stack, useLocalSearchParams } from 'expo-router';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { RecordActions, RecordChanges } from '@/components/records';
import { Button, Card, Divider, Empty, Field, FieldRow, Row, Screen, T } from '@/components/ui';
import { userById } from '@/data/master';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { ledgerFor } from '@/lib/billing';
import { fmtDateTime, fmtMoney } from '@/lib/format';
import { esc, printHtml, printPage } from '@/lib/print';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

export default function Receipt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const pay = useStore((s) => s.payments.find((p) => p.id === id));
  const patient = useStore((s) => s.patients.find((p) => p.id === pay?.patientId));
  const visits = useStore((s) => s.visits);
  const payments = useStore((s) => s.payments);
  const logAccess = useStore((s) => s.logAccess);
  const entry = pay && patient && ({ kind: 'Receipt', recordId: pay.id, patientId: patient.id, patientName: patient.name, detail: pay.receiptNo } as const);
  useLogView(entry, !!patient && canSeePatient(me, patient));

  if (!pay || !patient || !entry) return <Empty title="Receipt not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;

  const ledger = ledgerFor(patient.id, visits, payments);
  const by = userById(pay.receivedBy);

  const print = () => {
    logAccess({ ...entry, action: 'print' });
    return printHtml(
      printPage(
        `Receipt ${pay.receiptNo}`,
        `<h2>Payment receipt</h2>
<div class="grid">
  <div><span class="muted">Receipt no.</span><br><b>${pay.receiptNo}</b></div>
  <div><span class="muted">Date</span><br>${fmtDateTime(pay.at)}</div>
  <div><span class="muted">Patient</span><br><b>${esc(patient.name)}</b> · ${patient.id}</div>
  <div><span class="muted">Mobile</span><br>${patient.mobile}</div>
</div>
<table>
  <tr><th>Description</th><th class="r">Amount</th></tr>
  <tr><td>Payment received (${pay.mode}${pay.reference ? ' · ' + esc(pay.reference) : ''})</td><td class="r">${fmtMoney(pay.amount)}</td></tr>
  ${pay.concession ? `<tr><td>Concession${pay.concessionReason ? ' – ' + esc(pay.concessionReason) : ''}</td><td class="r">${fmtMoney(pay.concession)}</td></tr>` : ''}
  <tr class="total"><td>Balance due after this receipt</td><td class="r">${fmtMoney(ledger.due)}</td></tr>
</table>
<div class="sign"><div class="muted">Received by: ${esc(by?.name)}</div><div>Authorised signatory</div></div>`,
      ),
    );
  };

  return (
    <Screen maxWidth={640}>
      <Stack.Screen options={{ title: `Receipt ${pay.receiptNo}` }} />
      <Card style={{ gap: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="h2">{fmtMoney(pay.amount)}</T>
          <T variant="muted">{pay.receiptNo}</T>
        </Row>
        <Divider />
        <FieldRow>
          <Field label="Patient" value={`${patient.name} · ${patient.id}`} />
          <Field label="Date" value={fmtDateTime(pay.at)} />
        </FieldRow>
        <FieldRow>
          <Field label="Mode" value={pay.mode + (pay.reference ? ` · ${pay.reference}` : '')} />
          <Field label="Received by" value={by?.name} />
        </FieldRow>
        {pay.concession > 0 && <Field label="Concession" value={`${fmtMoney(pay.concession)}${pay.concessionReason ? ' – ' + pay.concessionReason : ''}`} />}
        <Row style={{ justifyContent: 'space-between', backgroundColor: ledger.due ? '#FEF3C7' : C.primarySoft, padding: 10, borderRadius: 10 }}>
          <T style={{ fontWeight: '700' }}>Current balance due</T>
          <T style={{ fontWeight: '800' }}>{fmtMoney(ledger.due)}</T>
        </Row>
      </Card>
      <CustomDetails form="payment" value={pay.custom} />
      <Row gap={10} wrap style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" icon="folder-open" title="Patient file" onPress={() => router.push(`/patients/${patient.id}`)} />
        <Button icon="print" title="Print / share" onPress={print} />
        <RecordActions k="payments" id={pay.id} name={`receipt ${pay.receiptNo}`} onEdit={() => router.push(`/billing/collect?id=${pay.id}`)} back={`/patients/${patient.id}`} />
      </Row>
      <RecordChanges k="payments" id={pay.id} />
    </Screen>
  );
}
