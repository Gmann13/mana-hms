import { router } from 'expo-router';
import { View } from 'react-native';

import type { Message, MessageKind, MessageStatus } from '@/data/types';
import { fmtDateTime } from '@/lib/format';
import { useStore } from '@/store';
import { RecordActions } from './records';
import { Badge, Button, Card, Row, T, type IconName } from './ui';

export const KIND_LABEL: Record<MessageKind, string> = {
  appointment: 'Appointment',
  follow_up: 'Follow-up',
  payment: 'Payment',
  welcome: 'Welcome',
  campaign: 'Campaign',
  custom: 'Custom',
};

export const MSG_STATUS: Record<MessageStatus, { fg: string; bg: string; icon: IconName; label: string }> = {
  queued: { fg: '#475569', bg: '#F1F5F9', icon: 'time', label: 'Queued' },
  sent: { fg: '#1E40AF', bg: '#DBEAFE', icon: 'paper-plane', label: 'Sent' },
  delivered: { fg: '#166534', bg: '#DCFCE7', icon: 'checkmark-done', label: 'Delivered' },
  failed: { fg: '#991B1B', bg: '#FEE2E2', icon: 'alert-circle', label: 'Failed' },
};

export function MessageRow({ m, showPatient = true }: { m: Message; showPatient?: boolean }) {
  const patient = useStore((s) => s.patients.find((p) => p.id === m.patientId));
  const retry = useStore((s) => s.retryMessage);
  const st = MSG_STATUS[m.status];
  return (
    <Card onPress={patient && showPatient ? () => router.push(`/sms/compose?patientId=${patient.id}`) : undefined} style={{ gap: 6, paddingVertical: 12 }}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row gap={6} style={{ flexShrink: 1 }}>
          {showPatient && <T style={{ fontWeight: '700' }}>{patient?.name ?? m.to}</T>}
          <Badge text={KIND_LABEL[m.kind]} />
          <Badge text={m.channel} fg="#475569" bg="#F1F5F9" />
        </Row>
        <Badge text={st.label} fg={st.fg} bg={st.bg} icon={st.icon} />
      </Row>
      <T variant="muted" numberOfLines={2}>
        {m.body}
      </T>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small">
          {m.to} · {fmtDateTime(m.createdAt)}
        </T>
        <Row gap={8}>
          {m.status === 'failed' && <Button small variant="ghost" icon="refresh" title="Retry" onPress={() => retry(m.id)} />}
          <RecordActions k="messages" id={m.id} name={`message to ${patient?.name ?? m.to}`} />
        </Row>
      </Row>
      <View />
    </Card>
  );
}
