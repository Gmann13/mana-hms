import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';

import { BarChart, BarList, ChartCard, Table } from '@/components/charts';
import { Button, Card, Chip, Row, Screen, Stat, T } from '@/components/ui';
import { deptById, ROLE_LABEL, userById } from '@/data/master';
import type { DepartmentId } from '@/data/types';
import { useVisibleIds } from '@/lib/access';
import { visitTotal } from '@/lib/billing';
import { addDays, dayKey, fmtDate, fmtMoney } from '@/lib/format';
import { sourceName } from '@/lib/masters';
import { esc, printHtml, printPage } from '@/lib/print';
import { useMe, useStore, trashed } from '@/store';

type Range = 7 | 30 | 'month';
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Reports, scoped by role:
 *  Intern      → "My logbook": only records they wrote
 *  PG / faculty → their departments by default (can widen to all)
 *  HOD / admin → everything
 */
export default function Reports() {
  const me = useMe()!;
  const st = useStore();
  const visible = useVisibleIds();
  const isIntern = me.role === 'intern';
  const [range, setRange] = useState<Range>(30);
  const [dept, setDept] = useState<DepartmentId | 'mine' | 'all'>(me.role === 'pg' || me.role === 'faculty' || me.role === 'hod' ? 'mine' : 'all');

  const r = useMemo(() => {
    const now = new Date();
    const start = range === 'month' ? dayKey(new Date(now.getFullYear(), now.getMonth(), 1)) : dayKey(addDays(now, -(range - 1)));
    const days: string[] = [];
    for (let d = new Date(start + 'T00:00:00'); dayKey(d) <= dayKey(now); d = addDays(d, 1)) days.push(dayKey(d));
    const inDept = (d: DepartmentId) => dept === 'all' || (dept === 'mine' ? me.departments.includes(d) : d === dept);
    const inRange = (iso: string) => dayKey(iso) >= start;

    const visits = st.visits.filter((v) => inRange(v.date) && inDept(v.departmentId) && (isIntern ? v.doctorId === me.id : visible.has(v.patientId)));
    const patients = st.patients.filter((p) => inRange(p.registeredAt) && visible.has(p.id) && (isIntern ? p.registeredBy === me.id : true));
    const payments = st.payments.filter((p) => inRange(p.at) && visible.has(p.patientId) && (isIntern ? p.receivedBy === me.id : true));
    const appts = st.appointments.filter((a) => a.date >= start && a.date <= dayKey(now) && inDept(a.departmentId) && visible.has(a.patientId) && (isIntern ? a.clinicianId === me.id : true));

    const perDay = (fn: (day: string) => number) =>
      days.map((d) => {
        const dt = new Date(d + 'T00:00:00');
        return { label: days.length > 10 ? String(dt.getDate()) : DOW[dt.getDay()], full: fmtDate(d), value: fn(d) };
      });

    const procs = new Map<string, { n: number; fee: number }>();
    visits.forEach((v) => v.procedures.forEach((p) => {
      const x = procs.get(p.name) ?? { n: 0, fee: 0 };
      procs.set(p.name, { n: x.n + 1, fee: x.fee + p.fee });
    }));

    const modes = new Map<string, number>();
    payments.forEach((p) => modes.set(p.mode, (modes.get(p.mode) ?? 0) + p.amount));

    const sources = new Map<string, number>();
    patients.forEach((p) => {
      const k = sourceName(p.source, [...st.campaigns, ...trashed(st.trash, 'campaigns')], st.masters);
      sources.set(k, (sources.get(k) ?? 0) + 1);
    });

    // Sign-off turnaround: hours from record to final approval
    const approved = visits.filter((v) => v.approvedAt);
    const avgHours = approved.length
      ? approved.reduce((s, v) => s + (new Date(v.approvedAt!).getTime() - new Date(v.history[0].at).getTime()) / 3600000, 0) / approved.length
      : 0;

    // Intern logbook
    const interns = st.users.filter((u) => u.role === 'intern' && (!isIntern || u.id === me.id));
    const log = interns
      .map((u) => {
        const mine = visits.filter((v) => v.doctorId === u.id);
        return {
          u,
          visits: mine.length,
          procedures: mine.reduce((s, v) => s + v.procedures.filter((p) => p.code !== 'REG' && p.code !== 'CONS').length, 0),
          approved: mine.filter((v) => v.status === 'approved').length,
          returned: mine.filter((v) => v.history.some((h) => h.action === 'returned')).length,
        };
      })
      .sort((a, b) => b.visits - a.visits);

    const closedAppts = appts.filter((a) => a.status !== 'scheduled' && a.status !== 'checked_in');
    return {
      start,
      visits,
      patients,
      billed: visits.reduce((s, v) => s + visitTotal(v), 0),
      collected: payments.reduce((s, p) => s + p.amount, 0),
      noShowRate: closedAppts.length ? Math.round((closedAppts.filter((a) => a.status === 'no_show').length / closedAppts.length) * 100) : 0,
      visitsPerDay: perDay((d) => visits.filter((v) => dayKey(v.date) === d).length),
      collectedPerDay: perDay((d) => payments.filter((p) => dayKey(p.at) === d).reduce((s, p) => s + p.amount, 0)),
      byDept: st.departments.map((d) => ({ label: d.name, value: visits.filter((v) => v.departmentId === d.id).length })).filter((x) => x.value).sort((a, b) => b.value - a.value),
      topProcs: [...procs.entries()].map(([label, x]) => ({ label, value: x.n, fee: x.fee })).sort((a, b) => b.value - a.value).slice(0, 8),
      modes: [...modes.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      sources: [...sources.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      pendingVerify: visits.filter((v) => v.status === 'pending_verification').length,
      pendingApprove: visits.filter((v) => v.status === 'pending_approval').length,
      returned: visits.filter((v) => v.status === 'returned').length,
      avgHours,
      log,
    };
  }, [st.visits, st.patients, st.payments, st.appointments, st.campaigns, st.users, st.departments, st.masters, range, dept, me, isIntern, visible, st.trash]);

  const rangeLabel = `${fmtDate(r.start)} – ${fmtDate(new Date().toISOString())}`;

  const log = (action: 'print' | 'download', title: string) => st.logAccess({ action, kind: 'Report', recordId: title, detail: rangeLabel });

  const print = () => {
    log('print', isIntern ? 'Intern logbook' : 'OPD report');
    return printHtml(
      printPage(
        'Report',
        `<h2>${isIntern ? 'Intern logbook – ' + esc(me.name) : 'OPD report'}</h2>
<p class="muted">${rangeLabel} · ${dept === 'all' ? 'All departments' : dept === 'mine' ? me.departments.map((d) => deptById(d).short).join(', ') : deptById(dept).name}</p>
<table><tr><th>Measure</th><th class="r">Value</th></tr>
<tr><td>New patients</td><td class="r">${r.patients.length}</td></tr>
<tr><td>Visits</td><td class="r">${r.visits.length}</td></tr>
<tr><td>Billed</td><td class="r">${fmtMoney(r.billed)}</td></tr>
<tr><td>Collected</td><td class="r">${fmtMoney(r.collected)}</td></tr>
<tr><td>No-show rate</td><td class="r">${r.noShowRate}%</td></tr></table>
<h2>Visits by department</h2><table><tr><th>Department</th><th class="r">Visits</th></tr>${r.byDept.map((d) => `<tr><td>${esc(d.label)}</td><td class="r">${d.value}</td></tr>`).join('')}</table>
<h2>Procedures</h2><table><tr><th>Procedure</th><th class="r">Count</th><th class="r">Fees</th></tr>${r.topProcs.map((d) => `<tr><td>${esc(d.label)}</td><td class="r">${d.value}</td><td class="r">${fmtMoney(d.fee)}</td></tr>`).join('')}</table>
<h2>Intern logbook</h2><table><tr><th>Intern</th><th class="r">Visits</th><th class="r">Procedures</th><th class="r">Approved</th><th class="r">Returned</th></tr>${r.log.map((l) => `<tr><td>${esc(l.u.name)}</td><td class="r">${l.visits}</td><td class="r">${l.procedures}</td><td class="r">${l.approved}</td><td class="r">${l.returned}</td></tr>`).join('')}</table>`,
      ),
    );
  };

  const downloadCsv = () => {
    const rows = [
      ['Visit', 'Date', 'Patient ID', 'Department', 'Type', 'Doctor', 'Status', 'Diagnosis', 'Fee'],
      ...r.visits.map((v) => [v.id, fmtDate(v.date), v.patientId, deptById(v.departmentId).short, v.visitType, userById(v.doctorId)?.name ?? '', v.status, v.diagnosis ?? '', String(visitTotal(v))]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `visits-${r.start}.csv`;
    a.click();
    log('download', 'Visits CSV');
  };

  return (
    <Screen>
      {isIntern && (
        <Card style={{ gap: 2 }}>
          <T variant="h3">My logbook</T>
          <T variant="muted">Only records you wrote, patients you registered and fees you collected.</T>
        </Card>
      )}
      <Row wrap gap={6}>
        <Chip label="Last 7 days" selected={range === 7} onPress={() => setRange(7)} />
        <Chip label="Last 30 days" selected={range === 30} onPress={() => setRange(30)} />
        <Chip label="This month" selected={range === 'month'} onPress={() => setRange('month')} />
        <View style={{ width: 10 }} />
        {!isIntern && me.role !== 'admin' && <Chip label="My departments" selected={dept === 'mine'} onPress={() => setDept('mine')} />}
        <Chip label="All departments" selected={dept === 'all'} onPress={() => setDept('all')} />
        {st.departments.map((d) => (
          <Chip key={d.id} label={d.short} selected={dept === d.id} onPress={() => setDept(d.id)} />
        ))}
      </Row>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">{rangeLabel}</T>
        <Row gap={8}>
          {Platform.OS === 'web' && <Button small variant="secondary" icon="download" title="Visits CSV" onPress={downloadCsv} />}
          <Button small variant="secondary" icon="print" title="Print / PDF" onPress={print} />
        </Row>
      </Row>

      <Row wrap gap={12}>
        <Stat label="New patients" value={r.patients.length} icon="person-add" />
        <Stat label="Visits" value={r.visits.length} icon="pulse" tone="#7C3AED" />
        <Stat label="Billed" value={fmtMoney(r.billed)} icon="receipt" tone="#0369A1" />
        <Stat label="Collected" value={fmtMoney(r.collected)} icon="cash" tone="#16A34A" />
        <Stat label="No-show rate" value={`${r.noShowRate}%`} icon="alert-circle" tone="#D97706" />
      </Row>

      <Row wrap gap={14} style={{ alignItems: 'stretch' }}>
        <ChartCard title="Visits per day" subtitle="Hover or tap a bar" table={{ cols: ['Day', 'Visits'], rows: r.visitsPerDay.map((d) => [d.full!, d.value]) }}>
          <BarChart data={r.visitsPerDay} />
        </ChartCard>
        <ChartCard title="Collections per day" table={{ cols: ['Day', 'Collected'], rows: r.collectedPerDay.map((d) => [d.full!, fmtMoney(d.value)]) }}>
          <BarChart data={r.collectedPerDay} format={fmtMoney} />
        </ChartCard>
      </Row>

      <Row wrap gap={14} style={{ alignItems: 'flex-start' }}>
        <ChartCard title="Visits by department" table={{ cols: ['Department', 'Visits'], rows: r.byDept.map((d) => [d.label, d.value]) }}>
          <BarList data={r.byDept} />
        </ChartCard>
        <ChartCard title="Procedures done" subtitle="Count · fees" table={{ cols: ['Procedure', 'Count', 'Fees'], rows: r.topProcs.map((d) => [d.label, d.value, fmtMoney(d.fee)]) }}>
          <BarList data={r.topProcs} sub={(d) => fmtMoney(r.topProcs.find((x) => x.label === d.label)!.fee)} />
        </ChartCard>
      </Row>

      <Row wrap gap={14} style={{ alignItems: 'flex-start' }}>
        <Card style={{ gap: 10, flexGrow: 1, flexBasis: 320 }}>
          <T variant="h3">Sign-off status</T>
          <Row wrap gap={18}>
            <Metric label="Awaiting PG" value={r.pendingVerify} />
            <Metric label="Awaiting faculty" value={r.pendingApprove} />
            <Metric label="Returned" value={r.returned} />
            <Metric label="Avg. record → approval" value={r.avgHours ? `${r.avgHours.toFixed(1)} h` : '—'} />
          </Row>
        </Card>
        <ChartCard title="Payment modes" table={{ cols: ['Mode', 'Collected'], rows: r.modes.map((d) => [d.label, fmtMoney(d.value)]) }}>
          <BarList data={r.modes} format={fmtMoney} />
        </ChartCard>
        {!isIntern && (
          <ChartCard title="Where new patients came from" table={{ cols: ['Source', 'Patients'], rows: r.sources.map((d) => [d.label, d.value]) }}>
            <BarList data={r.sources} />
          </ChartCard>
        )}
      </Row>

      <Card style={{ gap: 10 }}>
        <T variant="h3">{isIntern ? 'My clinical work' : 'Intern logbook'}</T>
        <T variant="small">Procedures exclude registration and consultation. Returned counts records sent back at least once.</T>
        <Table
          cols={['Intern', 'Visits', 'Procedures', 'Approved', 'Returned']}
          rows={r.log.map((l) => [`${l.u.name}${l.u.batch ? ' · ' + l.u.batch : ''}`, l.visits, l.procedures, l.approved, l.returned])}
        />
        {!isIntern && <T variant="small">{ROLE_LABEL.intern}s listed: {r.log.length}</T>}
      </Card>
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <View>
      <T style={{ fontSize: 22, fontWeight: '700' }}>{value}</T>
      <T variant="small">{label}</T>
    </View>
  );
}
