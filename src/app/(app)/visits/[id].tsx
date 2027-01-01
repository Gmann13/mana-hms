import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { visitTotal } from '@/components/domain';
import { summarizeTeeth, toothLabel } from '@/components/teeth';
import { RecordActions, RecordChanges } from '@/components/records';
import { Badge, Button, Card, Columns, Empty, Field, FieldRow, FooterBar, Input, Row, Screen, Section, StatusBadge, T } from '@/components/ui';
import { deptById, ROLE_LABEL, userById } from '@/data/master';
import type { Visit } from '@/data/types';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/format';
import { esc, printHtml, printPage } from '@/lib/print';
import { C } from '@/lib/theme';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { canApprove, canResubmit, canVerify } from '@/lib/workflow';
import { useMe, useStore, withReason } from '@/store';

export default function VisitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const v = useStore((s) => s.visits.find((x) => x.id === id));
  const appointments = useStore((s) => s.appointments);
  const patient = useStore((s) => s.patients.find((p) => p.id === v?.patientId));
  const { verify, approve, returnVisit, showToast, logAccess } = useStore();
  const [returning, setReturning] = useState(false);
  const [comment, setComment] = useState('');

  useLogView(v && patient && { kind: 'Visit', recordId: v.id, patientId: patient.id, patientName: patient.name }, !!patient && canSeePatient(me, patient));

  if (!v || !patient) return <Empty title="Visit not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;

  const mayVerify = canVerify(me, v);
  const mayApprove = canApprove(me, v);
  const mayResubmit = canResubmit(me, v);
  const total = visitTotal(v);
  const followUpBooked = appointments.some((a) => a.fromVisitId === v.id && a.status !== 'cancelled');

  const printRx = () => {
    logAccess({ action: 'print', kind: 'Prescription', recordId: v.id, patientId: patient.id, patientName: patient.name });
    return printHtml(
      printPage(
        `Prescription ${patient.name}`,
        `<h2>Prescription</h2>
<div class="grid">
  <div><span class="muted">Patient</span><br><b>${esc(patient.name)}</b> · ${patient.id}</div>
  <div><span class="muted">Age / Gender</span><br>${patient.age} y · ${patient.gender}</div>
  <div><span class="muted">Department</span><br>${esc(deptById(v.departmentId).name)}</div>
  <div><span class="muted">Date</span><br>${fmtDate(v.date)}</div>
</div>
${v.diagnosis ? `<p><span class="muted">Diagnosis:</span> ${esc(v.diagnosis)}</p>` : ''}
${patient.allergies ? `<p><b>Allergy:</b> ${esc(patient.allergies)}</p>` : ''}
<table><tr><th>℞ Medicine</th><th>Dose</th><th>Frequency</th><th>Duration</th></tr>
${v.medicines.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.dose)}</td><td>${esc(m.frequency)}</td><td>${esc(m.duration)}</td></tr>`).join('')}
</table>
${v.advice ? `<p><span class="muted">Advice:</span> ${esc(v.advice)}</p>` : ''}
${v.followUpDate ? `<p><span class="muted">Review on:</span> <b>${fmtDate(v.followUpDate)}</b></p>` : ''}
<div class="sign"><div class="muted">Treated by ${esc(userById(v.doctorId)?.name)}${v.approvedBy ? ' · approved by ' + esc(userById(v.approvedBy)?.name) : ''}</div><div>Signature</div></div>`,
      ),
    );
  };

  const footer =
    mayVerify || mayApprove || mayResubmit ? (
      <FooterBar>
        {returning ? (
          <View style={{ flex: 1, gap: 8 }}>
            <Input value={comment} onChangeText={setComment} placeholder="What needs to be corrected?" autoFocus multiline />
            <Row gap={10} style={{ justifyContent: 'flex-end' }}>
              <Button title="Cancel" variant="secondary" onPress={() => setReturning(false)} />
              <Button
                title="Send back"
                icon="arrow-undo"
                variant="danger"
                disabled={!comment.trim()}
                onPress={() => {
                  withReason(comment.trim(), () => returnVisit(v.id, comment.trim()));
                  setReturning(false);
                  setComment('');
                  showToast(`Returned to ${userById(v.doctorId)?.name}`);
                }}
              />
            </Row>
          </View>
        ) : mayResubmit ? (
          <Button title="Correct & resubmit" icon="create" onPress={() => router.push(`/visits/new?visitId=${v.id}`)} />
        ) : (
          <>
            <Button title="Return" icon="arrow-undo" variant="danger" onPress={() => setReturning(true)} />
            {mayVerify && (
              <Button
                title="Verify"
                icon="checkmark-circle"
                onPress={() => {
                  verify(v.id);
                  showToast('Verified · sent for faculty approval');
                }}
              />
            )}
            {mayApprove && (
              <Button
                title="Approve"
                icon="shield-checkmark"
                onPress={() => {
                  approve(v.id);
                  showToast('Approved · record locked');
                }}
              />
            )}
          </>
        )}
      </FooterBar>
    ) : undefined;

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: `Visit ${v.id}` }} />

      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <Row gap={6}>
            <Badge text={deptById(v.departmentId).name} />
            <T variant="h3">{v.visitType}</T>
          </Row>
          <StatusBadge status={v.status} long />
        </Row>
        {me.role === 'admin' && (
          <Row gap={8} style={{ justifyContent: 'flex-end' }}>
            <RecordActions k="visits" id={v.id} name={`visit ${v.id}`} onEdit={() => router.push(`/visits/new?visitId=${v.id}`)} back={`/patients/${patient.id}`} />
          </Row>
        )}
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <T style={{ fontWeight: '700' }}>
            {patient.name}
            <T variant="muted"> · {patient.id} · {patient.age} y {patient.gender}</T>
          </T>
          <Button small variant="ghost" title="Open patient file" icon="folder-open" onPress={() => router.push(`/patients/${patient.id}`)} />
        </Row>
        <T variant="muted">{fmtDateTime(v.date)}</T>
      </Card>

      <SignOff v={v} />

      <Columns ratio={[3, 2]}>
        <View style={{ gap: 14 }}>
          <Section title="Clinical record">
            <Field label="Chief complaint" value={v.chiefComplaint} />
            <Field label="Affected teeth" value={summarizeTeeth(v.teeth)} />
            <Field label="Clinical notes" value={v.clinicalNotes} />
            <Field label="Observations" value={v.observations} />
            <Field label="Investigations" value={v.investigations} />
            <Field label="Diagnosis" value={v.diagnosis} />
            <Field label="Treatment" value={v.treatment} />
          </Section>
          <Section title="Prescription">
            {v.medicines.length === 0 ? (
              <T variant="muted">No medicines prescribed.</T>
            ) : (
              v.medicines.map((m, i) => (
                <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
                  <T style={{ fontWeight: '700', color: C.primary }}>℞</T>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '600' }}>{m.name}</T>
                    <T variant="muted">{[m.dose, m.frequency, m.duration].filter(Boolean).join(' · ')}</T>
                  </View>
                </Row>
              ))
            )}
          </Section>
        </View>

        <View style={{ gap: 14 }}>
          <Section title="Vital signs">
            <FieldRow basis={90}>
              {(
                [
                  ['BP', v.vitals.bp, 'mmHg'],
                  ['Pulse', v.vitals.pulse, '/min'],
                  ['Sugar', v.vitals.bloodSugar, 'mg/dL'],
                  ['Temp', v.vitals.temperature, '°F'],
                  ['SpO₂', v.vitals.spo2, '%'],
                  ['Weight', v.vitals.weight, 'kg'],
                ] as const
              ).map(([l, val, unit]) => (
                <View key={l} style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10 }}>
                  <T variant="label">{l}</T>
                  <T style={{ fontWeight: '700', fontSize: 16, color: val ? C.text : C.faint }}>
                    {val || '—'} {val ? <T variant="small">{unit}</T> : null}
                  </T>
                </View>
              ))}
            </FieldRow>
          </Section>

          <Section title="Procedures & fees">
            {v.procedures.length === 0 && <T variant="muted">No billable procedures.</T>}
            {v.procedures.map((p, i) => (
              <Row key={i} style={{ justifyContent: 'space-between' }}>
                <T style={{ flex: 1 }}>
                  {p.name}
                  {p.tooth ? <T variant="muted"> · tooth {toothLabel(p.tooth)}</T> : null}
                </T>
                <T style={{ fontWeight: '600' }}>{fmtMoney(p.fee)}</T>
              </Row>
            ))}
            <Row style={{ justifyContent: 'space-between', backgroundColor: C.primarySoft, padding: 10, borderRadius: 10 }}>
              <T style={{ fontWeight: '700' }}>Total</T>
              <T style={{ fontWeight: '800', color: C.primaryDark }}>{fmtMoney(total)}</T>
            </Row>
          </Section>

          <Section title="Advice & follow-up">
            <Field label="Advice" value={v.advice} />
            <Field label="Remarks" value={v.remarks} />
            <Field label="Referred by" value={v.referredBy} />
            <Field label="Referred to" value={v.referredTo.map((d) => deptById(d).name).join(', ')} />
            <Field label="Follow-up" value={v.followUpDate ? fmtDate(v.followUpDate) : undefined} />
          </Section>
        </View>
      </Columns>
      <CustomDetails form="visit" value={v.custom} />

      <Row gap={10} wrap style={{ justifyContent: 'flex-end' }}>
        {v.followUpDate && !followUpBooked && (
          <Button variant="secondary" icon="calendar" title={`Book follow-up (${fmtDate(v.followUpDate)})`} onPress={() => router.push(`/appointments/new?fromVisit=${v.id}`)} />
        )}
        {v.followUpDate && followUpBooked && <Badge text="Follow-up booked" icon="calendar" />}
        <Button variant="secondary" icon="attach" title="Attach X-ray / report" onPress={() => router.push(`/files/new?patientId=${patient.id}&visitId=${v.id}`)} />
        {v.medicines.length > 0 && <Button variant="secondary" icon="print" title="Print prescription" onPress={printRx} />}
      </Row>

      <Section title="Activity">
        {[...v.history].reverse().map((h, i) => {
          const u = userById(h.by);
          return (
            <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
              <Ionicons name={EVENT_ICON[h.action]} size={18} color={h.action === 'returned' ? C.danger : C.primary} />
              <View style={{ flex: 1 }}>
                <T>
                  <T style={{ fontWeight: '600' }}>{u?.name}</T> {EVENT_TEXT[h.action]}
                </T>
                {h.comment && <T style={{ color: h.action === 'returned' ? C.danger : C.primaryDark }}>“{h.comment}”</T>}
                <T variant="small">{fmtDateTime(h.at)}</T>
              </View>
            </Row>
          );
        })}
      </Section>
      <RecordChanges k="visits" id={v.id} />
    </Screen>
  );
}

const EVENT_TEXT = {
  created: 'recorded this visit',
  verified: 'verified',
  approved: 'approved',
  returned: 'returned it for correction',
  resubmitted: 'resubmitted with corrections',
  edited: 'edited this record',
} as const;
const EVENT_ICON = {
  created: 'create-outline',
  verified: 'checkmark-circle-outline',
  approved: 'shield-checkmark-outline',
  returned: 'arrow-undo-outline',
  resubmitted: 'refresh-outline',
  edited: 'create-outline',
} as const;

/** Treated by → Verified by → Approved by */
function SignOff({ v }: { v: Visit }) {
  const doctor = userById(v.doctorId);
  const steps = [
    { label: 'Treated by', user: doctor, at: v.history[0]?.at, done: true },
    { label: 'Verified by', user: userById(v.verifiedBy), at: v.verifiedAt, done: !!v.verifiedBy },
    { label: 'Approved by', user: userById(v.approvedBy), at: v.approvedAt, done: !!v.approvedBy },
  ];
  return (
    <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {steps.map((st, i) => (
          <View key={st.label} style={{ flexBasis: 180, flexGrow: 1, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: st.done ? C.primary : '#F1F5F9',
              }}>
              {st.done ? <Ionicons name="checkmark" size={16} color="#fff" /> : <T variant="small">{i + 1}</T>}
            </View>
            <View style={{ flex: 1 }}>
              <T variant="label">{st.label}</T>
              {st.user ? (
                <>
                  <T style={{ fontWeight: '600' }}>{st.user.name}</T>
                  <T variant="small">
                    {ROLE_LABEL[st.user.role]} · {fmtDateTime(st.at)}
                  </T>
                </>
              ) : (
                <T variant="muted">Pending</T>
              )}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}
