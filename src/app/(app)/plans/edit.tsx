import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { BlockedForm } from '@/components/access';
import { CustomFields } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { ProcedurePicker } from '@/components/procedures';
import { ToothField } from '@/components/teeth';
import { askReason } from '@/components/pickers';
import { Badge, Button, ChipSelect, Divider, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { CustomValues, DepartmentId, PlanItem } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { fmtMoney } from '@/lib/format';
import { cleanCustom, useDepartmentOptions, useFormSetup } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

/** Create or edit a treatment plan: an ordered list of procedures with an estimate. */
export default function EditPlan() {
  const { patientId, id } = useLocalSearchParams<{ patientId?: string; id?: string }>();
  const me = useMe()!;
  const existing = useStore((s) => s.plans.find((p) => p.id === id));
  const patient = useStore((s) => s.patients.find((p) => p.id === (existing?.patientId ?? patientId)));
  const savePlan = useStore((s) => s.savePlan);
  const showToast = useStore((s) => s.showToast);

  const [title, setTitle] = useState(existing?.title ?? 'Treatment plan');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const setup = useFormSetup('plan');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});
  const [items, setItems] = useState<PlanItem[]>(existing?.items ?? []);
  const [dept, setDept] = useState<DepartmentId>(patient?.departmentId === 'opd' ? 'endo' : (patient?.departmentId ?? 'endo'));
  const departments = useDepartmentOptions(dept).filter((d) => d.value !== 'opd');

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Treatment plan" />;
  const total = items.reduce((s, i) => s + i.fee, 0);

  const save = async () => {
    if (!items.length) return showToast('Add at least one procedure');
    const [missing] = setup.check({ notes }, custom);
    if (missing) return showToast(missing);
    const comment = existing ? await askReason({ title: `Save changes to ${existing.title}?` }) : '';
    if (comment === undefined) return;
    const write = () => savePlan({ id: existing?.id, patientId: patient.id, title: title.trim() || 'Treatment plan', notes: notes.trim() || undefined, items, custom: cleanCustom(custom) });
    const plan = existing ? withReason(comment, write) : write();
    showToast(existing ? 'Plan updated' : 'Treatment plan created');
    router.replace(`/plans/${plan.id}`);
  };

  return (
    <Screen
      maxWidth={900}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack(`/patients/${patient.id}`)} />
          <Button title="Save plan" icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: existing ? 'Edit Plan' : 'New Treatment Plan' }} />
      <T variant="muted">
        {patient.name} · {patient.id}
      </T>
      <Section title="Plan">
        <Input label="Title" value={title} onChangeText={setTitle} />
        {setup.on('notes') && (
          <Input label="Notes" required={setup.req('notes')} value={notes} onChangeText={setNotes} multiline placeholder="Sequence, priorities, patient preferences…" />
        )}
        <CustomFields form="plan" value={custom} onChange={setCustom} />
      </Section>
      <Section title={`Procedures (${items.length})`}>
        {items.map((it, i) => (
          <Row key={i} gap={8}>
            <T variant="small" style={{ width: 18, color: C.muted }}>
              {i + 1}.
            </T>
            <Badge text={deptById(it.departmentId).short} />
            <T style={{ flex: 1 }}>{it.name}</T>
            <ToothField value={it.tooth} onChange={(t) => setItems((x) => x.map((y, j) => (j === i ? { ...y, tooth: t || undefined } : y)))} />
            <T style={{ width: 70, textAlign: 'right', fontWeight: '600' }}>{fmtMoney(it.fee)}</T>
            <Pressable onPress={() => setItems((x) => x.filter((_, j) => j !== i))} hitSlop={8} disabled={it.status === 'done'}>
              <Ionicons name={it.status === 'done' ? 'checkmark-circle' : 'close-circle'} size={20} color={it.status === 'done' ? '#16A34A' : C.faint} />
            </Pressable>
          </Row>
        ))}
        {items.length === 0 && <T variant="muted">Add procedures from the fee list below.</T>}
        <Row style={{ justifyContent: 'space-between', backgroundColor: C.primarySoft, padding: 10, borderRadius: 10 }}>
          <T style={{ fontWeight: '700' }}>Estimate</T>
          <T style={{ fontWeight: '800', color: C.primaryDark }}>{fmtMoney(total)}</T>
        </Row>
        <Divider />
        <ChipSelect label="Department" value={dept} onChange={setDept} options={departments} />
        <ProcedurePicker
          dept={dept}
          onPick={(p) => setItems((x) => [...x, { code: p.code, name: p.name, fee: p.fee, departmentId: p.departmentId, status: 'planned' }])}
        />
      </Section>
    </Screen>
  );
}
