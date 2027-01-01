/**
 * Admin report catalogue. Each report turns the store's data into tables that
 * the report screen previews, prints and exports to Excel.
 */
import { APPT_STATUS, fmtSlot } from '@/components/appointments';
import { KIND_LABEL, MSG_STATUS } from '@/components/messages';
import type { IconName } from '@/components/ui';
import { deptById, ROLE_LABEL } from '@/data/master';
import type { buildSeed } from '@/data/seed';
import type { ChangeEntry, CustomValues, Department, DepartmentId, FormId, Masters, Role, TrashEntry, User, Visit } from '@/data/types';
import { ACTION_LABEL } from './accessLog';
import { visitTotal } from './billing';
import { CHANGE_LABEL } from './changeLog';
import { CAMPAIGN_STATUS } from './campaigns';
import { addDays, dayKey } from './format';
import { isExpired, isExpiring, isLow, locationName } from './inventory';
import { allOptions, showCustom, sourceName } from './masters';
import { STATUS_LABEL } from './workflow';
import type { Cell, CellKind } from './xlsx';

export type ReportData = ReturnType<typeof buildSeed> & { masters: Masters; departments: Department[]; changeLog: ChangeEntry[]; trash: TrashEntry[] };

export interface ReportCol {
  label: string;
  kind?: CellKind;
  /** Left out of the preview and PDF to keep them readable; always in the Excel file. */
  excelOnly?: boolean;
}
export interface ReportTable {
  name: string;
  cols: ReportCol[];
  rows: Cell[][];
}
export interface ReportResult {
  stats: { label: string; value: number; money?: boolean }[];
  tables: ReportTable[];
}
export interface ReportFilter {
  from: string; // YYYY-MM-DD
  to: string;
  dept: DepartmentId | 'all';
  /** Search text, lower case; only for reports with a `search` prompt. */
  q?: string;
}
export interface ReportDef {
  id: string;
  title: string;
  text: string;
  icon: IconName;
  group: 'Main reports' | 'Money' | 'Clinical' | 'Operations' | 'Security';
  /** 'range' = filtered by date; 'now' = the position at this moment. */
  period: 'range' | 'now';
  /** Offers future dates too (bookings). */
  future?: boolean;
  byDept: boolean;
  /** Shows a search box with this prompt. */
  search?: string;
  note?: string;
  build: (d: ReportData, f: ReportFilter) => ReportResult;
}

/* ---------- Helpers ---------- */

const c = (label: string, kind?: CellKind, excelOnly?: boolean): ReportCol => ({ label, kind, excelOnly });
const sum = <X,>(xs: X[], fn: (x: X) => number) => xs.reduce((s, x) => s + fn(x), 0);
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : undefined);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(dayKey(b)) - Date.parse(dayKey(a))) / 86400000);
const short = (id: DepartmentId) => deptById(id).short;
const CLINICAL = (code: string) => code !== 'REG' && code !== 'CONS';
const clinicalCount = (v: Visit) => v.procedures.filter((p) => CLINICAL(p.code)).length;
const DOCTOR_ROLES: Role[] = ['hod', 'faculty', 'pg'];

function groupBy<X>(xs: X[], key: (x: X) => string) {
  const m = new Map<string, X[]>();
  xs.forEach((x) => {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  });
  return m;
}

function context(d: ReportData, f: ReportFilter) {
  // Deleted accounts keep their name on the records they worked on.
  const users = new Map([...d.trash.flatMap((t) => (t.records.users ?? []) as User[]), ...d.users].map((u) => [u.id, u]));
  const patients = new Map(d.patients.map((p) => [p.id, p]));
  const visitsOf = groupBy(d.visits, (v) => v.patientId);
  const paymentsOf = groupBy(d.payments, (p) => p.patientId);
  const inRange = (iso?: string) => !!iso && dayKey(iso) >= f.from && dayKey(iso) <= f.to;
  const inDept = (id: DepartmentId) => f.dept === 'all' || id === f.dept;
  return {
    inRange,
    inDept,
    visitsOf,
    user: (id?: string) => users.get(id ?? '')?.name,
    patient: (id?: string) => patients.get(id ?? ''),
    visits: d.visits.filter((v) => inRange(v.date) && inDept(v.departmentId)).sort((a, b) => a.date.localeCompare(b.date)),
    /** Same rule as ledgerFor(), for many patients at once. */
    account: (patientId: string) => {
      const pays = paymentsOf.get(patientId) ?? [];
      const billed = sum(visitsOf.get(patientId) ?? [], visitTotal);
      const paid = sum(pays, (p) => p.amount);
      const concession = sum(pays, (p) => p.concession);
      const lastPaid = pays.map((p) => p.at).sort().pop();
      return { billed, paid, concession, due: Math.max(0, billed - paid - concession), lastPaid };
    },
  };
}

/** Extra Excel columns for the fields an admin added to a form in Masters. */
function added(d: ReportData, form: FormId) {
  const fields = d.masters.fields.filter((x) => x.form === form);
  return {
    cols: fields.map((x) => c(x.label, x.type === 'date' ? 'date' : x.type === 'number' ? 'number' : 'text', true)),
    vals: (custom?: CustomValues): Cell[] =>
      fields.map((x) => {
        const v = custom?.[x.id];
        if (x.type === 'number' && typeof v === 'string') return Number(v);
        return x.type === 'date' && typeof v === 'string' ? v : showCustom(x, v);
      }),
  };
}

const hours = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 3600000;
const avg = (xs: number[]) => (xs.length ? Math.round((sum(xs, (x) => x) / xs.length) * 10) / 10 : undefined);

/* ---------- Reports ---------- */

const patientReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'patient');
  const list = d.patients.filter((p) => x.inRange(p.registeredAt) && x.inDept(p.departmentId)).sort((a, b) => a.registeredAt.localeCompare(b.registeredAt));
  const rows = list.map((p) => {
    const acc = x.account(p.id);
    const vs = x.visitsOf.get(p.id) ?? [];
    return [
      p.id, p.name, p.age, p.gender, p.mobile, p.email, p.address, short(p.departmentId), p.registeredAt, x.user(p.registeredBy),
      p.assignedTo.map((id) => x.user(id)).filter(Boolean).join(', '), sourceName(p.source, [...d.campaigns, ...d.trash.flatMap((t) => t.records.campaigns ?? [])], d.masters), vs.length, vs.map((v) => v.date).sort().pop(),
      acc.billed, acc.paid, acc.concession, acc.due, ...extra.vals(p.custom),
    ];
  });
  return {
    stats: [
      { label: 'New patients', value: list.length },
      { label: 'Billed to date', value: sum(rows, (r) => r[14] as number), money: true },
      { label: 'Due now', value: sum(rows, (r) => r[17] as number), money: true },
    ],
    tables: [
      {
        name: 'Patients',
        cols: [
          c('Patient ID'), c('Name'), c('Age', 'number'), c('Gender'), c('Mobile'), c('Email', 'text', true), c('Address', 'text', true), c('Department'),
          c('Registered', 'date'), c('Registered by', 'text', true), c('Interns', 'text'), c('Source', 'text', true), c('Visits', 'number'), c('Last visit', 'date'),
          c('Billed', 'money'), c('Paid', 'money', true), c('Concession', 'money', true), c('Due', 'money'), ...extra.cols,
        ],
        rows,
      },
    ],
  };
};

const internReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'account');
  const interns = d.users.filter((u) => u.role === 'intern');
  const ids = new Set(interns.map((u) => u.id));
  const byIntern = groupBy(x.visits, (v) => v.doctorId);
  const log = x.visits.filter((v) => ids.has(v.doctorId));
  const rows = interns
    .map((u) => {
      const vs = byIntern.get(u.id) ?? [];
      const appts = d.appointments.filter((a) => a.clinicianId === u.id && x.inRange(a.date) && x.inDept(a.departmentId));
      return [
        u.name, u.batch, u.mobile, u.active ? 'Active' : 'Deactivated',
        d.patients.filter((p) => p.registeredBy === u.id && x.inRange(p.registeredAt) && x.inDept(p.departmentId)).length,
        new Set(vs.map((v) => v.patientId)).size, vs.length, sum(vs, clinicalCount),
        vs.filter((v) => v.status === 'approved').length,
        vs.filter((v) => v.status === 'pending_verification' || v.status === 'pending_approval').length,
        vs.filter((v) => v.status === 'returned').length,
        vs.filter((v) => v.history.some((h) => h.action === 'returned')).length,
        appts.length, appts.filter((a) => a.status === 'no_show').length, sum(vs, visitTotal), ...extra.vals(u.custom),
      ] as Cell[];
    })
    .sort((a, b) => (b[6] as number) - (a[6] as number));
  return {
    stats: [
      { label: 'Interns', value: interns.length },
      { label: 'Visits recorded', value: log.length },
      { label: 'Procedures', value: sum(log, clinicalCount) },
    ],
    tables: [
      {
        name: 'Interns',
        cols: [
          c('Intern'), c('Batch'), c('Mobile', 'text', true), c('Account', 'text', true), c('Patients registered', 'number'), c('Patients treated', 'number'), c('Visits', 'number'),
          c('Procedures', 'number'), c('Approved', 'number'), c('Awaiting sign-off', 'number'), c('Returned now', 'number'), c('Ever returned', 'number', true),
          c('Appointments', 'number', true), c('No-shows', 'number', true), c('Value of work', 'money'), ...extra.cols,
        ],
        rows,
      },
      {
        name: 'Intern case log',
        cols: [c('Intern'), c('Date', 'datetime'), c('Visit'), c('Patient ID'), c('Patient'), c('Department'), c('Type', 'text', true), c('Diagnosis'), c('Procedures'), c('Status'), c('Verified by', 'text', true), c('Approved by', 'text', true)],
        rows: [...log]
          .sort((a, b) => (x.user(a.doctorId) ?? '').localeCompare(x.user(b.doctorId) ?? '') || a.date.localeCompare(b.date))
          .map((v) => [
            x.user(v.doctorId), v.date, v.id, v.patientId, x.patient(v.patientId)?.name, short(v.departmentId), v.visitType, v.diagnosis,
            v.procedures.filter((p) => CLINICAL(p.code)).map((p) => p.name + (p.tooth ? ` (${p.tooth})` : '')).join(', '),
            STATUS_LABEL[v.status], x.user(v.verifiedBy), x.user(v.approvedBy),
          ]),
      },
    ],
  };
};

const doctorReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'account');
  const doctors = d.users.filter((u) => DOCTOR_ROLES.includes(u.role) && (f.dept === 'all' || u.departments.includes(f.dept)));
  const ids = new Set(doctors.map((u) => u.id));
  // One line per review a doctor did in the period, with the wait since the record reached them.
  const reviews = d.visits
    .filter((v) => x.inDept(v.departmentId))
    .flatMap((v) =>
      v.history.flatMap((h, i) =>
        i > 0 && (h.action === 'verified' || h.action === 'approved' || h.action === 'returned') && ids.has(h.by) && x.inRange(h.at)
          ? [{ v, h, wait: hours(v.history[i - 1].at, h.at) }]
          : [],
      ),
    )
    .sort((a, b) => a.h.at.localeCompare(b.h.at));
  const waitingFor = (u: User) =>
    d.visits.filter((v) => v.status === (u.role === 'pg' ? 'pending_verification' : 'pending_approval') && u.departments.includes(v.departmentId) && x.inDept(v.departmentId)).length;
  const rows = doctors
    .map((u) => {
      const own = x.visits.filter((v) => v.doctorId === u.id);
      const mine = reviews.filter((r) => r.h.by === u.id);
      const n = (a: string) => mine.filter((r) => r.h.action === a).length;
      return [
        u.name, ROLE_LABEL[u.role], u.title, u.departments.map(short).join(', '), u.mobile, u.active ? 'Active' : 'Deactivated',
        own.length, sum(own, clinicalCount), n('verified'), n('approved'), n('returned'), avg(mine.map((r) => r.wait)), waitingFor(u), sum(own, visitTotal), ...extra.vals(u.custom),
      ] as Cell[];
    })
    .sort((a, b) => (b[8] as number) + (b[9] as number) - (a[8] as number) - (a[9] as number));
  return {
    stats: [
      { label: 'Doctors', value: doctors.length },
      { label: 'Verified', value: reviews.filter((r) => r.h.action === 'verified').length },
      { label: 'Approved', value: reviews.filter((r) => r.h.action === 'approved').length },
      { label: 'Returned', value: reviews.filter((r) => r.h.action === 'returned').length },
    ],
    tables: [
      {
        name: 'Doctors',
        cols: [
          c('Doctor'), c('Role'), c('Title', 'text', true), c('Departments'), c('Mobile', 'text', true), c('Account', 'text', true), c('Own visits', 'number'), c('Own procedures', 'number', true),
          c('Verified', 'number'), c('Approved', 'number'), c('Returned', 'number'), c('Avg. wait (hours)', 'number'), c('In queue now', 'number'), c('Value of own work', 'money', true), ...extra.cols,
        ],
        rows,
      },
      {
        name: 'Review log',
        cols: [c('Doctor'), c('Reviewed', 'datetime'), c('Action'), c('Visit'), c('Patient ID', 'text', true), c('Patient'), c('Department'), c('Recorded by'), c('Comment'), c('Wait (hours)', 'number', true)],
        rows: reviews.map(({ v, h, wait }) => [
          x.user(h.by), h.at, h.action[0].toUpperCase() + h.action.slice(1), v.id, v.patientId, x.patient(v.patientId)?.name, short(v.departmentId), x.user(v.doctorId), h.comment, Math.round(wait * 10) / 10,
        ]),
      },
    ],
  };
};

const appointmentReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'appointment');
  const list = d.appointments.filter((a) => x.inRange(a.date) && x.inDept(a.departmentId)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const n = (s: string) => list.filter((a) => a.status === s).length;
  return {
    stats: [
      { label: 'Appointments', value: list.length },
      { label: 'Completed', value: n('completed') },
      { label: 'No-shows', value: n('no_show') },
      { label: 'Cancelled', value: n('cancelled') },
    ],
    tables: [
      {
        name: 'Appointments',
        cols: [
          c('Appointment', 'text', true), c('Date', 'date'), c('Time'), c('Patient ID'), c('Patient'), c('Mobile'), c('Department'), c('With'), c('Purpose'), c('Status'),
          c('Visit', 'text', true), c('Notes', 'text', true), c('Booked by', 'text', true), c('Booked on', 'datetime', true), ...extra.cols,
        ],
        rows: list.map((a) => [
          a.id, a.date, fmtSlot(a.time), a.patientId, x.patient(a.patientId)?.name, x.patient(a.patientId)?.mobile, short(a.departmentId), x.user(a.clinicianId), a.purpose,
          APPT_STATUS[a.status].label, a.visitId, a.notes, x.user(a.createdBy), a.createdAt, ...extra.vals(a.custom),
        ]),
      },
    ],
  };
};

const paymentReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'payment');
  const list = d.payments.filter((p) => x.inRange(p.at)).sort((a, b) => a.at.localeCompare(b.at));
  return {
    stats: [
      { label: 'Receipts', value: list.length },
      { label: 'Collected', value: sum(list, (p) => p.amount), money: true },
      { label: 'Concessions', value: sum(list, (p) => p.concession), money: true },
    ],
    tables: [
      {
        name: 'Payments',
        cols: [c('Receipt'), c('Date', 'datetime'), c('Patient ID'), c('Patient'), c('Mode'), c('Reference', 'text', true), c('Amount', 'money'), c('Concession', 'money'), c('Concession reason', 'text', true), c('Received by'), ...extra.cols],
        rows: list.map((p) => [p.receiptNo, p.at, p.patientId, x.patient(p.patientId)?.name, p.mode, p.reference, p.amount, p.concession, p.concessionReason, x.user(p.receivedBy), ...extra.vals(p.custom)]),
      },
    ],
  };
};

const visitReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'visit');
  return {
    stats: [
      { label: 'Visits', value: x.visits.length },
      { label: 'Patients seen', value: new Set(x.visits.map((v) => v.patientId)).size },
      { label: 'Billed', value: sum(x.visits, visitTotal), money: true },
    ],
    tables: [
      {
        name: 'Visits',
        cols: [
          c('Visit'), c('Date', 'datetime'), c('Patient ID'), c('Patient'), c('Department'), c('Type'), c('Recorded by'), c('Complaint', 'text', true), c('Diagnosis'), c('Treatment', 'text', true),
          c('Procedures', 'text', true), c('Medicines', 'text', true), c('Referred to', 'text', true), c('Follow-up', 'date', true), c('Fee', 'money'), c('Status'),
          c('Verified by', 'text', true), c('Approved by', 'text', true), c('Approved on', 'datetime', true), ...extra.cols,
        ],
        rows: x.visits.map((v) => [
          v.id, v.date, v.patientId, x.patient(v.patientId)?.name, short(v.departmentId), v.visitType, x.user(v.doctorId), v.chiefComplaint, v.diagnosis, v.treatment,
          v.procedures.map((p) => p.name + (p.tooth ? ` (${p.tooth})` : '')).join(', '), v.medicines.map((m) => m.name).join(', '), v.referredTo.map(short).join(', '), v.followUpDate, visitTotal(v), STATUS_LABEL[v.status],
          x.user(v.verifiedBy), x.user(v.approvedBy), v.approvedAt, ...extra.vals(v.custom),
        ]),
      },
    ],
  };
};

const duesReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.patients
    .filter((p) => x.inDept(p.departmentId))
    .map((p) => ({ p, acc: x.account(p.id), last: (x.visitsOf.get(p.id) ?? []).map((v) => v.date).sort().pop() }))
    .filter((r) => r.acc.due > 0)
    .sort((a, b) => b.acc.due - a.acc.due);
  return {
    stats: [
      { label: 'Patients with dues', value: list.length },
      { label: 'Total outstanding', value: sum(list, (r) => r.acc.due), money: true },
    ],
    tables: [
      {
        name: 'Outstanding dues',
        cols: [c('Patient ID'), c('Patient'), c('Mobile'), c('Department'), c('Billed', 'money'), c('Paid', 'money'), c('Concession', 'money', true), c('Due', 'money'), c('Last visit', 'date'), c('Last payment', 'date'), c('Days since last visit', 'number', true)],
        rows: list.map(({ p, acc, last }) => [p.id, p.name, p.mobile, short(p.departmentId), acc.billed, acc.paid, acc.concession, acc.due, last, acc.lastPaid, last ? daysBetween(last, dayKey(new Date())) : undefined]),
      },
    ],
  };
};

const collectionReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.payments.filter((p) => x.inRange(p.at));
  const modes = [...new Set([...allOptions(d.masters, 'paymentMode').map((o) => o.value), ...list.map((p) => p.mode)])];
  const table = (name: string, first: ReportCol, groups: [Cell, typeof list][]): ReportTable => ({
    name,
    cols: [first, c('Receipts', 'number'), ...modes.map((m) => c(m, 'money')), c('Total', 'money'), c('Concessions', 'money')],
    rows: groups.map(([k, ps]) => [
      k, ps.length, ...modes.map((m) => sum(ps.filter((p) => p.mode === m), (p) => p.amount)), sum(ps, (p) => p.amount), sum(ps, (p) => p.concession),
    ]),
  });
  const modeTotal = (m: string) => sum(list.filter((p) => p.mode === m), (p) => p.amount);
  return {
    stats: [
      { label: 'Collected', value: sum(list, (p) => p.amount), money: true },
      { label: 'Cash to hand over', value: modeTotal('Cash'), money: true },
      { label: 'UPI', value: modeTotal('UPI'), money: true },
      { label: 'Card', value: modeTotal('Card'), money: true },
    ],
    tables: [
      table('By day', c('Date', 'date'), [...groupBy(list, (p) => dayKey(p.at))].sort((a, b) => a[0].localeCompare(b[0]))),
      table('By collector', c('Received by'), [...groupBy(list, (p) => p.receivedBy)].map(([id, ps]) => [x.user(id) ?? id, ps])),
    ],
  };
};

const departmentReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const rows = d.departments.map((dep) => {
    const vs = x.visits.filter((v) => v.departmentId === dep.id);
    const appts = d.appointments.filter((a) => a.departmentId === dep.id && x.inRange(a.date));
    const closed = appts.filter((a) => a.status === 'completed' || a.status === 'no_show' || a.status === 'cancelled');
    const noShow = appts.filter((a) => a.status === 'no_show').length;
    return [
      dep.name, new Set(vs.map((v) => v.patientId)).size, vs.length, sum(vs, clinicalCount), sum(vs, visitTotal), appts.length, noShow, pct(noShow, closed.length),
      vs.filter((v) => v.status === 'approved').length, vs.filter((v) => v.status === 'pending_verification').length, vs.filter((v) => v.status === 'pending_approval').length, vs.filter((v) => v.status === 'returned').length,
    ] as Cell[];
  });
  return {
    stats: [
      { label: 'Visits', value: x.visits.length },
      { label: 'Procedures', value: sum(x.visits, clinicalCount) },
      { label: 'Billed', value: sum(x.visits, visitTotal), money: true },
    ],
    tables: [
      {
        name: 'Departments',
        cols: [
          c('Department'), c('Patients', 'number'), c('Visits', 'number'), c('Procedures', 'number'), c('Billed', 'money'), c('Appointments', 'number'), c('No-shows', 'number', true), c('No-show %', 'number'),
          c('Approved', 'number', true), c('Awaiting PG', 'number'), c('Awaiting faculty', 'number'), c('Returned', 'number', true),
        ],
        rows,
      },
    ],
  };
};

const procedureReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  // By the procedure's own department, so an X-ray taken during an Endo visit counts for OMR.
  const deptOf = new Map(d.procedures.map((p) => [p.code, p.departmentId]));
  const lines = d.visits
    .filter((v) => x.inRange(v.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((v) => v.procedures.map((p) => ({ v, p, dept: deptOf.get(p.code) ?? v.departmentId })))
    .filter((l) => x.inDept(l.dept));
  return {
    stats: [
      { label: 'Procedures done', value: lines.length },
      { label: 'Fees billed', value: sum(lines, (l) => l.p.fee), money: true },
    ],
    tables: [
      {
        name: 'Procedures',
        cols: [c('Code'), c('Procedure'), c('Department'), c('Count', 'number'), c('Patients', 'number'), c('Fees billed', 'money')],
        rows: [...groupBy(lines, (l) => l.p.code)]
          .map(([code, ls]): Cell[] => [code, ls[0].p.name, short(ls[0].dept), ls.length, new Set(ls.map((l) => l.v.patientId)).size, sum(ls, (l) => l.p.fee)])
          .sort((a, b) => (b[3] as number) - (a[3] as number)),
      },
      {
        name: 'Procedure log',
        cols: [c('Date', 'datetime'), c('Procedure'), c('Tooth'), c('Patient ID'), c('Patient'), c('Done by'), c('Visit', 'text', true), c('Fee', 'money')],
        rows: lines.map(({ v, p }) => [v.date, p.name, p.tooth, v.patientId, x.patient(v.patientId)?.name, x.user(v.doctorId), v.id, p.fee]),
      },
    ],
  };
};

const signOffReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const now = new Date().toISOString();
  const waitingOn = (v: Visit) => {
    if (v.status === 'returned') return x.user(v.doctorId);
    const roles: Role[] = v.status === 'pending_verification' ? ['pg'] : ['faculty', 'hod'];
    return d.users.filter((u) => u.active && roles.includes(u.role) && u.departments.includes(v.departmentId)).map((u) => u.name).join(', ') || 'No reviewer assigned';
  };
  const list = d.visits
    .filter((v) => v.status !== 'approved' && x.inDept(v.departmentId))
    .map((v) => ({ v, since: v.history[v.history.length - 1]?.at ?? v.date }))
    .sort((a, b) => a.since.localeCompare(b.since));
  const n = (s: string) => list.filter((r) => r.v.status === s).length;
  return {
    stats: [
      { label: 'Awaiting PG', value: n('pending_verification') },
      { label: 'Awaiting faculty', value: n('pending_approval') },
      { label: 'Returned to author', value: n('returned') },
    ],
    tables: [
      {
        name: 'Pending sign-offs',
        cols: [c('Visit'), c('Visit date', 'date'), c('Patient ID', 'text', true), c('Patient'), c('Department'), c('Recorded by'), c('Status'), c('Waiting on'), c('Since', 'datetime', true), c('Days waiting', 'number'), c('Last comment', 'text', true)],
        rows: list.map(({ v, since }) => [
          v.id, v.date, v.patientId, x.patient(v.patientId)?.name, short(v.departmentId), x.user(v.doctorId), STATUS_LABEL[v.status], waitingOn(v), since, daysBetween(since, now),
          [...v.history].reverse().find((h) => h.comment)?.comment,
        ]),
      },
    ],
  };
};

const followUpReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const today = dayKey(new Date());
  // Same rule as the Schedule screen: the follow-up on each patient's latest visit.
  const bookings = new Map(d.appointments.filter((a) => a.fromVisitId && a.status !== 'cancelled').map((a) => [a.fromVisitId, a]));
  const list = [...x.visitsOf.values()]
    .map((vs) => vs.reduce((a, b) => (b.date > a.date ? b : a)))
    .filter((v) => v.followUpDate && x.inDept(v.departmentId))
    .map((v) => {
      const a = bookings.get(v.id);
      return { v, a, state: a ? (a.status === 'no_show' ? 'Missed' : 'Booked') : v.followUpDate! < today ? 'Overdue' : 'To book' };
    })
    .sort((a, b) => a.v.followUpDate!.localeCompare(b.v.followUpDate!));
  const n = (s: string) => list.filter((r) => r.state === s).length;
  return {
    stats: [
      { label: 'Overdue', value: n('Overdue') },
      { label: 'To book', value: n('To book') },
      { label: 'Booked', value: n('Booked') },
      { label: 'Missed', value: n('Missed') },
    ],
    tables: [
      {
        name: 'Follow-ups',
        cols: [c('Due', 'date'), c('Status'), c('Days overdue', 'number'), c('Patient ID'), c('Patient'), c('Mobile'), c('Department'), c('Reason'), c('Treated by'), c('Appointment date', 'date', true), c('Last visit', 'date', true)],
        rows: list.map(({ v, a, state }) => [
          v.followUpDate, state, state === 'Overdue' ? daysBetween(v.followUpDate!, today) : undefined, v.patientId, x.patient(v.patientId)?.name, x.patient(v.patientId)?.mobile,
          short(v.departmentId), v.diagnosis || v.chiefComplaint, x.user(v.doctorId), a?.date, v.date,
        ]),
      },
    ],
  };
};

const planReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'plan');
  const label = { planned: 'Planned', in_progress: 'In progress', done: 'Done' };
  const items = d.plans.flatMap((pl) => pl.items.filter((it) => x.inDept(it.departmentId)).map((it) => ({ pl, it })));
  const open = items.filter((r) => r.it.status !== 'done');
  return {
    stats: [
      { label: 'Plans', value: new Set(items.map((r) => r.pl.id)).size },
      { label: 'Steps still to do', value: open.length },
      { label: 'Value still to do', value: sum(open, (r) => r.it.fee), money: true },
    ],
    tables: [
      {
        name: 'Treatment plans',
        cols: [c('Plan', 'text', true), c('Started', 'date'), c('Patient ID'), c('Patient'), c('Mobile', 'text', true), c('Department'), c('Procedure'), c('Tooth'), c('Status'), c('Fee', 'money'), c('Planned by'), ...extra.cols],
        rows: items.map(({ pl, it }) => [pl.id, pl.createdAt, pl.patientId, x.patient(pl.patientId)?.name, x.patient(pl.patientId)?.mobile, short(it.departmentId), it.name, it.tooth, label[it.status], it.fee, x.user(pl.createdBy), ...extra.vals(pl.custom)]),
      },
    ],
  };
};

const referralReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.visits
    .filter((v) => x.inRange(v.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((v) =>
      v.referredTo.filter(x.inDept).map((to) => {
        const seen = (x.visitsOf.get(v.patientId) ?? []).filter((o) => o.departmentId === to && o.date > v.date).map((o) => o.date).sort()[0];
        return { v, to, seen };
      }),
    );
  return {
    stats: [
      { label: 'Referrals', value: list.length },
      { label: 'Seen', value: list.filter((r) => r.seen).length },
      { label: 'Not seen yet', value: list.filter((r) => !r.seen).length },
    ],
    tables: [
      {
        name: 'Referrals',
        cols: [c('Referred', 'date'), c('Patient ID'), c('Patient'), c('Mobile'), c('From'), c('To'), c('Referred by'), c('Reason', 'text', true), c('Seen on', 'date'), c('Days to be seen', 'number')],
        rows: list.map(({ v, to, seen }) => [v.date, v.patientId, x.patient(v.patientId)?.name, x.patient(v.patientId)?.mobile, short(v.departmentId), short(to), x.user(v.doctorId), v.diagnosis || v.chiefComplaint, seen, seen ? daysBetween(v.date, seen) : undefined]),
      },
    ],
  };
};

const consentReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'consent');
  const list = d.consents.filter((k) => x.inRange(k.signedAt)).sort((a, b) => a.signedAt.localeCompare(b.signedAt));
  const signed = new Set(d.consents.map((k) => k.patientId));
  const missing = [...groupBy(x.visits.filter((v) => clinicalCount(v) > 0 && !signed.has(v.patientId)), (v) => v.patientId)];
  return {
    stats: [
      { label: 'Consents signed', value: list.length },
      { label: 'Treated without a form', value: missing.length },
    ],
    tables: [
      {
        name: 'Consents',
        cols: [c('Signed', 'datetime'), c('Patient ID'), c('Patient'), c('Form'), c('Procedure'), c('Signed by'), c('Relation'), c('Language', 'text', true), c('Witness'), ...extra.cols],
        rows: list.map((k) => [k.signedAt, k.patientId, x.patient(k.patientId)?.name, k.title, k.procedure, k.signerName, k.relation, k.language, x.user(k.witnessId), ...extra.vals(k.custom)]),
      },
      {
        name: 'Treated without consent form',
        cols: [c('Patient ID'), c('Patient'), c('Mobile'), c('Visits with procedures', 'number'), c('Last treated', 'date'), c('Treated by')],
        rows: missing.map(([id, vs]) => [id, x.patient(id)?.name, x.patient(id)?.mobile, vs.length, vs[vs.length - 1].date, [...new Set(vs.map((v) => x.user(v.doctorId)))].join(', ')]),
      },
    ],
  };
};

