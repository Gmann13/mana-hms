import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { PatientRow } from '@/components/domain';
import { CustomLine } from '@/components/customFields';
import { askReason, Sheet } from '@/components/pickers';
import { RecordActions, RecordChanges } from '@/components/records';
import { Badge, Button, Card, Empty, Field, FieldRow, Row, Screen, Section, Stat, T } from '@/components/ui';
import { deptById, userById } from '@/data/master';
import { addDays, dayKey, fmtDate, fmtMoney } from '@/lib/format';
import { fillTemplate } from '@/lib/sms';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';
import { CAMPAIGN_STATUS } from '@/lib/campaigns';

export default function CampaignView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const st = useStore();
  const c = st.campaigns.find((x) => x.id === id);
  const [confirm, setConfirm] = useState(false);
  const isAdmin = me.role === 'admin';

  const audience = useMemo(() => {
    if (!c) return [];
    if (c.type !== 'Recall') return st.patients; // invite everyone on record
    const cutoff = dayKey(addDays(new Date(), -(c.recallMonths ?? 6) * 30));
    return st.patients.filter((p) => {
      const vs = st.visits.filter((v) => v.patientId === p.id && (!c.departmentId || v.departmentId === c.departmentId));
      if (!vs.length) return false;
      const last = vs.reduce((m, v) => (v.date > m ? v.date : m), '');
      return dayKey(last) < cutoff;
    });
  }, [c, st.patients, st.visits]);

  if (!c) return <Empty title="Campaign not found" />;
  const s = CAMPAIGN_STATUS[c.status];
  const registered = st.patients.filter((p) => p.source === c.id);
  const sent = st.messages.filter((m) => m.campaignId === c.id);
  const perHead = c.screened ? Math.round(c.budget / c.screened) : 0;

  const invite = () => {
    const n = st.sendMessages(
      audience.map((p) => ({
        patientId: p.id,
        to: p.mobile,
        channel: p.contactPreference === 'WhatsApp' ? 'WhatsApp' : 'SMS',
        kind: 'campaign',
        campaignId: c.id,
        body: fillTemplate(c.message ?? '', { name: p.name.split(' ')[0], campaign: c.name, date: fmtDate(c.startDate), place: c.location }),
      })),
    );
    setConfirm(false);
    st.showToast(`${n} invitations sent`);
  };

  return (
    <Screen maxWidth={1000}>
      <Stack.Screen options={{ title: c.name }} />
      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <T variant="h2" style={{ flexShrink: 1 }}>
            {c.name}
          </T>
          <Badge text={s.label} fg={s.fg} bg={s.bg} />
        </Row>
        <T variant="muted">
          {c.type} · {fmtDate(c.startDate)}
          {c.endDate !== c.startDate ? ` – ${fmtDate(c.endDate)}` : ''} · {c.location}
          {c.departmentId ? ` · ${deptById(c.departmentId).name}` : ''}
        </T>
        {c.notes && <T>{c.notes}</T>}
        <CustomLine form="campaign" value={c.custom} />
        <T variant="small">Created by {userById(c.createdBy)?.name}</T>
        {isAdmin && (
          <Row gap={8} wrap style={{ justifyContent: 'flex-end' }}>
            <Button small variant="secondary" icon="create" title="Edit" onPress={() => router.push(`/admin/campaigns/edit?id=${c.id}`)} />
            {c.status !== 'completed' && (
              <Button
                small
                variant="secondary"
                icon={c.status === 'active' ? 'flag' : 'play'}
                title={c.status === 'active' ? 'Mark completed' : 'Start campaign'}
                onPress={async () => {
                  const comment = await askReason({ title: c.status === 'active' ? 'Mark this campaign completed?' : 'Start this campaign?' });
                  if (comment) withReason(comment, () => st.saveCampaign({ ...c, status: c.status === 'active' ? 'completed' : 'active' }));
                }}
              />
            )}
            <RecordActions k="campaigns" id={c.id} name={c.name} back="/admin/campaigns" />
          </Row>
        )}
      </Card>

      <Row wrap gap={12}>
        {c.target > 0 && <Stat label={`Screened of ${c.target}`} value={c.screened} icon="people" />}
        <Stat label="Registered as patients" value={registered.length} icon="person-add" tone="#7C3AED" />
        <Stat label="Invitations sent" value={sent.length} icon="paper-plane" tone="#0369A1" />
        {c.budget > 0 && <Stat label={perHead ? `Budget · ${fmtMoney(perHead)} per person` : 'Budget'} value={fmtMoney(c.budget)} icon="wallet" tone="#16A34A" />}
      </Row>

      {isAdmin && c.status === 'active' && c.target > 0 && (
        <Section title="Update screening count">
          <Row gap={8} wrap>
            {[1, 10, 25].map((n) => (
              <Button key={n} variant="secondary" title={`+${n}`} onPress={() => withReason('Screening count', () => st.saveCampaign({ ...c, screened: c.screened + n }))} />
            ))}
          </Row>
          <T variant="small">Camp staff tap these as people are screened. Patients registered at the camp are linked automatically when Came from is set at registration.</T>
        </Section>
      )}

      <Section title="Invitation">
        <Card style={{ backgroundColor: '#F8FAFC' }}>
          <T>{c.message ? fillTemplate(c.message, { name: 'Priya', campaign: c.name, date: fmtDate(c.startDate), place: c.location }) : 'No message set.'}</T>
        </Card>
        <FieldRow>
          <Field label="Audience" value={c.type === 'Recall' ? `${audience.length} patients not seen for ${c.recallMonths ?? 6}+ months${c.departmentId ? ' in ' + deptById(c.departmentId).short : ''}` : `${audience.length} patients on record`} />
        </FieldRow>
        {isAdmin && c.message && (
          <Button icon="paper-plane" title={`Send to ${audience.length} patients`} disabled={!audience.length || c.status === 'completed'} onPress={() => setConfirm(true)} />
        )}
        {c.type === 'Recall' && audience.length === 0 && <T variant="small">No patients match yet; the demo data only goes back about three weeks.</T>}
      </Section>

      <Section title={`Patients from this campaign (${registered.length})`}>
        {registered.length === 0 ? <T variant="muted">None yet.</T> : registered.map((p) => <PatientRow key={p.id} p={p} />)}
      </Section>

      <RecordChanges k="campaigns" id={c.id} />

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Send invitations">
        <T>
          Send the invitation to <T style={{ fontWeight: '700' }}>{audience.length}</T> patients on their preferred channel?
        </T>
        <View style={{ backgroundColor: C.primarySoft, padding: 10, borderRadius: 10 }}>
          <T variant="small">Promotional messages in India must go only to people who have consented, from a DLT-registered promotional header.</T>
        </View>
        <Button icon="paper-plane" title="Send now" onPress={invite} />
      </Sheet>
    </Screen>
  );
}
