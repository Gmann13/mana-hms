import { router } from 'expo-router';
import { View } from 'react-native';

import { deptById, userById } from '@/data/master';
import type { Appointment, AppointmentStatus } from '@/data/types';
import { fmtDate } from '@/lib/format';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';
import { CustomLine } from '@/components/customFields';
import { askReason } from './pickers';
import { RecordActions } from './records';
import { Badge, Button, Card, Row, T, type IconName } from './ui';

export const APPT_STATUS: Record<AppointmentStatus, { label: string; fg: string; bg: string; icon: IconName }> = {
  scheduled: { label: 'Scheduled', fg: '#1E40AF', bg: '#DBEAFE', icon: 'time' },
  checked_in: { label: 'Checked in', fg: '#92400E', bg: '#FEF3C7', icon: 'log-in' },
  completed: { label: 'Completed', fg: '#166534', bg: '#DCFCE7', icon: 'checkmark-circle' },
  cancelled: { label: 'Cancelled', fg: '#475569', bg: '#F1F5F9', icon: 'close-circle' },
  no_show: { label: 'No-show', fg: '#991B1B', bg: '#FEE2E2', icon: 'alert-circle' },
};

export const fmtSlot = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

export function ApptBadge({ status }: { status: AppointmentStatus }) {
  const s = APPT_STATUS[status];
  return <Badge text={s.label} fg={s.fg} bg={s.bg} icon={s.icon} />;
}

/** One appointment with the actions that make sense for its status. */
export function AppointmentRow({ a, compact, showDate }: { a: Appointment; compact?: boolean; showDate?: boolean }) {
  const patient = useStore((s) => s.patients.find((p) => p.id === a.patientId));
  const setStatus = useStore((s) => s.setAppointmentStatus);
  const showToast = useStore((s) => s.showToast);
  const me = useMe()!;
  const clinician = userById(a.clinicianId);
  const open = a.status === 'scheduled' || a.status === 'checked_in';

  const visitExists = useStore((s) => s.visits.some((v) => v.id === a.visitId));
  const cancel = async () => {
    const comment = await askReason({ title: `Cancel ${patient?.name ?? 'this'}’s appointment?`, action: 'Cancel appointment' });
    if (!comment) return;
    withReason(comment, () => setStatus(a.id, 'cancelled'));
    showToast('Appointment cancelled');
  };
  const startVisit = () => router.push(`/visits/new?patientId=${a.patientId}&appointmentId=${a.id}`);

  return (
    <Card onPress={() => router.push(`/patients/${a.patientId}`)} style={{ gap: 8, paddingVertical: compact ? 10 : 14 }}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <View style={{ width: 64 }}>
          <T style={{ fontWeight: '800', color: open ? C.primary : C.muted }}>{fmtSlot(a.time)}</T>
          {showDate && <T variant="small">{fmtDate(a.date)}</T>}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <T style={{ fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
              {patient?.name ?? a.patientId}
            </T>
            <ApptBadge status={a.status} />
          </Row>
          <T variant="small" numberOfLines={compact ? 1 : 2}>
            {deptById(a.departmentId).short} · {a.purpose}
            {clinician && !compact ? ` · with ${clinician.name}` : ''}
          </T>
          {!compact && <CustomLine form="appointment" value={a.custom} />}
        </View>
      </Row>
      {!compact && (open || visitExists || me.role === 'admin') && (
        <Row wrap gap={8} style={{ justifyContent: 'flex-end' }}>
          {a.status === 'scheduled' && (
            <>
              <Button small variant="ghost" title="No-show" onPress={() => setStatus(a.id, 'no_show')} />
              <Button small variant="ghost" title="Cancel" onPress={cancel} />
              <Button small variant="secondary" icon="swap-horizontal" title="Reschedule" onPress={() => router.push(`/appointments/new?reschedule=${a.id}`)} />
              <Button small variant="secondary" icon="log-in" title="Check in" onPress={() => { setStatus(a.id, 'checked_in'); showToast(`${patient?.name} checked in`); }} />
            </>
          )}
          {a.status === 'checked_in' && me.role !== 'admin' && <Button small icon="medkit" title="Start visit" onPress={startVisit} />}
          {visitExists && <Button small variant="ghost" icon="document-text" title="View visit" onPress={() => router.push(`/visits/${a.visitId}`)} />}
          <RecordActions k="appointments" id={a.id} name={`${patient?.name ?? 'this'}’s appointment`} onEdit={() => router.push(`/appointments/new?edit=${a.id}`)} />
        </Row>
      )}
    </Card>
  );
}