const stockReport: ReportDef['build'] = (d) => {
  const extra = added(d, 'item');
  const state = (i: ReportData['inventory'][number]) =>
    [i.stock === 0 ? 'Out of stock' : isLow(i) ? 'Low stock' : '', isExpired(i) ? 'Expired' : isExpiring(i) ? 'Expiring soon' : ''].filter(Boolean).join(', ') || 'OK';
  return {
    stats: [
      { label: 'Items', value: d.inventory.length },
      { label: 'Stock value', value: sum(d.inventory, (i) => i.stock * i.unitCost), money: true },
      { label: 'Low or out', value: d.inventory.filter((i) => i.stock === 0 || isLow(i)).length },
      { label: 'Expired or expiring', value: d.inventory.filter((i) => isExpired(i) || isExpiring(i)).length },
    ],
    tables: [
      {
        name: 'Stock',
        cols: [c('Item'), c('Category'), c('Location'), c('Stock', 'number'), c('Unit'), c('Reorder level', 'number'), c('Unit cost', 'money', true), c('Value', 'money'), c('Batch', 'text', true), c('Expiry', 'date'), c('Supplier', 'text', true), c('Status'), ...extra.cols],
        rows: [...d.inventory]
          .sort((a, b) => Number(state(a) === 'OK') - Number(state(b) === 'OK') || a.name.localeCompare(b.name))
          .map((i) => [i.name, i.category, locationName(i.location), i.stock, i.unit, i.reorderLevel, i.unitCost, i.stock * i.unitCost, i.batch, i.expiry, i.supplier, state(i), ...extra.vals(i.custom)]),
      },
    ],
  };
};

const stockMoveReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'stockMove');
  const items = new Map(d.inventory.map((i) => [i.id, i]));
  const list = d.stockMoves.filter((m) => x.inRange(m.at)).sort((a, b) => a.at.localeCompare(b.at));
  const value = (m: (typeof list)[number]) => m.qty * (items.get(m.itemId)?.unitCost ?? 0);
  const issued = list.filter((m) => m.type === 'out');
  return {
    stats: [
      { label: 'Received (value)', value: sum(list.filter((m) => m.type === 'in'), value), money: true },
      { label: 'Issued (value)', value: sum(issued, value), money: true },
      { label: 'Adjustments', value: list.filter((m) => m.type === 'adjust').length },
    ],
    tables: [
      {
        name: 'Stock movements',
        cols: [c('Date', 'datetime'), c('Item'), c('Type'), c('Quantity', 'number'), c('Unit'), c('Issued to'), c('Value', 'money'), c('Note', 'text', true), c('By'), ...extra.cols],
        rows: list.map((m) => [
          m.at, items.get(m.itemId)?.name, { in: 'Received', out: 'Issued', adjust: 'Adjusted' }[m.type], m.qty, items.get(m.itemId)?.unit, m.departmentId && short(m.departmentId), value(m), m.note, x.user(m.by), ...extra.vals(m.custom),
        ]),
      },
      {
        name: 'Issued by department',
        cols: [c('Department'), c('Issues', 'number'), c('Value', 'money')],
        rows: [...groupBy(issued, (m) => m.departmentId ?? '')]
          .map(([id, ms]): Cell[] => [id ? deptById(id as DepartmentId).name : 'Not specified', ms.length, sum(ms, value)])
          .sort((a, b) => (b[2] as number) - (a[2] as number)),
      },
    ],
  };
};

const campaignReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const extra = added(d, 'campaign');
  const list = d.campaigns.filter((k) => k.startDate <= f.to && k.endDate >= f.from).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const rows = list.map((k): Cell[] => {
    const came = d.patients.filter((p) => p.source === k.id);
    return [
      k.name, k.type, CAMPAIGN_STATUS[k.status].label, k.startDate, k.endDate, k.location, k.departmentId && short(k.departmentId), k.budget, k.target, k.screened, pct(k.screened, k.target),
      d.messages.filter((m) => m.campaignId === k.id).length, came.length, sum(came, (p) => x.account(p.id).billed), ...extra.vals(k.custom),
    ];
  });
  return {
    stats: [
      { label: 'Campaigns', value: list.length },
      { label: 'People screened', value: sum(list, (k) => k.screened) },
      { label: 'Patients registered', value: sum(rows, (r) => r[12] as number) },
      { label: 'Budget', value: sum(list, (k) => k.budget), money: true },
    ],
    tables: [
      {
        name: 'Campaigns',
        cols: [
          c('Campaign'), c('Type'), c('Status'), c('Start', 'date'), c('End', 'date', true), c('Location', 'text', true), c('Department', 'text', true), c('Budget', 'money'), c('Target', 'number'), c('Screened', 'number'),
          c('% of target', 'number'), c('Messages sent', 'number', true), c('Patients registered', 'number'), c('Billed to them', 'money'), ...extra.cols,
        ],
        rows,
      },
    ],
  };
};

const messageReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.messages.filter((m) => x.inRange(m.createdAt)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const n = (s: string) => list.filter((m) => m.status === s).length;
  return {
    stats: [
      { label: 'Messages', value: list.length },
      { label: 'Delivered', value: n('delivered') },
      { label: 'Failed', value: n('failed') },
    ],
    tables: [
      {
        name: 'Messages',
        cols: [c('Sent', 'datetime'), c('Patient'), c('Mobile'), c('Channel'), c('Type'), c('Status'), c('Message', 'text', true), c('Sent by')],
        rows: list.map((m) => [m.createdAt, x.patient(m.patientId)?.name, m.to, m.channel, KIND_LABEL[m.kind], MSG_STATUS[m.status].label, m.body, x.user(m.by)]),
      },
    ],
  };
};

const accessReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.accessLog.filter(
    (e) => x.inRange(e.at) && (!f.q || [e.byName, e.patientName, e.patientId, e.kind, e.recordId, e.detail, ACTION_LABEL[e.action]].some((t) => t?.toLowerCase().includes(f.q!))),
  );
  const role = new Map(d.users.map((u) => [u.id, ROLE_LABEL[u.role]]));
  const n = (es: typeof list, a: string) => es.filter((e) => e.action === a).length;
  return {
    stats: [
      { label: 'Views', value: n(list, 'view') },
      { label: 'Prints', value: n(list, 'print') },
      { label: 'Downloads', value: n(list, 'download') },
      { label: 'Blocked attempts', value: n(list, 'blocked') },
    ],
    tables: [
      {
        name: 'Access log',
        cols: [c('When', 'datetime'), c('User'), c('Role'), c('Action'), c('Record'), c('Record ID'), c('Patient ID'), c('Patient'), c('Details')],
        rows: list.map((e) => [e.at, e.byName, role.get(e.by), ACTION_LABEL[e.action], e.kind, e.recordId, e.patientId, e.patientName, e.detail]),
      },
      {
        name: 'By user',
        cols: [c('User'), c('Role'), c('Patients opened', 'number'), c('Views', 'number'), c('Prints', 'number'), c('Downloads', 'number'), c('Blocked', 'number'), c('Last activity', 'datetime')],
        rows: [...groupBy(list, (e) => e.by)]
          .map(([id, es]): Cell[] => [
            es[0].byName, role.get(id), new Set(es.filter((e) => e.action !== 'blocked' && e.patientId).map((e) => e.patientId)).size,
            n(es, 'view'), n(es, 'print'), n(es, 'download'), n(es, 'blocked'), es[0].at,
          ])
          .sort((a, b) => (b[2] as number) - (a[2] as number)),
      },
    ],
  };
};

const changeReport: ReportDef['build'] = (d, f) => {
  const x = context(d, f);
  const list = d.changeLog.filter(
    (e) => x.inRange(e.at) && (!f.q || [e.byName, e.patientName, e.patientId, e.kind, e.recordId, e.label, e.comment, CHANGE_LABEL[e.action]].some((t) => t?.toLowerCase().includes(f.q!))),
  );
  const n = (es: ChangeEntry[], a: ChangeEntry['action']) => es.filter((e) => e.action === a).length;
  return {
    stats: [
      { label: 'Added', value: n(list, 'create') },
      { label: 'Edited', value: n(list, 'update') },
      { label: 'Deleted', value: n(list, 'delete') },
      { label: 'Restored', value: n(list, 'restore') },
    ],
    tables: [
      {
        name: 'Changes',
        cols: [c('When', 'datetime'), c('User'), c('Action'), c('Record'), c('Record ID'), c('Comment'), c('What changed'), c('Patient'), c('Patient ID', 'text', true), c('Details')],
        rows: list.map((e) => [
          e.at, e.byName, CHANGE_LABEL[e.action], e.kind, e.recordId, e.comment,
          e.changes?.map((g) => `${g.field}: ${g.from ?? 'empty'} → ${g.to ?? 'empty'}`).join('\n'), e.patientName, e.patientId, e.label,
        ]),
      },
      {
        name: 'Field by field',
        cols: [c('When', 'datetime'), c('User'), c('Record'), c('Record ID'), c('Field'), c('Before'), c('After'), c('Comment')],
        rows: list.flatMap((e) => (e.changes ?? []).map((g): Cell[] => [e.at, e.byName, e.kind, e.recordId, g.field, g.from, g.to, e.comment])),
      },
      {
        name: 'By user',
        cols: [c('User'), c('Added', 'number'), c('Edited', 'number'), c('Deleted', 'number'), c('Restored', 'number'), c('Last change', 'datetime')],
        rows: [...groupBy(list, (e) => e.by)].map(([, es]): Cell[] => [es[0].byName, n(es, 'create'), n(es, 'update'), n(es, 'delete'), n(es, 'restore'), es[0].at]),
      },
    ],
  };
};

const PATIENT_LEVEL = 'Payments are recorded per patient, not per department, so this report covers all departments.';

