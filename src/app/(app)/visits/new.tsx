import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { CustomSection } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { askReason, DateField } from '@/components/pickers';
import { ProcedurePicker } from '@/components/procedures';
import { ToothField, ToothSelector } from '@/components/teeth';
import { Badge, Button, Card, Chip, ChipSelect, Columns, Divider, Empty, FieldRow, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { CustomValues, DepartmentId, Medicine, ProcedureLine, VisitType, Vitals } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { dayKey, fmtMoney, toDate } from '@/lib/format';
import { cleanCustom, useDefaultOption, useDepartmentOptions, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { canResubmit, initialStatus, STATUS_LABEL } from '@/lib/workflow';
import { useMe, useStore, withReason } from '@/store';

const pad = (n: number) => String(n).padStart(2, '0');

export default function VisitForm() {
  const { patientId, visitId, appointmentId } = useLocalSearchParams<{ patientId?: string; visitId?: string; appointmentId?: string }>();
  const me = useMe()!;
  const existing = useStore((s) => s.visits.find((v) => v.id === visitId));
  const patient = useStore((s) => s.patients.find((p) => p.id === (existing?.patientId ?? patientId)));
  const addVisit = useStore((s) => s.addVisit);
  const updateVisit = useStore((s) => s.updateVisit);
  const showToast = useStore((s) => s.showToast);
  const rxTemplates = useStore((s) => s.rxTemplates);
  const appointment = useStore((s) => s.appointments.find((a) => a.id === appointmentId));

  const setup = useFormSetup('visit');
  const { on, req } = setup;
  const quickMedicines = useStore((s) => s.masters.medicines);
  const firstType = useDefaultOption('visitType', appointment?.fromVisitId ? 'Follow-up' : patient?.departmentId === 'opd' ? 'OPD Checkup' : 'Treatment');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});

  const start = existing ? new Date(existing.date) : new Date();
  const [date, setDate] = useState<string | undefined>(dayKey(start));
  const [time, setTime] = useState(`${pad(start.getHours())}:${pad(start.getMinutes())}`);
  const [dept, setDept] = useState<DepartmentId>(existing?.departmentId ?? appointment?.departmentId ?? patient?.departmentId ?? 'opd');
  const [visitType, setVisitType] = useState<VisitType>(
    existing?.visitType ?? firstType,
  );
  const [vitals, setVitals] = useState<Vitals>(existing?.vitals ?? {});
  const [clin, setClin] = useState({
    chiefComplaint: existing?.chiefComplaint ?? appointment?.purpose ?? '',
    clinicalNotes: existing?.clinicalNotes ?? '',
    observations: existing?.observations ?? '',
    investigations: existing?.investigations ?? '',
    diagnosis: existing?.diagnosis ?? '',
    treatment: existing?.treatment ?? '',
    advice: existing?.advice ?? '',
    remarks: existing?.remarks ?? '',
    referredBy: existing?.referredBy ?? '',
  });
  const [teeth, setTeeth] = useState<string[]>(existing?.teeth ?? []);
  const [procedures, setProcedures] = useState<ProcedureLine[]>(existing?.procedures ?? []);
  const [medicines, setMedicines] = useState<Medicine[]>(existing?.medicines ?? []);
  const [referredTo, setReferredTo] = useState<DepartmentId[]>(existing?.referredTo ?? []);
  const [followUp, setFollowUp] = useState<string | undefined>(existing?.followUpDate);
  const [errors, setErrors] = useState<string[]>([]);
  const visitTypes = useOptions('visitType', visitType);
  const departments = useDepartmentOptions(dept);
  const referTo = useDepartmentOptions(referredTo).filter((d) => d.value !== 'opd' && d.value !== dept);

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Visit" />;

  if (existing && me.role !== 'admin' && !canResubmit(me, existing))
    return <Empty icon="lock-closed-outline" title="This record is locked" text={`${patient.name}’s visit ${existing.id} can only be changed after a reviewer returns it to its author, or by an admin.`} />;
  const byAdmin = me.role === 'admin';
  const lastReturn = existing ? [...existing.history].reverse().find((h) => h.action === 'returned') : undefined;
  const total = procedures.reduce((s, p) => s + p.fee, 0);
  const templates = [...rxTemplates].sort((a, b) => Number(b.departmentId === dept) - Number(a.departmentId === dept));

  const save = async () => {
    const e: string[] = [];
    const d = date;
    const tm = time.match(/^(\d{1,2}):(\d{2})$/);
    if (!d) e.push('Choose the visit date');
    if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59) e.push('Time must be HH:MM (24h)');
    if (!clin.chiefComplaint.trim()) e.push('Chief complaint is required');
    e.push(...setup.check({ ...clin, ...vitals, teeth, referredTo, followUpDate: followUp }, custom));
    setErrors(e);
    if (e.length) return;

    const when = toDate(d!);
    when.setHours(Number(tm![1]), Number(tm![2]));
    const draft = {
      patientId: patient.id,
      date: when.toISOString(),
      departmentId: dept,
      visitType,
      ...clin,
      teeth,
      vitals,
      procedures,
      medicines: medicines.filter((m) => m.name.trim()),
      referredTo,
      followUpDate: followUp,
      custom: cleanCustom(custom),
    };
    if (existing) {
      const comment = await askReason({ title: byAdmin ? `Save changes to visit ${existing.id}?` : 'Resubmit for sign-off?', action: byAdmin ? undefined : 'Resubmit' });
      if (!comment) return;
      withReason(comment, () => updateVisit(existing.id, draft));
      showToast(byAdmin ? 'Visit updated' : 'Corrections resubmitted for sign-off');
      router.replace(`/visits/${existing.id}`);
    } else {
      const v = addVisit(draft, { appointmentId: appointment?.id });
      showToast(v.status === 'approved' ? 'Visit saved and approved' : 'Visit saved · sent for sign-off');
      router.replace(`/visits/${v.id}`);
    }
  };

  const setC = (k: keyof typeof clin) => (t: string) => setClin((x) => ({ ...x, [k]: t }));
  const setV = (k: keyof Vitals) => (t: string) => setVitals((x) => ({ ...x, [k]: t }));
  const updMed = (i: number, k: keyof Medicine, t: string) => setMedicines((m) => m.map((x, j) => (j === i ? { ...x, [k]: t } : x)));

  return (
    <Screen
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack('/patients')} />
          <Button title={existing ? (byAdmin ? 'Save changes' : 'Resubmit') : 'Save visit'} icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: existing ? 'Correct & Resubmit' : 'Record Visit' }} />

      <Card style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <T variant="h3">
            {patient.name} <T variant="muted">· {patient.id}</T>
          </T>
          <T variant="muted">
            {patient.age} y · {patient.gender}
          </T>
        </Row>
        <Row gap={6} wrap>
          <Ionicons name="git-network-outline" size={15} color={C.muted} />
          <T variant="muted">
            Recorded by {me.name} · will be: <T style={{ fontWeight: '600' }}>{STATUS_LABEL[initialStatus(me)]}</T>
          </T>
        </Row>
        {(patient.medicalConditions.length > 0 || patient.allergies) && (
          <Row wrap gap={6}>
            <Ionicons name="warning" size={15} color={C.danger} />
            {patient.medicalConditions.map((c) => (
              <Badge key={c} text={c} fg={C.danger} bg={C.dangerSoft} />
            ))}
            {patient.allergies && <Badge text={`Allergy: ${patient.allergies}`} fg={C.danger} bg={C.dangerSoft} />}
          </Row>
        )}
      </Card>

      {lastReturn && existing?.status === 'returned' && (
        <Card style={{ backgroundColor: C.dangerSoft, borderColor: '#FCA5A5', gap: 4 }}>
          <T style={{ fontWeight: '700', color: C.danger }}>Returned with comment</T>
          <T style={{ color: C.danger }}>{lastReturn.comment}</T>
        </Card>
      )}

      {errors.length > 0 && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12, gap: 2 }}>
          {errors.map((e) => (
            <T key={e} style={{ color: C.danger }}>
              • {e}
            </T>
          ))}
        </View>
      )}

      <Columns>
        <View style={{ gap: 14 }}>
          <Section title="Visit">
            <FieldRow>
              <DateField label="Date" required value={date} onChange={setDate} />
              <Input label="Time" required value={time} onChangeText={setTime} placeholder="HH:MM" />
            </FieldRow>
            <ChipSelect label="Department" required value={dept} onChange={setDept} options={departments} />
            <ChipSelect label="Visit type" required value={visitType} onChange={setVisitType} options={visitTypes} />
          </Section>

          {(['bp', 'pulse', 'bloodSugar', 'temperature', 'spo2', 'weight'] as const).some(on) && <Section title="Vital signs">
            <FieldRow basis={110}>
              {on('bp') && <Input label="BP (mmHg)" required={req('bp')} value={vitals.bp ?? ''} onChangeText={setV('bp')} placeholder="120/80" />}
              {on('pulse') && <Input label="Pulse (/min)" required={req('pulse')} value={vitals.pulse ?? ''} onChangeText={setV('pulse')} keyboardType="number-pad" />}
              {on('bloodSugar') && <Input label="Blood sugar (mg/dL)" required={req('bloodSugar')} value={vitals.bloodSugar ?? ''} onChangeText={setV('bloodSugar')} keyboardType="number-pad" />}
            </FieldRow>
            <FieldRow basis={110}>
              {on('temperature') && <Input label="Temp (°F)" required={req('temperature')} value={vitals.temperature ?? ''} onChangeText={setV('temperature')} keyboardType="decimal-pad" />}
              {on('spo2') && <Input label="SpO₂ (%)" required={req('spo2')} value={vitals.spo2 ?? ''} onChangeText={setV('spo2')} keyboardType="number-pad" />}
              {on('weight') && <Input label="Weight (kg)" required={req('weight')} value={vitals.weight ?? ''} onChangeText={setV('weight')} keyboardType="decimal-pad" />}
            </FieldRow>
          </Section>}

          <Section title="Clinical notes">
            <Input label="Chief complaint" required value={clin.chiefComplaint} onChangeText={setC('chiefComplaint')} multiline />
            {on('teeth') && <ToothSelector value={teeth} onChange={setTeeth} />}
            {on('clinicalNotes') && <Input label="Clinical notes / history" required={req('clinicalNotes')} value={clin.clinicalNotes} onChangeText={setC('clinicalNotes')} multiline />}
            {on('observations') && <Input label="Observations / examination" required={req('observations')} value={clin.observations} onChangeText={setC('observations')} multiline />}
            {on('investigations') && <Input label="Investigations suggested" required={req('investigations')} value={clin.investigations} onChangeText={setC('investigations')} placeholder="e.g. IOPA wrt 46, OPG" />}
            {on('diagnosis') && <Input label="Diagnosis" required={req('diagnosis')} value={clin.diagnosis} onChangeText={setC('diagnosis')} multiline />}
            {on('treatment') && <Input label="Treatment done" required={req('treatment')} value={clin.treatment} onChangeText={setC('treatment')} multiline />}
          </Section>
        </View>

        <View style={{ gap: 14 }}>
          <Section title="Procedures & fees">
            <ProcedurePicker
              dept={dept}
              onPick={(p) => setProcedures((x) => [...x, { code: p.code, name: p.name, fee: p.fee, tooth: p.perTooth ? '' : undefined }])}
            />
            {procedures.length > 0 && <Divider />}
            {procedures.map((p, i) => (
              <Row key={i} gap={8}>
                <T style={{ flex: 1 }}>{p.name}</T>
                {p.tooth !== undefined && (
                  <ToothField value={p.tooth} onChange={(t) => setProcedures((x) => x.map((y, j) => (j === i ? { ...y, tooth: t } : y)))} />
                )}
                <T style={{ width: 70, textAlign: 'right', fontWeight: '600' }}>{fmtMoney(p.fee)}</T>
                <Pressable onPress={() => setProcedures((x) => x.filter((_, j) => j !== i))} hitSlop={8}>
                  <Ionicons name="close-circle" size={20} color={C.faint} />
                </Pressable>
              </Row>
            ))}
            <Row style={{ justifyContent: 'space-between', backgroundColor: C.primarySoft, padding: 10, borderRadius: 10 }}>
              <T style={{ fontWeight: '700' }}>Total fee</T>
              <T style={{ fontWeight: '800', fontSize: 17, color: C.primaryDark }}>{fmtMoney(total)}</T>
            </Row>
          </Section>

          <Section title="Prescription" right={<Button small variant="ghost" icon="add" title="Blank row" onPress={() => setMedicines((m) => [...m, { name: '', dose: '', frequency: '', duration: '' }])} />}>
            {templates.length > 0 && (
              <>
                <T variant="label">Apply template</T>
                <Row wrap gap={6}>
                  {templates.map((t) => (
                    <Chip
                      key={t.id}
                      icon="document-text-outline"
                      label={`${t.name} (${deptById(t.departmentId).short})`}
                      onPress={() => {
                        setMedicines((x) => [...x, ...t.medicines.map((m) => ({ ...m }))]);
                        if (t.advice) setClin((c) => ({ ...c, advice: c.advice ? `${c.advice}\n${t.advice}` : t.advice! }));
                        showToast(`Applied "${t.name}"`);
                      }}
                    />
                  ))}
                </Row>
              </>
            )}
            <T variant="label">Quick add</T>
            <Row wrap gap={6}>
              {quickMedicines.map((m) => (
                <Chip key={m.name} label={m.name} icon="add" onPress={() => setMedicines((x) => [...x, { ...m }])} />
              ))}
            </Row>
            {medicines.map((m, i) => (
              <View key={i} style={{ gap: 6, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC' }}>
                <Row>
                  <TextInput value={m.name} onChangeText={(t) => updMed(i, 'name', t)} placeholder="Medicine" placeholderTextColor={C.faint} style={{ flex: 1, fontWeight: '600', color: C.text, fontSize: 15 }} />
                  <Pressable onPress={() => setMedicines((x) => x.filter((_, j) => j !== i))} hitSlop={8}>
                    <Ionicons name="trash-outline" size={18} color={C.danger} />
                  </Pressable>
                </Row>
                <Row gap={6}>
                  {(['dose', 'frequency', 'duration'] as const).map((k) => (
                    <TextInput
                      key={k}
                      value={m[k]}
                      onChangeText={(t) => updMed(i, k, t)}
                      placeholder={k[0].toUpperCase() + k.slice(1)}
                      placeholderTextColor={C.faint}
                      style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, color: C.text, backgroundColor: '#fff' }}
                    />
                  ))}
                </Row>
              </View>
            ))}
          </Section>

          <Section title="Advice, referral & follow-up">
            {on('advice') && <Input label="Advice" required={req('advice')} value={clin.advice} onChangeText={setC('advice')} multiline />}
            {on('remarks') && <Input label="Remarks" required={req('remarks')} value={clin.remarks} onChangeText={setC('remarks')} />}
            {on('referredBy') && <Input label="Referred by" required={req('referredBy')} value={clin.referredBy} onChangeText={setC('referredBy')} placeholder="e.g. OPD, Dr. name, external clinic" />}
            {on('referredTo') && <ChipSelect
              label="Refer to department"
              required={req('referredTo')}
              value={referredTo}
              onChange={setReferredTo}
              options={referTo}
            />}
            {on('followUpDate') && (
              <DateField label="Follow-up date" required={req('followUpDate')} value={followUp} onChange={setFollowUp} minDate={dayKey(new Date())} quick={[3, 7, 14, 30]} clearable placeholder="No follow-up" />
            )}
            {followUp && <T variant="small">After saving, book it from the visit record or Schedule → Follow-ups to book.</T>}
          </Section>
          <CustomSection form="visit" value={custom} onChange={setCustom} />
        </View>
      </Columns>
    </Screen>
  );
}
