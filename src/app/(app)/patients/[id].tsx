import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { AppointmentRow } from '@/components/appointments';
import { VisitCard } from '@/components/domain';
import { Sheet } from '@/components/pickers';
import { toothLabel } from '@/components/teeth';
import { RecordActions, RecordChanges } from '@/components/records';
import { Avatar, Badge, Button, Card, Chip, Columns, Empty, Field, FieldRow, Row, Screen, Section, T, type IconName } from '@/components/ui';
import { deptById, userById } from '@/data/master';
import type { Patient, Visit } from '@/data/types';
import { canAssignInterns, canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { ledgerFor } from '@/lib/billing';
import { isImage } from '@/lib/files';
import { dayKey, fmtDate, fmtDateTime, fmtMoney } from '@/lib/format';
import { C, useLayout } from '@/lib/theme';
import { useMe, useStore } from '@/store';

type Tab = 'history' | 'appointments' | 'billing' | 'plans' | 'files' | 'consents' | 'vitals' | 'details' | 'changes';

export default function PatientFile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const patient = useStore((s) => s.patients.find((p) => p.id === id));
  const visitsAll = useStore((s) => s.visits);
  const apptsAll = useStore((s) => s.appointments);
  const paymentsAll = useStore((s) => s.payments);
  const plansAll = useStore((s) => s.plans);
  const filesAll = useStore((s) => s.attachments);
  const consentsAll = useStore((s) => s.consents);
  const [tab, setTab] = useState<Tab>('history');
  const { twoCol } = useLayout();

  const data = useMemo(() => {
    const visits = visitsAll.filter((v) => v.patientId === id).sort((a, b) => b.date.localeCompare(a.date));
    const appts = apptsAll.filter((a) => a.patientId === id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    return {
      visits,
      appts,
      upcoming: appts.filter((a) => a.status === 'scheduled' && a.date >= dayKey(new Date())).reverse(),
      ledger: ledgerFor(id, visitsAll, paymentsAll),
      plans: plansAll.filter((p) => p.patientId === id),
      files: filesAll.filter((a) => a.patientId === id),
      consents: consentsAll.filter((c) => c.patientId === id),
    };
  }, [visitsAll, apptsAll, paymentsAll, plansAll, filesAll, consentsAll, id]);

  useLogView(patient && { kind: 'Patient file', recordId: patient.id, patientId: patient.id, patientName: patient.name }, !!patient && canSeePatient(me, patient));

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;

  const openCasePaper = () => {
    const cp = data.files.find((f) => f.type === 'Case paper');
    router.push(cp ? `/files/${cp.id}` : `/files/new?patientId=${patient.id}&type=Case paper`);
  };

  const actions: { label: string; icon: IconName; onPress: () => void; badge?: string }[] = [
    { label: 'New visit', icon: 'add-circle', onPress: () => router.push(`/visits/new?patientId=${patient.id}`) },
    { label: 'Appointment', icon: 'calendar', onPress: () => router.push(`/appointments/new?patientId=${patient.id}`) },
    {
      label: 'Payment',
      icon: 'card',
      onPress: () => router.push(`/billing/collect?patientId=${patient.id}`),
      badge: data.ledger.due ? `${fmtMoney(data.ledger.due)} due` : undefined,
    },
    {
      label: 'Treatment plan',
      icon: 'list',
      onPress: () => router.push(data.plans[0] ? `/plans/${data.plans[0].id}` : `/plans/edit?patientId=${patient.id}`),
    },
    { label: 'Attachment', icon: 'attach', onPress: () => router.push(`/files/new?patientId=${patient.id}`) },
    { label: 'Consent form', icon: 'create', onPress: () => router.push(`/consent/new?patientId=${patient.id}`) },
    { label: 'Case paper', icon: 'document-text', onPress: openCasePaper },
    { label: 'Billing', icon: 'receipt', onPress: () => setTab('billing') },
    { label: 'Vitals', icon: 'heart', onPress: () => setTab('vitals') },
    { label: 'SMS', icon: 'chatbubble-ellipses', onPress: () => router.push(`/sms/compose?patientId=${patient.id}`) },
  ];

  const profile = (
    <>
      <Card style={{ gap: 12 }}>
        <Row gap={14}>
          <Avatar name={patient.name} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h2">{patient.name}</T>
            <T variant="muted">
              {patient.age} y · {patient.gender}
              {patient.bloodGroup ? ` · ${patient.bloodGroup}` : ''}
            </T>
          </View>
        </Row>
        {me.role === 'admin' && (
          <Row gap={8}>
            <RecordActions k="patients" id={patient.id} name={patient.name} onEdit={() => router.push(`/patients/new?id=${patient.id}`)} back="/patients" />
          </Row>
        )}
        <Row wrap gap={6}>
          <Badge text={`ID ${patient.id}`} fg={C.text} bg="#F1F5F9" icon="finger-print" />
          <Badge text={deptById(patient.departmentId).name} />
          {data.ledger.due > 0 && <Badge text={`Due ${fmtMoney(data.ledger.due)}`} fg="#92400E" bg="#FEF3C7" icon="wallet" />}
          {data.upcoming[0] && <Badge text={`Next visit ${fmtDate(data.upcoming[0].date)}`} fg="#1E40AF" bg="#DBEAFE" icon="calendar" />}
        </Row>
        <Row wrap gap={16}>
          <Row gap={6}>
            <Ionicons name="call" size={15} color={C.muted} />
            <T>{patient.mobile}</T>
          </Row>
          {patient.email && (
            <Row gap={6}>
              <Ionicons name="mail" size={15} color={C.muted} />
              <T>{patient.email}</T>
            </Row>
          )}
        </Row>
        {(patient.medicalConditions.length > 0 || patient.allergies) && (
          <View style={{ backgroundColor: '#FEF2F2', borderRadius: 10, padding: 10, gap: 6 }}>
            <Row gap={6}>
              <Ionicons name="warning" size={16} color={C.danger} />
              <T style={{ color: C.danger, fontWeight: '700' }}>Medical alerts</T>
            </Row>
            <Row wrap gap={6}>
              {patient.medicalConditions.map((c) => (
                <Badge key={c} text={c} fg={C.danger} bg="#fff" />
              ))}
              {patient.allergies && <Badge text={`Allergy: ${patient.allergies}`} fg={C.danger} bg="#fff" />}
            </Row>
          </View>
        )}
      </Card>

      <Card>
        <T variant="h3" style={{ marginBottom: 10 }}>
          Quick actions
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={a.onPress}
              style={({ pressed, hovered }: any) => [
                { width: '31.5%', alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 12, backgroundColor: C.primarySoft, borderWidth: 1, borderColor: '#BFE3DC' },
                hovered && { borderColor: C.primary },
                pressed && { opacity: 0.7 },
              ]}>
              <Ionicons name={a.icon} size={22} color={C.primary} />
              <T variant="small" style={{ color: C.primaryDark, fontWeight: '600', textAlign: 'center' }}>
                {a.label}
              </T>
              {a.badge && <T style={{ fontSize: 10.5, color: '#B45309', fontWeight: '700' }}>{a.badge}</T>}
            </Pressable>
          ))}
        </View>
      </Card>

      <AttachedInterns patient={patient} />
    </>
  );

  const TABS: [Tab, string][] = [
    ['history', `History (${data.visits.length})`],
    ['appointments', `Appointments (${data.appts.length})`],
    ['billing', 'Billing'],
    ['plans', `Plans (${data.plans.length})`],
    ['files', `Files (${data.files.length})`],
    ['consents', `Consents (${data.consents.length})`],
    ['vitals', 'Vitals'],
    ['details', 'Details'],
    ...(me.role === 'intern' ? [] : ([['changes', 'Changes']] as [Tab, string][])),
  ];

  const tabs = (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {TABS.map(([k, l]) => (
          <Chip key={k} label={l} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </ScrollView>
      {tab === 'history' && <History patient={patient} visits={data.visits} />}
      {tab === 'appointments' && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button small icon="add" title="Book appointment" onPress={() => router.push(`/appointments/new?patientId=${patient.id}`)} />
          </Row>
          {data.appts.length === 0 ? <Empty icon="calendar-outline" title="No appointments" /> : data.appts.map((a) => <AppointmentRow key={a.id} a={a} showDate />)}
        </View>
      )}
      {tab === 'billing' && <BillingTab patient={patient} ledger={data.ledger} />}
      {tab === 'plans' && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button small icon="add" title="New plan" onPress={() => router.push(`/plans/edit?patientId=${patient.id}`)} />
          </Row>
          {data.plans.length === 0 && <Empty icon="list-outline" title="No treatment plan" />}
          {data.plans.map((pl) => {
            const done = pl.items.filter((i) => i.status === 'done').length;
            return (
              <Card key={pl.id} onPress={() => router.push(`/plans/${pl.id}`)} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="h3">{pl.title}</T>
                  <T style={{ fontWeight: '700' }}>{fmtMoney(pl.items.reduce((s, i) => s + i.fee, 0))}</T>
                </Row>
                <T variant="small">
                  {done} of {pl.items.length} done · {pl.items.map((i) => i.name + (i.tooth ? ` (${toothLabel(i.tooth)})` : '')).join(', ')}
                </T>
              </Card>
            );
          })}
        </View>
      )}
      {tab === 'files' && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'flex-end' }} gap={8} wrap>
            <Button small variant="secondary" icon="document-text" title="Upload case paper" onPress={() => router.push(`/files/new?patientId=${patient.id}&type=Case paper`)} />
            <Button small icon="add" title="Add file" onPress={() => router.push(`/files/new?patientId=${patient.id}`)} />
          </Row>
          {data.files.length === 0 && <Empty icon="images-outline" title="No attachments" text="X-rays, lab reports, photos and the case paper PDF appear here." />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {data.files.map((f) => (
              <Pressable key={f.id} onPress={() => router.push(`/files/${f.id}`)} style={{ width: 150, gap: 4 }}>
                <View
                  style={{ height: 110, borderRadius: 10, overflow: 'hidden', backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border }}>
                  {isImage(f.mimeType, f.uri) ? (
                    <Image source={{ uri: f.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <Ionicons name="document-text" size={36} color={C.danger} />
                  )}
                </View>
                <T variant="small" style={{ color: C.text, fontWeight: '600' }} numberOfLines={1}>
                  {f.name}
                </T>
                <T variant="small">
                  {f.type} · {fmtDate(f.addedAt)}
                </T>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {tab === 'consents' && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button small icon="create" title="New consent" onPress={() => router.push(`/consent/new?patientId=${patient.id}`)} />
          </Row>
          {data.consents.map((c) => (
            <Card key={c.id} onPress={() => router.push(`/consent/${c.id}`)} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }} wrap>
                <T style={{ fontWeight: '700' }}>{c.title}</T>
                <Badge text="Signed" icon="checkmark-circle" fg="#166534" bg="#DCFCE7" />
              </Row>
              <T variant="small">
                {c.procedure} · {c.signerName} ({c.relation}) · {fmtDateTime(c.signedAt)}
              </T>
            </Card>
          ))}
          {data.consents.length === 0 && <Empty icon="create-outline" title="No consents recorded" />}
        </View>
      )}
      {tab === 'vitals' && <VitalsTable visits={data.visits} />}
      {tab === 'changes' && <RecordChanges k="patients" id={patient.id} />}
      {tab === 'details' && (
        <>
          <Details patient={patient} />
          <CustomDetails form="patient" value={patient.custom} />
        </>
      )}
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: patient.name }} />
      {twoCol ? (
        <Columns ratio={[2, 3]}>
          <View style={{ gap: 14 }}>{profile}</View>
          {tabs}
        </Columns>
      ) : (
        <>
          {profile}
          {tabs}
        </>
      )}
    </Screen>
  );
}

