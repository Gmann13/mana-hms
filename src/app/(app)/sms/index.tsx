import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { KIND_LABEL, MessageRow, MSG_STATUS } from '@/components/messages';
import { askReason, Sheet } from '@/components/pickers';
import { Button, Card, Chip, Empty, Input, Row, Screen, Section, Stat, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { Message, MessageKind, MessageStatus, SmsTemplate } from '@/data/types';
import { useVisibleIds } from '@/lib/access';
import { ledgerFor } from '@/lib/billing';
import { addDays, dayKey, fmtDate, fmtMoney, isToday } from '@/lib/format';
import { fillTemplate, smsParts, varsForAppointment } from '@/lib/sms';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

type Draft = Omit<Message, 'id' | 'status' | 'createdAt' | 'by'>;

export default function SmsDashboard() {
  const me = useMe()!;
  const st = useStore();
  const visible = useVisibleIds();
  const [kind, setKind] = useState<MessageKind | 'all'>('all');
  const [status, setStatus] = useState<MessageStatus | 'all'>('all');
  const [bulk, setBulk] = useState<{ title: string; drafts: Draft[] } | null>(null);
  const [tpl, setTpl] = useState<SmsTemplate | null>(null);
  const canBulk = me.role !== 'intern';
  const canEditTemplates = me.role === 'admin' || me.role === 'hod';

  const mine = useMemo(() => st.messages.filter((m) => !m.patientId || visible.has(m.patientId)), [st.messages, visible]);
  const list = mine.filter((m) => (kind === 'all' || m.kind === kind) && (status === 'all' || m.status === status)).slice(0, 80);
  const today = mine.filter((m) => isToday(m.createdAt));
  const month = mine.filter((m) => m.createdAt.slice(0, 7) === dayKey(new Date()).slice(0, 7));
  const done = mine.filter((m) => m.status === 'delivered' || m.status === 'failed');
  const deliveredPct = done.length ? Math.round((done.filter((m) => m.status === 'delivered').length / done.length) * 100) : 0;
  const parts = month.reduce((s, m) => s + smsParts(m.body), 0);

  const template = (k: MessageKind) => st.smsTemplates.find((t) => t.kind === k)!;
  const channelFor = (pid: string) => (st.patients.find((p) => p.id === pid)?.contactPreference === 'WhatsApp' ? 'WhatsApp' : 'SMS');

  const tomorrow = dayKey(addDays(new Date(), 1));
  const buildReminders = (): Draft[] =>
    st.appointments
      .filter((a) => a.date === tomorrow && a.status === 'scheduled' && visible.has(a.patientId))
      .map((a) => {
        const p = st.patients.find((x) => x.id === a.patientId)!;
        return { patientId: p.id, to: p.mobile, channel: channelFor(p.id), kind: 'appointment', body: fillTemplate(template('appointment').body, varsForAppointment(p, a)) };
      });
  const buildFollowUps = (): Draft[] => {
    const booked = new Set(st.appointments.filter((a) => a.fromVisitId && a.status !== 'cancelled').map((a) => a.fromVisitId));
    const end = dayKey(addDays(new Date(), 7));
    const latest = new Map<string, (typeof st.visits)[number]>();
    st.visits.forEach((v) => {
      const cur = latest.get(v.patientId);
      if (!cur || v.date > cur.date) latest.set(v.patientId, v);
    });
    return [...latest.values()]
      .filter((v) => v.followUpDate && v.followUpDate <= end && !booked.has(v.id) && visible.has(v.patientId))
      .map((v) => {
        const p = st.patients.find((x) => x.id === v.patientId)!;
        return {
          patientId: p.id,
          to: p.mobile,
          channel: channelFor(p.id),
          kind: 'follow_up',
          body: fillTemplate(template('follow_up').body, { name: p.name.split(' ')[0], date: fmtDate(v.followUpDate), dept: deptById(v.departmentId).name }),
        };
      });
  };
  const buildDues = (): Draft[] =>
    st.patients
      .filter((p) => visible.has(p.id))
      .map((p) => ({ p, due: ledgerFor(p.id, st.visits, st.payments).due }))
      .filter((x) => x.due > 0)
      .map(({ p, due }) => ({ patientId: p.id, to: p.mobile, channel: channelFor(p.id), kind: 'payment', body: fillTemplate(template('payment').body, { name: p.name.split(' ')[0], amount: fmtMoney(due) }) }));

  const reminders = buildReminders();
  const followUps = buildFollowUps();
  const dues = buildDues();

  return (
    <Screen>
      <Card style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
        <Ionicons name="flask" size={20} color="#92400E" />
        <T style={{ flex: 1, color: '#92400E' }}>
          Simulated: no real SMS or WhatsApp is sent. Live sending needs an SMS gateway with DLT-registered templates, connected through the backend.
        </T>
      </Card>

      <Row wrap gap={12}>
        <Stat label="Sent today" value={today.length} icon="paper-plane" />
        <Stat label="Delivered" value={`${deliveredPct}%`} icon="checkmark-done" tone="#16A34A" />
        <Stat label="Failed" value={mine.filter((m) => m.status === 'failed').length} icon="alert-circle" tone="#DC2626" onPress={() => setStatus('failed')} />
        <Stat label={`This month · ${parts} SMS parts`} value={month.length} icon="chatbubbles" tone="#7C3AED" />
      </Row>

      {canBulk && (
        <Section title="Send in bulk">
          <Row wrap gap={10}>
            <Button variant="secondary" icon="calendar" title={`Remind tomorrow's appointments (${reminders.length})`} disabled={!reminders.length} onPress={() => setBulk({ title: "Tomorrow's appointment reminders", drafts: reminders })} />
            <Button variant="secondary" icon="refresh-circle" title={`Follow-ups due this week (${followUps.length})`} disabled={!followUps.length} onPress={() => setBulk({ title: 'Follow-up reminders', drafts: followUps })} />
            <Button variant="secondary" icon="wallet" title={`Payment dues (${dues.length})`} disabled={!dues.length} onPress={() => setBulk({ title: 'Payment due reminders', drafts: dues })} />
          </Row>
          <T variant="small">Each patient gets the message on their preferred channel (SMS or WhatsApp).</T>
        </Section>
      )}

      <Section title="Templates" right={canEditTemplates ? undefined : <T variant="small">Admins and HODs can edit</T>}>
        {st.smsTemplates.map((t) => (
          <Card key={t.id} onPress={canEditTemplates ? () => setTpl({ ...t }) : undefined} style={{ gap: 4, backgroundColor: '#F8FAFC' }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ fontWeight: '700' }}>{t.name}</T>
              <T variant="small">{t.body.length} chars</T>
            </Row>
            <T variant="small" numberOfLines={2}>
              {t.body}
            </T>
          </Card>
        ))}
      </Section>

      <Section title="Messages">
        <Row wrap gap={6}>
          <Chip label="All" selected={kind === 'all'} onPress={() => setKind('all')} />
          {(Object.keys(KIND_LABEL) as MessageKind[]).map((k) => (
            <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Row>
        <Row wrap gap={6}>
          <Chip label="Any status" selected={status === 'all'} onPress={() => setStatus('all')} />
          {(Object.keys(MSG_STATUS) as MessageStatus[]).map((k) => (
            <Chip key={k} label={MSG_STATUS[k].label} selected={status === k} onPress={() => setStatus(k)} />
          ))}
        </Row>
        {list.length === 0 ? <Empty icon="chatbubbles-outline" title="No messages" /> : list.map((m) => <MessageRow key={m.id} m={m} />)}
      </Section>

      <Sheet open={!!bulk} onClose={() => setBulk(null)} title={bulk?.title ?? ''}>
        {bulk && (
          <>
            <T>
              <T style={{ fontWeight: '700' }}>{bulk.drafts.length}</T> messages will be sent ({bulk.drafts.filter((d) => d.channel === 'WhatsApp').length} by WhatsApp).
            </T>
            <T variant="label">Preview</T>
            <Card style={{ backgroundColor: '#F8FAFC' }}>
              <T>{bulk.drafts[0]?.body}</T>
            </Card>
            <Button
              icon="paper-plane"
              title={`Send ${bulk.drafts.length} messages`}
              onPress={() => {
                const n = st.sendMessages(bulk.drafts);
                setBulk(null);
                st.showToast(`${n} messages sent`);
              }}
            />
          </>
        )}
      </Sheet>

      <Sheet open={!!tpl} onClose={() => setTpl(null)} title={`Edit: ${tpl?.name}`}>
        {tpl && (
          <>
            <Input label="Message" value={tpl.body} onChangeText={(t) => setTpl({ ...tpl, body: t })} multiline />
            <T variant="small">
              {tpl.body.length} characters · {smsParts(tpl.body)} SMS part{smsParts(tpl.body) > 1 ? 's' : ''}. Placeholders: {'{name} {id} {date} {time} {dept} {amount} {hospital} {campaign} {place}'}
            </T>
            <View style={{ backgroundColor: C.primarySoft, padding: 10, borderRadius: 10 }}>
              <T variant="small">
                In India, every SMS template must be registered on the DLT portal before a gateway will deliver it; edited templates need re-approval.
              </T>
            </View>
            <Button
              icon="checkmark"
              title="Save template"
              onPress={async () => {
                const comment = await askReason({ title: `Save changes to ${tpl.name}?` });
                if (!comment) return;
                withReason(comment, () => st.saveSmsTemplate(tpl));
                setTpl(null);
                st.showToast('Template saved');
              }}
            />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
