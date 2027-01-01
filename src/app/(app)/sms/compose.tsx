import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { NotYourPatient } from '@/components/access';
import { MessageRow } from '@/components/messages';
import { Button, ChipSelect, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { MessageKind } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { ledgerFor } from '@/lib/billing';
import { dayKey, fmtMoney } from '@/lib/format';
import { fillTemplate, smsParts, varsForAppointment } from '@/lib/sms';
import { useMe, useStore } from '@/store';

/** Message one patient, with their message history below. */
export default function Compose() {
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const me = useMe()!;
  const st = useStore();
  const patient = st.patients.find((p) => p.id === patientId);
  const [kind, setKind] = useState<MessageKind>('custom');
  const [body, setBody] = useState('');
  const [channel, setChannel] = useState<'SMS' | 'WhatsApp'>(patient?.contactPreference === 'WhatsApp' ? 'WhatsApp' : 'SMS');

  useLogView(patient && { kind: 'Messages', recordId: patient.id, patientId: patient.id, patientName: patient.name }, !!patient && canSeePatient(me, patient));

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;

  const history = st.messages.filter((m) => m.patientId === patient.id);
  const nextAppt = st.appointments
    .filter((a) => a.patientId === patient.id && a.status === 'scheduled' && a.date >= dayKey(new Date()))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];

  const pick = (k: MessageKind) => {
    setKind(k);
    const t = st.smsTemplates.find((x) => x.kind === k);
    if (!t) return setBody('');
    const base = { name: patient.name.split(' ')[0], id: patient.id, dept: deptById(patient.departmentId).name };
    const vars =
      k === 'appointment' && nextAppt
        ? varsForAppointment(patient, nextAppt)
        : k === 'payment'
          ? { ...base, amount: fmtMoney(ledgerFor(patient.id, st.visits, st.payments).due) }
          : base;
    setBody(fillTemplate(t.body, vars));
  };

  const send = () => {
    st.sendMessages([{ patientId: patient.id, to: patient.mobile, channel, kind, body: body.trim() }]);
    st.showToast(`${channel} sent to ${patient.name}`);
    setBody('');
  };

  return (
    <Screen
      maxWidth={760}
      footer={
        <FooterBar>
          <Button title={`Send ${channel}`} icon="paper-plane" disabled={!body.trim()} onPress={send} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: `Message ${patient.name.split(' ')[0]}` }} />
      <T variant="muted">
        {patient.name} · {patient.mobile} · prefers {patient.contactPreference ?? 'SMS'}
      </T>
      <Section title="New message">
        <ChipSelect
          label="Template"
          value={kind}
          onChange={pick}
          options={[
            { value: 'custom', label: 'Blank' },
            ...(nextAppt ? [{ value: 'appointment' as const, label: 'Appointment reminder' }] : []),
            { value: 'follow_up', label: 'Follow-up due' },
            { value: 'payment', label: 'Payment due' },
            { value: 'welcome', label: 'Welcome' },
          ]}
        />
        <ChipSelect label="Channel" value={channel} onChange={setChannel} options={[{ value: 'SMS', label: 'SMS' }, { value: 'WhatsApp', label: 'WhatsApp' }]} />
        <Input label="Message" value={body} onChangeText={setBody} multiline placeholder="Type a message…" />
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small">Simulated delivery in the prototype.</T>
          <T variant="small">
            {body.length} chars{channel === 'SMS' ? ` · ${smsParts(body)} part${smsParts(body) > 1 ? 's' : ''}` : ''}
          </T>
        </Row>
      </Section>
      <Section title={`History (${history.length})`}>
        {history.length === 0 ? <T variant="muted">No messages yet.</T> : history.map((m) => <MessageRow key={m.id} m={m} showPatient={false} />)}
      </Section>
    </Screen>
  );
}