function AttachedInterns({ patient }: { patient: Patient }) {
  const me = useMe()!;
  const attach = useStore((s) => s.attachIntern);
  const detach = useStore((s) => s.detachIntern);
  const showToast = useStore((s) => s.showToast);
  const [open, setOpen] = useState(false);
  const users = useStore((s) => s.users);
  const interns = users.filter((u) => u.role === 'intern' && u.active);
  const canEdit = canAssignInterns(me);

  return (
    <Section title="Attached interns" right={canEdit ? <Button small variant="ghost" icon="person-add" title="Manage" onPress={() => setOpen(true)} /> : undefined}>
      {patient.assignedTo.length === 0 ? (
        <T variant="muted">No intern attached yet.</T>
      ) : (
        <Row wrap gap={12}>
          {patient.assignedTo.map((uid) => {
            const u = userById(uid);
            return (
              <Row key={uid} gap={6}>
                <Avatar name={u?.name ?? '?'} size={28} />
                <T>
                  {u?.name}
                  {uid === me.id ? ' (you)' : ''}
                </T>
              </Row>
            );
          })}
        </Row>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Attach interns">
        <T variant="muted">Attached interns see this patient in their patient list, schedule and billing.</T>
        {interns.map((u) => {
          const on = patient.assignedTo.includes(u.id);
          return (
            <Pressable
              key={u.id}
              onPress={() => {
                if (on) detach(patient.id, u.id);
                else attach(patient.id, u.id);
                showToast(on ? `${u.name} detached` : `${u.name} attached`);
              }}>
              <Row gap={10} style={{ paddingVertical: 6 }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? C.primary : C.muted} />
                <Avatar name={u.name} size={32} />
                <T style={{ flex: 1 }}>{u.name}</T>
              </Row>
            </Pressable>
          );
        })}
      </Sheet>
    </Section>
  );
}

function BillingTab({ patient, ledger }: { patient: Patient; ledger: ReturnType<typeof ledgerFor> }) {
  return (
    <View style={{ gap: 10 }}>
      <Card style={{ gap: 8 }}>
        <Row wrap gap={20}>
          <Field label="Billed" value={fmtMoney(ledger.billed)} />
          <Field label="Paid" value={fmtMoney(ledger.paid)} />
          {ledger.concession > 0 && <Field label="Concession" value={fmtMoney(ledger.concession)} />}
          <Field label="Due" value={<T style={{ fontWeight: '800', color: ledger.due ? '#B45309' : '#166534' }}>{fmtMoney(ledger.due)}</T>} />
        </Row>
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button small icon="cash" title="Collect payment" onPress={() => router.push(`/billing/collect?patientId=${patient.id}`)} />
        </Row>
      </Card>
      <Section title="Payments">
        {ledger.payments.length === 0 && <T variant="muted">No payments yet.</T>}
        {ledger.payments.map((p) => (
          <Pressable key={p.id} onPress={() => router.push(`/billing/receipt/${p.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T>
                {p.receiptNo} · {p.mode} · {fmtDate(p.at)}
              </T>
              <T style={{ fontWeight: '700', color: C.primaryDark }}>{fmtMoney(p.amount)}</T>
            </Row>
          </Pressable>
        ))}
      </Section>
      <Section title="Charges">
        {ledger.charges.length === 0 && <T variant="muted">No charges yet.</T>}
        {ledger.charges.map(({ visit, amount }) => (
          <Pressable key={visit.id} onPress={() => router.push(`/visits/${visit.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ flex: 1 }} numberOfLines={1}>
                {fmtDate(visit.date)} · {visit.procedures.map((p) => p.name).join(', ')}
              </T>
              <T style={{ fontWeight: '600' }}>{fmtMoney(amount)}</T>
            </Row>
          </Pressable>
        ))}
      </Section>
    </View>
  );
}

function History({ patient, visits }: { patient: Patient; visits: Visit[] }) {
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="muted">{visits.length} visits</T>
        <Button small title="New visit" icon="add" onPress={() => router.push(`/visits/new?patientId=${patient.id}`)} />
      </Row>
      {visits.map((v) => (
        <VisitCard key={v.id} v={v} />
      ))}
      <Card style={{ backgroundColor: 'transparent', borderStyle: 'dashed' }}>
        <Row gap={8}>
          <Ionicons name="person-add-outline" size={16} color={C.muted} />
          <T variant="muted">
            Registered {fmtDateTime(patient.registeredAt)} by {userById(patient.registeredBy)?.name}
          </T>
        </Row>
      </Card>
    </View>
  );
}

function VitalsTable({ visits }: { visits: Visit[] }) {
  const rows = visits.filter((v) => Object.values(v.vitals).some(Boolean));
  if (!rows.length) return <Empty icon="heart-outline" title="No vitals recorded" text="Vitals are captured when recording a visit." />;
  const cols: [keyof Visit['vitals'], string][] = [
    ['bp', 'BP'],
    ['pulse', 'Pulse'],
    ['bloodSugar', 'Sugar'],
    ['temperature', 'Temp'],
    ['spo2', 'SpO₂'],
  ];
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Row style={{ backgroundColor: '#F8FAFC', padding: 10 }}>
        <T variant="label" style={{ flex: 1.4 }}>
          Date
        </T>
        {cols.map(([, l]) => (
          <T key={l} variant="label" style={{ flex: 1 }}>
            {l}
          </T>
        ))}
      </Row>
      {rows.map((v) => (
        <Row key={v.id} style={{ padding: 10, borderTopWidth: 1, borderColor: C.border }}>
          <T variant="small" style={{ flex: 1.4, color: C.text }}>
            {fmtDate(v.date)}
          </T>
          {cols.map(([k]) => (
            <T key={k} style={{ flex: 1 }}>
              {v.vitals[k] || '—'}
            </T>
          ))}
        </Row>
      ))}
    </Card>
  );
}

function Details({ patient: p }: { patient: Patient }) {
  return (
    <Section title="Patient details">
      <FieldRow>
        <View style={{ gap: 12 }}>
          <Field label="Date of birth" value={p.dob ? fmtDate(p.dob) : undefined} />
          <Field label="Address" value={p.address} />
          <Field label="Preferred language" value={p.preferredLanguage} />
          <Field label="Contact by" value={p.contactPreference} />
        </View>
        <View style={{ gap: 12 }}>
          <Field label="Medical history" value={p.medicalConditions.join(', ')} />
          <Field label="Allergies" value={p.allergies} />
          <Field label="Current medications" value={p.currentMedications} />
          <Field label="Consent" value={p.consentGiven ? `Given on ${fmtDateTime(p.consentAt)}` : 'Not recorded'} />
        </View>
      </FieldRow>
    </Section>
  );
}