export const ADMIN_REPORTS: ReportDef[] = [
  { id: 'patients', title: 'Patient report', text: 'New registrations with contact, source, visits and account', icon: 'people', group: 'Main reports', period: 'range', byDept: true, build: patientReport,
    note: 'Dates filter by registration. Visits and account figures are to date. Medical conditions and allergies are left out on purpose.' },
  { id: 'interns', title: 'Intern report', text: 'Work done and sign-off results per intern, plus a case log', icon: 'school', group: 'Main reports', period: 'range', byDept: true, build: internReport,
    note: 'Procedures exclude registration and consultation.' },
  { id: 'doctors', title: 'Doctor report', text: 'Reviews and own visits per PG, faculty and HOD', icon: 'medkit', group: 'Main reports', period: 'range', byDept: true, build: doctorReport,
    note: 'Average wait runs from the previous step on the record to the doctor’s review. “In queue now” is today’s position, and colleagues in the same department share a queue.' },
  { id: 'appointments', title: 'Appointment report', text: 'Bookings, attendance, no-shows and cancellations', icon: 'calendar', group: 'Main reports', period: 'range', future: true, byDept: true, build: appointmentReport },
  { id: 'payments', title: 'Payment report', text: 'Every receipt with mode, concession and collector', icon: 'cash', group: 'Main reports', period: 'range', byDept: false, build: paymentReport, note: PATIENT_LEVEL },
  { id: 'visits', title: 'Visit report', text: 'Every visit with diagnosis, treatment, fee and status', icon: 'pulse', group: 'Main reports', period: 'range', byDept: true, build: visitReport },

  { id: 'collections', title: 'Daily collection', text: 'Cash, UPI and card totals by day and by collector', icon: 'calculator', group: 'Money', period: 'range', byDept: false, build: collectionReport, note: PATIENT_LEVEL },
  { id: 'dues', title: 'Outstanding dues', text: 'Who owes what, with phone numbers', icon: 'alert-circle', group: 'Money', period: 'now', byDept: true, build: duesReport,
    note: 'Department is the patient’s current department; the due covers their whole account.' },

  { id: 'departments', title: 'Department performance', text: 'Visits, billing, no-shows and backlog side by side', icon: 'business', group: 'Clinical', period: 'range', byDept: false, build: departmentReport },
  { id: 'procedures', title: 'Procedure report', text: 'Count and fees per procedure, plus a full log', icon: 'construct', group: 'Clinical', period: 'range', byDept: true, build: procedureReport,
    note: 'Department is the one that owns the procedure, which can differ from where the visit took place.' },
  { id: 'sign-offs', title: 'Pending sign-offs', text: 'Records stuck in review, who they wait on and how long', icon: 'hourglass', group: 'Clinical', period: 'now', byDept: true, build: signOffReport },
  { id: 'follow-ups', title: 'Follow-up report', text: 'Overdue, unbooked and missed follow-ups', icon: 'repeat', group: 'Clinical', period: 'now', byDept: true, build: followUpReport },
  { id: 'referrals', title: 'Referral report', text: 'Referrals between departments and who was never seen', icon: 'git-branch', group: 'Clinical', period: 'range', byDept: true, build: referralReport,
    note: 'Department filters by where the patient was sent.' },
  { id: 'plans', title: 'Treatment plans', text: 'Planned work not finished yet, and its value', icon: 'list', group: 'Clinical', period: 'now', byDept: true, build: planReport },
  { id: 'consents', title: 'Consent register', text: 'Signed forms, and patients treated without one', icon: 'create', group: 'Clinical', period: 'range', byDept: false, build: consentReport },

  { id: 'stock', title: 'Stock status', text: 'Stock value, low stock and expiry', icon: 'cube', group: 'Operations', period: 'now', byDept: false, build: stockReport },
  { id: 'stock-moves', title: 'Stock movement', text: 'Received, issued and adjusted, with use per department', icon: 'swap-vertical', group: 'Operations', period: 'range', byDept: false, build: stockMoveReport,
    note: 'Values use each item’s current unit cost.' },
  { id: 'campaigns', title: 'Campaign report', text: 'Budget, reach and patients gained per campaign', icon: 'megaphone', group: 'Operations', period: 'range', future: true, byDept: false, build: campaignReport,
    note: 'Includes campaigns running at any point in the period. Patients and billing are to date.' },
  { id: 'messages', title: 'Message report', text: 'SMS and WhatsApp delivery', icon: 'chatbubbles', group: 'Operations', period: 'range', byDept: false, build: messageReport },

  { id: 'change-log', title: 'Change log', text: 'Who added, edited or deleted what, and why', icon: 'git-compare', group: 'Security', period: 'range', byDept: false, build: changeReport,
    search: 'Search user, patient, record or comment',
    note: 'Newest first. Edits and deletions carry the comment given at the time. Routine steps, such as check-in or approval, are logged without one. The latest 3,000 entries are kept.' },
  { id: 'access-log', title: 'Access log', text: 'Who opened, printed or downloaded which record', icon: 'eye', group: 'Security', period: 'range', byDept: false, build: accessReport,
    search: 'Search user, patient name or ID, or record',
    note: 'Newest first. Repeat views within a minute count once, and the latest 5,000 entries are kept. “Blocked” means an intern tried to open a patient who is not theirs. “Printed” means the print window was opened.' },
];

/* ---------- Date presets ---------- */

export type Preset = 'today' | '7' | '30' | 'month' | 'last-month' | 'fy' | 'next-30' | 'all' | 'custom';
export const PRESETS: { value: Preset; label: string; future?: boolean }[] = [
  { value: 'today', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: 'next-30', label: 'Next 30 days', future: true },
  { value: 'month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'fy', label: 'Financial year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom dates' },
];
export const ALL_TIME = { from: '0000-01-01', to: '9999-12-31' };

export function presetRange(p: Exclude<Preset, 'custom'>, now = new Date()): { from: string; to: string } {
  const today = dayKey(now);
  const [y, m] = [now.getFullYear(), now.getMonth()];
  switch (p) {
    case 'today':
      return { from: today, to: today };
    case '7':
    case '30':
      return { from: dayKey(addDays(now, 1 - Number(p))), to: today };
    case 'next-30':
      return { from: today, to: dayKey(addDays(now, 29)) };
    case 'month':
      return { from: dayKey(new Date(y, m, 1)), to: dayKey(new Date(y, m + 1, 0)) };
    case 'last-month':
      return { from: dayKey(new Date(y, m - 1, 1)), to: dayKey(new Date(y, m, 0)) };
    case 'fy': {
      const start = m >= 3 ? y : y - 1; // April to March
      return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
    }
    case 'all':
      return ALL_TIME;
  }
}
