import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { AppointmentRow } from '@/components/appointments';
import { VisitCard } from '@/components/domain';
import { goSection } from '@/components/nav';
import { Button, Card, Columns, Empty, Row, Screen, Section, Stat, T } from '@/components/ui';
import { useVisibleIds } from '@/lib/access';
import { isExpired, isExpiring, isLow } from '@/lib/inventory';
import { dayKey, fmtDate, fmtMoney, isToday } from '@/lib/format';
import { C } from '@/lib/theme';
import { needsMyAction } from '@/lib/workflow';
import { useMe, useStore } from '@/store';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const me = useMe()!;
  const patients = useStore((s) => s.patients);
  const allVisits = useStore((s) => s.visits);
  const appointments = useStore((s) => s.appointments);
  const payments = useStore((s) => s.payments);
  const departments = useStore((s) => s.departments);
  const visible = useVisibleIds();
  const inventory = useStore((s) => s.inventory);
  const campaigns = useStore((s) => s.campaigns);
  const messages = useStore((s) => s.messages);
  const showAdmin = me.role === 'admin' || me.role === 'hod';

  const d = useMemo(() => {
    const visits = allVisits.filter((v) => visible.has(v.patientId));
    const todayVisits = visits.filter((v) => isToday(v.date));
    const mine = allVisits
      .filter((v) => (me.role === 'admin' ? v.status !== 'approved' : needsMyAction(me, v)))
      .sort((a, b) => b.date.localeCompare(a.date));
    const byDept = departments.map((dep) => ({ dep, n: todayVisits.filter((v) => v.departmentId === dep.id).length })).filter((x) => x.n > 0);
    const today = dayKey(new Date());
    const appts = appointments
      .filter((a) => a.date === today && visible.has(a.patientId) && (me.role !== 'intern' || a.clinicianId === me.id || !a.clinicianId))
      .sort((a, b) => a.time.localeCompare(b.time));
    return {
      newPatients: patients.filter((p) => visible.has(p.id) && isToday(p.registeredAt)).length,
      todayVisits,
      collected: payments.filter((p) => visible.has(p.patientId) && isToday(p.at)).reduce((s, p) => s + p.amount, 0),
      mine,
      byDept,
      maxDept: Math.max(1, ...byDept.map((x) => x.n)),
      appts,
      pendingAppts: appts.filter((a) => a.status === 'scheduled' || a.status === 'checked_in').length,
      recent: [...visits].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    };
  }, [allVisits, patients, appointments, payments, visible, me, departments]);

  const firstName = me.name.replace(/^Dr\.\s*/, '').split(' ')[0];
  const actionLabel =
    me.role === 'pg' ? 'To verify' : me.role === 'hod' || me.role === 'faculty' ? 'To approve' : me.role === 'admin' ? 'Pending sign-off (all)' : 'Returned to me';
  const scope = me.role === 'intern' ? ' (my patients)' : '';

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <T variant="h1">
          {greeting()}, {me.name.startsWith('Dr.') ? 'Dr. ' : ''}
          {firstName}
        </T>
        <T variant="muted">
          {me.title} · {fmtDate(new Date().toISOString())}
        </T>
      </View>

      <Row wrap gap={12}>
        <Stat label={`Appointments left today`} value={d.pendingAppts} icon="calendar" onPress={() => goSection('/schedule')} />
        <Stat label={`Visits today${scope}`} value={d.todayVisits.length} icon="pulse" tone="#7C3AED" />
        <Stat label={actionLabel} value={d.mine.length} icon="checkmark-done" tone="#D97706" onPress={() => goSection('/inbox')} />
        <Stat label={`Collected today${scope}`} value={fmtMoney(d.collected)} icon="cash" tone="#16A34A" onPress={() => router.push('/billing')} />
      </Row>

      {showAdmin && (
        <Row wrap gap={12}>
          <Stat label="Items low on stock" value={inventory.filter(isLow).length} icon="trending-down" tone="#D97706" onPress={() => router.push('/admin/inventory')} />
          <Stat label="Expired / expiring stock" value={inventory.filter((i) => isExpired(i) || isExpiring(i)).length} icon="hourglass" tone="#DC2626" onPress={() => router.push('/admin/inventory')} />
          <Stat label="Active campaigns" value={campaigns.filter((c) => c.status === 'active').length} icon="megaphone" tone="#0369A1" onPress={() => router.push('/admin/campaigns')} />
          <Stat label="Failed messages" value={messages.filter((m) => m.status === 'failed').length} icon="alert-circle" tone="#DC2626" onPress={() => router.push('/sms')} />
        </Row>
      )}

      <Row wrap gap={10}>
        <Button title="Register patient" icon="person-add" onPress={() => router.push('/patients/new')} />
        <Button title="Book appointment" icon="calendar" variant="secondary" onPress={() => router.push('/appointments/new')} />
        <Button title={me.role === 'intern' ? 'My patients' : 'Find patient'} icon="search" variant="secondary" onPress={() => goSection('/patients')} />
      </Row>

      <Columns ratio={[3, 2]}>
        <View style={{ gap: 14 }}>
          <Section
            title="Needs your attention"
            right={d.mine.length > 3 ? <Button small variant="ghost" title="See all" onPress={() => goSection('/inbox')} /> : undefined}>
            {d.mine.length === 0 ? (
              <Empty icon="checkmark-circle-outline" title="All caught up" text="No records are waiting for you." />
            ) : (
              d.mine.slice(0, 3).map((v) => <VisitCard key={v.id} v={v} showPatient />)
            )}
          </Section>
          <Section title="Latest activity">
            {d.recent.length === 0 ? <T variant="muted">No visits yet.</T> : d.recent.map((v) => <VisitCard key={v.id} v={v} showPatient />)}
          </Section>
        </View>

        <View style={{ gap: 14 }}>
          <Section title="Today's appointments" right={<Button small variant="ghost" title="Schedule" onPress={() => goSection('/schedule')} />}>
            {d.appts.length === 0 ? (
              <T variant="muted">No appointments today.</T>
            ) : (
              d.appts.slice(0, 6).map((a) => <AppointmentRow key={a.id} a={a} compact />)
            )}
          </Section>
          <Section title="Today by department">
            {d.byDept.length === 0 ? (
              <T variant="muted">No visits recorded yet today.</T>
            ) : (
              d.byDept.map(({ dep, n }) => (
                <View key={dep.id} style={{ gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T>{dep.name}</T>
                    <T style={{ fontWeight: '700' }}>{n}</T>
                  </Row>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: C.primarySoft }}>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: C.primary, width: `${(n / d.maxDept) * 100}%` }} />
                  </View>
                </View>
              ))
            )}
          </Section>
          <Card style={{ gap: 6, backgroundColor: C.primarySoft, borderColor: '#BFE3DC' }}>
            <T variant="h3">Sign-off chain</T>
            <T variant="muted">Intern records → PG verifies → Faculty / HOD approves. Either reviewer can send a record back with a comment.</T>
          </Card>
        </View>
      </Columns>
    </Screen>
  );
}
