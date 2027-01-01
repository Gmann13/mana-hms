import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppointmentRow } from '@/components/appointments';
import { Calendar } from '@/components/pickers';
import { Button, Card, Chip, Columns, Empty, Row, Screen, Section, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { DepartmentId } from '@/data/types';
import { useVisibleIds } from '@/lib/access';
import { addDays, dayKey, fmtDate, toDate } from '@/lib/format';
import { C, useLayout } from '@/lib/theme';
import { useMe, useStore } from '@/store';

const inScope = (myDepts: DepartmentId[], filter: DepartmentId | 'mine' | 'all', d: DepartmentId) =>
  filter === 'all' || (filter === 'mine' ? myDepts.includes(d) : d === filter);

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Department appointment book + follow-ups that still need booking.
 * Interns see their own patients only.
 */
export default function Schedule() {
  const me = useMe()!;
  const appointments = useStore((s) => s.appointments);
  const departments = useStore((s) => s.departments);
  const visits = useStore((s) => s.visits);
  const patients = useStore((s) => s.patients);
  const visible = useVisibleIds();
  const { twoCol } = useLayout();
  const [day, setDay] = useState(dayKey(new Date()));
  const [dept, setDept] = useState<DepartmentId | 'mine' | 'all'>(me.role === 'intern' || me.role === 'admin' ? 'all' : 'mine');
  const [tab, setTab] = useState<'day' | 'followups'>('day');

  const mine = useMemo(
    () => appointments.filter((a) => visible.has(a.patientId) && inScope(me.departments, dept, a.departmentId)),
    [appointments, visible, dept, me],
  );

  const dayList = mine.filter((a) => a.date === day).sort((a, b) => a.time.localeCompare(b.time));
  const marks = useMemo(() => {
    const m: Record<string, number> = {};
    mine.forEach((a) => {
      if (a.status !== 'cancelled') m[a.date] = (m[a.date] ?? 0) + 1;
    });
    return m;
  }, [mine]);

  // Follow-ups recorded on a visit that have no appointment booked yet
  const followUps = useMemo(() => {
    const booked = new Set(appointments.filter((a) => a.fromVisitId && a.status !== 'cancelled').map((a) => a.fromVisitId));
    const latest = new Map<string, (typeof visits)[number]>();
    visits.forEach((v) => {
      const cur = latest.get(v.patientId);
      if (!cur || v.date > cur.date) latest.set(v.patientId, v);
    });
    return [...latest.values()]
      .filter((v) => v.followUpDate && !booked.has(v.id) && visible.has(v.patientId) && inScope(me.departments, dept, v.departmentId))
      .sort((a, b) => a.followUpDate!.localeCompare(b.followUpDate!));
  }, [appointments, visits, visible, dept, me]);

  const today = dayKey(new Date());
  const strip = Array.from({ length: 14 }, (_, i) => dayKey(addDays(new Date(), i - 1)));
  const counts = (st: string) => dayList.filter((a) => a.status === st).length;

  const deptChips = (
    <Row wrap gap={6}>
      {me.role !== 'intern' && me.role !== 'admin' && <Chip label="My departments" selected={dept === 'mine'} onPress={() => setDept('mine')} />}
      <Chip label="All" selected={dept === 'all'} onPress={() => setDept('all')} />
      {departments.filter((d) => d.id !== 'opd').map((d) => (
        <Chip key={d.id} label={d.short} selected={dept === d.id} onPress={() => setDept(d.id)} />
      ))}
    </Row>
  );

  const dayView = (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="h2">{day === today ? 'Today' : fmtDate(day)}</T>
        <T variant="muted">
          {dayList.length} booked · {counts('checked_in')} waiting · {counts('completed')} done
        </T>
      </Row>
      {dayList.length === 0 ? (
        <Empty icon="calendar-outline" title="No appointments" text="Nothing booked for this day." />
      ) : (
        dayList.map((a) => <AppointmentRow key={a.id} a={a} />)
      )}
    </View>
  );

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row gap={6}>
          <Chip label="Day view" selected={tab === 'day'} onPress={() => setTab('day')} />
          <Chip label={`Follow-ups to book (${followUps.length})`} selected={tab === 'followups'} onPress={() => setTab('followups')} />
        </Row>
        <Button small title="Book appointment" icon="add" onPress={() => router.push(`/appointments/new?date=${day}`)} />
      </Row>
      {deptChips}

      {tab === 'followups' ? (
        <Section title="Follow-ups waiting for an appointment">
          {followUps.length === 0 && <T variant="muted">Every follow-up has been booked.</T>}
          {followUps.map((v) => {
            const p = patients.find((x) => x.id === v.patientId);
            const overdue = v.followUpDate! < today;
            return (
              <Card key={v.id} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }} wrap>
                  <T style={{ fontWeight: '700' }}>{p?.name}</T>
                  <T style={{ color: overdue ? C.danger : C.text, fontWeight: '600' }}>
                    {overdue ? 'Overdue · ' : 'Due '} {fmtDate(v.followUpDate)}
                  </T>
                </Row>
                <T variant="small">
                  {deptById(v.departmentId).short} · {v.diagnosis || v.chiefComplaint}
                </T>
                <Row gap={8} style={{ justifyContent: 'flex-end' }}>
                  <Button small variant="ghost" title="View visit" onPress={() => router.push(`/visits/${v.id}`)} />
                  <Button small icon="calendar" title="Book" onPress={() => router.push(`/appointments/new?fromVisit=${v.id}`)} />
                </Row>
              </Card>
            );
          })}
        </Section>
      ) : twoCol ? (
        <Columns ratio={[2, 3]}>
          <Card>
            <Calendar value={day} onChange={setDay} marks={marks} />
            <Button small variant="ghost" title="Jump to today" onPress={() => setDay(today)} style={{ alignSelf: 'center', marginTop: 6 }} />
          </Card>
          {dayView}
        </Columns>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {strip.map((d) => {
              const sel = d === day;
              const dt = toDate(d);
              return (
                <Pressable
                  key={d}
                  onPress={() => setDay(d)}
                  style={{
                    width: 54,
                    paddingVertical: 8,
                    borderRadius: 12,
                    alignItems: 'center',
                    backgroundColor: sel ? C.primary : C.surface,
                    borderWidth: 1,
                    borderColor: sel ? C.primary : C.border,
                  }}>
                  <T variant="small" style={{ color: sel ? '#D1FAE5' : C.muted }}>
                    {d === today ? 'Today' : DOW[dt.getDay()]}
                  </T>
                  <T style={{ fontWeight: '800', fontSize: 17, color: sel ? '#fff' : C.text }}>{dt.getDate()}</T>
                  <View style={{ height: 5, width: 5, borderRadius: 3, marginTop: 2, backgroundColor: marks[d] ? (sel ? '#fff' : C.primary) : 'transparent' }} />
                </Pressable>
              );
            })}
          </ScrollView>
          {dayView}
        </>
      )}
    </Screen>
  );
}
