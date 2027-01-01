import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { toothLabel } from '@/components/teeth';
import { RecordActions, RecordChanges } from '@/components/records';
import { Badge, Button, Card, Empty, Row, Screen, T } from '@/components/ui';
import { deptById, userById } from '@/data/master';
import type { PlanItemStatus } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { fmtDate, fmtMoney } from '@/lib/format';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

const ITEM_STATUS: Record<PlanItemStatus, { label: string; fg: string; bg: string; next: PlanItemStatus }> = {
  planned: { label: 'Planned', fg: '#475569', bg: '#F1F5F9', next: 'in_progress' },
  in_progress: { label: 'In progress', fg: '#92400E', bg: '#FEF3C7', next: 'done' },
  done: { label: 'Done', fg: '#166534', bg: '#DCFCE7', next: 'planned' },
};

export default function PlanView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const plan = useStore((s) => s.plans.find((p) => p.id === id));
  const patient = useStore((s) => s.patients.find((p) => p.id === plan?.patientId));
  const appointments = useStore((s) => s.appointments);
  const setItem = useStore((s) => s.setPlanItemStatus);
  useLogView(plan && patient && { kind: 'Treatment plan', recordId: plan.id, patientId: patient.id, patientName: patient.name, detail: plan.title }, !!patient && canSeePatient(me, patient));

  if (!plan || !patient) return <Empty title="Plan not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;

  const total = plan.items.reduce((s, i) => s + i.fee, 0);
  const done = plan.items.filter((i) => i.status === 'done');
  const doneValue = done.reduce((s, i) => s + i.fee, 0);
  const pct = plan.items.length ? Math.round((done.length / plan.items.length) * 100) : 0;

  return (
    <Screen maxWidth={900}>
      <Stack.Screen options={{ title: plan.title }} />
      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <View>
            <T variant="h2">{plan.title}</T>
            <T variant="small">
              {patient.name} · created {fmtDate(plan.createdAt)} by {userById(plan.createdBy)?.name}
            </T>
          </View>
          <Button small variant="secondary" icon="create" title="Edit" onPress={() => router.push(`/plans/edit?id=${plan.id}`)} />
          <RecordActions k="plans" id={plan.id} name={plan.title} back={`/patients/${patient.id}`} />
        </Row>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.primarySoft }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.primary, width: `${pct}%` }} />
        </View>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <T variant="muted">
            {done.length} of {plan.items.length} done ({pct}%)
          </T>
          <T variant="muted">
            {fmtMoney(doneValue)} of {fmtMoney(total)} estimate
          </T>
        </Row>
        {plan.notes && <T>{plan.notes}</T>}
      </Card>

      <CustomDetails form="plan" value={plan.custom} />
      {plan.items.map((it, i) => {
        const st = ITEM_STATUS[it.status];
        const appt = appointments.find((a) => a.planItem?.planId === plan.id && a.planItem.index === i && a.status === 'scheduled');
        return (
          <Card key={i} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <Row gap={8} style={{ flexShrink: 1 }}>
                <T style={{ fontWeight: '800', color: C.muted }}>{i + 1}</T>
                <Badge text={deptById(it.departmentId).short} />
                <T style={{ fontWeight: '600', flexShrink: 1 }}>
                  {it.name}
                  {it.tooth ? <T variant="muted"> · {toothLabel(it.tooth)}</T> : null}
                </T>
              </Row>
              <T style={{ fontWeight: '700' }}>{fmtMoney(it.fee)}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <Badge text={st.label} fg={st.fg} bg={st.bg} />
              <Row gap={8}>
                {it.status !== 'done' &&
                  (appt ? (
                    <T variant="small" style={{ color: C.primary }}>
                      Booked {fmtDate(appt.date)}
                    </T>
                  ) : (
                    <Button small variant="secondary" icon="calendar" title="Book" onPress={() => router.push(`/appointments/new?planId=${plan.id}&item=${i}`)} />
                  ))}
                <Button small variant="ghost" title={`Mark ${ITEM_STATUS[st.next].label.toLowerCase()}`} onPress={() => setItem(plan.id, i, st.next)} />
              </Row>
            </Row>
          </Card>
        );
      })}
      <RecordChanges k="plans" id={plan.id} />
    </Screen>
  );
}
