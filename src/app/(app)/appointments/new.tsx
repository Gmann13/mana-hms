import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { APPT_STATUS, fmtSlot } from '@/components/appointments';
import { CustomSection } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { askReason, DateField, PatientPicker } from '@/components/pickers';
import { Avatar, Button, Card, ChipSelect, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { AppointmentStatus, CustomValues, DepartmentId, Patient } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { dayKey, fmtDate } from '@/lib/format';
import { cleanCustom, useDepartmentOptions, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

/**
 * Book an appointment.
 *   ?patientId=…            from a patient file
 *   ?fromVisit=V00012        book the follow-up recorded on a visit
 *   ?planId=T0003&item=1     book a step of a treatment plan
 *   ?reschedule=A00004       move an existing appointment
 *   ?edit=A00004             change anything about it (admins)
 *   ?date=YYYY-MM-DD         preselect a day (from the schedule)
 */
export default function BookAppointment() {
  const params = useLocalSearchParams<{ patientId?: string; fromVisit?: string; planId?: string; item?: string; reschedule?: string; edit?: string; date?: string }>();
  const me = useMe()!;
  const st = useStore();
  const existing = st.appointments.find((a) => a.id === (params.edit ?? params.reschedule));
  /** Admins can change every detail; rescheduling only moves it. */
  const full = !!params.edit;
  const moving = !!existing && !full;
  const [status, setStatus] = useState<AppointmentStatus>(existing?.status ?? 'scheduled');
  const fromVisit = st.visits.find((v) => v.id === params.fromVisit);
  const plan = st.plans.find((p) => p.id === params.planId);
  const planItem = plan && params.item !== undefined ? plan.items[Number(params.item)] : undefined;
  const fixedPatientId = existing?.patientId ?? fromVisit?.patientId ?? plan?.patientId ?? params.patientId;

  const today = dayKey(new Date());
  const [patient, setPatient] = useState<Patient | undefined>(st.patients.find((p) => p.id === fixedPatientId));
  const [dept, setDept] = useState<DepartmentId>(
    existing?.departmentId ?? planItem?.departmentId ?? fromVisit?.departmentId ?? patient?.departmentId ?? (me.departments.length === 1 ? me.departments[0] : 'opd'),
  );
  const [date, setDate] = useState<string | undefined>(
    existing?.date ?? (fromVisit?.followUpDate && fromVisit.followUpDate >= today ? fromVisit.followUpDate : undefined) ?? (params.date && params.date >= today ? params.date : today),
  );
  const [time, setTime] = useState<string | undefined>(existing?.time);
  const [clinicianId, setClinicianId] = useState<string | undefined>(existing?.clinicianId ?? (me.role === 'intern' || me.role === 'pg' ? me.id : undefined));
  const [purpose, setPurpose] = useState(
    existing?.purpose ??
      (planItem ? `${planItem.name}${planItem.tooth ? ' wrt ' + planItem.tooth : ''}` : fromVisit ? 'Follow-up: ' + (fromVisit.diagnosis || fromVisit.chiefComplaint) : ''),
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');
  const setup = useFormSetup('appointment');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});
  const departments = useDepartmentOptions(dept);
  const slots = useOptions('timeSlots', existing?.time).map((o) => o.value).sort();

  if (full && me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;
  if ((params.reschedule || full) && !existing) return <Empty title="Appointment not found" />;
  if (patient && !canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Appointment" />;

  const booked = st.appointments.filter((a) => a.date === date && a.departmentId === dept && a.status !== 'cancelled' && a.id !== existing?.id);
  const clinicians = st.users.filter((u) => u.active).filter((u) => u.role === 'intern' || (u.role === 'pg' && u.departments.includes(dept)));
  const nowHHMM = new Date().toTimeString().slice(0, 5);

  const save = async () => {
    if (!patient) return setError('Choose a patient');
    if (!date) return setError('Choose a date');
    if (!time) return setError('Choose a time slot');
    if (!moving && !purpose.trim()) return setError('Enter the purpose of the visit');
    if (!moving) {
      const [missing] = setup.check({ clinicianId, notes }, custom);
      if (missing) return setError(missing);
    }
    if (existing && full) {
      const comment = await askReason({ title: 'Save changes to this appointment?' });
      if (!comment) return;
      st.updateRecord(
        'appointments',
        existing.id,
        { departmentId: dept, date, time, clinicianId, purpose: purpose.trim(), notes: notes.trim() || undefined, status, custom: cleanCustom(custom) },
        comment,
      );
      if (clinicianId) st.attachIntern(patient.id, clinicianId);
      st.showToast('Appointment updated');
    } else if (existing) {
      const comment = await askReason({ title: `Move to ${fmtDate(date)}, ${fmtSlot(time)}?`, action: 'Reschedule' });
      if (!comment) return;
      withReason(comment, () => st.rescheduleAppointment(existing.id, date, time));
      st.showToast(`Moved to ${fmtDate(date)}, ${fmtSlot(time)}`);
    } else {
      st.addAppointment({
        patientId: patient.id,
        departmentId: dept,
        date,
        time,
        clinicianId,
        purpose: purpose.trim(),
        notes: notes.trim() || undefined,
        fromVisitId: fromVisit?.id,
        planItem: plan && params.item !== undefined ? { planId: plan.id, index: Number(params.item) } : undefined,
        custom: cleanCustom(custom),
      });
      st.showToast(`Booked ${patient.name} · ${fmtDate(date)}, ${fmtSlot(time)}`);
    }
    goBack('/schedule');
  };

  return (
    <Screen
      maxWidth={900}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack('/schedule')} />
          <Button title={full ? 'Save changes' : existing ? 'Reschedule' : 'Book appointment'} icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: full ? 'Edit Appointment' : existing ? 'Reschedule' : 'Book Appointment' }} />
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>• {error}</T>
        </View>
      )}

      <Section title="Who & where">
        {fixedPatientId && patient ? (
          <Row gap={10}>
            <Avatar name={patient.name} size={36} />
            <View>
              <T style={{ fontWeight: '700' }}>{patient.name}</T>
              <T variant="small">
                {patient.id} · {patient.mobile}
              </T>
            </View>
          </Row>
        ) : (
          <PatientPicker
            value={patient}
            onChange={(p) => { setPatient(p); setDept(p.departmentId); }}
            onAddNew={() => router.push({ pathname: '/patients/new', params: { returnTo: 'appointment', date: date ?? '' } })}
          />
        )}
        {moving ? (
          <T variant="muted">
            {deptById(existing.departmentId).name} · {existing.purpose}
          </T>
        ) : (
          <>
            <ChipSelect label="Department" required value={dept} onChange={(d) => { setDept(d); setTime(undefined); }} options={departments} />
            <Input label="Purpose" required value={purpose} onChangeText={setPurpose} placeholder="e.g. RCT – 2nd sitting wrt 46" />
          </>
        )}
      </Section>

      <Section title="When">
        <DateField label="Date" required value={date} onChange={(d) => { setDate(d); setTime(undefined); }} minDate={full ? undefined : today} quick={[0, 1, 3, 7, 14]} />
        <T variant="label">
          Time slot <T style={{ color: C.danger }}>*</T>
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {slots.map((t) => {
            const n = booked.filter((a) => a.time === t).length;
            const past = !full && date === today && t < nowHHMM;
            const sel = t === time;
            return (
              <Pressable
                key={t}
                disabled={past}
                onPress={() => setTime(t)}
                style={{
                  width: 92,
                  paddingVertical: 8,
                  borderRadius: 10,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: sel ? C.primary : C.border,
                  backgroundColor: sel ? C.primary : past ? '#F1F5F9' : C.surface,
                  opacity: past ? 0.5 : 1,
                }}>
                <T style={{ fontWeight: '700', color: sel ? '#fff' : C.text }}>{fmtSlot(t)}</T>
                <T variant="small" style={{ color: sel ? '#D1FAE5' : n >= 3 ? C.danger : C.muted }}>
                  {n ? `${n} booked` : 'free'}
                </T>
              </Pressable>
            );
          })}
        </View>
        <T variant="small">Counts show bookings already in {deptById(dept).short} for this slot.</T>
      </Section>

      {full && (
        <Section title="Status">
          <ChipSelect value={status} onChange={setStatus} options={(Object.keys(APPT_STATUS) as AppointmentStatus[]).map((k) => ({ value: k, label: APPT_STATUS[k].label }))} />
        </Section>
      )}
      {!moving && (setup.on('clinicianId') || setup.on('notes')) && (
        <Section title="Clinician & notes">
          {setup.on('clinicianId') && (
            <>
              <ChipSelect
                label="Seen by"
                required={setup.req('clinicianId')}
                value={clinicianId}
                onChange={setClinicianId}
                options={clinicians.map((u) => ({ value: u.id, label: `${u.name}${u.role === 'pg' ? ' (PG)' : ''}` }))}
              />
              <T variant="small">The intern you choose is attached to this patient and will see them in My patients.</T>
            </>
          )}
          {setup.on('notes') && <Input label="Notes" required={setup.req('notes')} value={notes} onChangeText={setNotes} />}
        </Section>
      )}
      {!moving && <CustomSection form="appointment" value={custom} onChange={setCustom} />}

      {fromVisit && (
        <Card style={{ backgroundColor: C.primarySoft, borderColor: '#BFE3DC' }}>
          <T variant="small" style={{ color: C.primaryDark }}>
            Booking the follow-up from visit {fromVisit.id} ({fmtDate(fromVisit.date)}).
          </T>
        </Card>
      )}
    </Screen>
  );
}
