/**
 * Change log: what was added, edited, deleted or restored, by whom and why.
 * The store compares its data before and after every action with diffState(),
 * so no screen can change a record without leaving an entry.
 * Values are saved as readable text, so entries make sense even after the
 * records they describe have changed again.
 */
import { deptById, userById } from '@/data/master';
import type { ChangeEntry, CustomField, FieldChange, Masters, RecordKey } from '@/data/types';
import { fmtDate, fmtDateTime, fmtMoney } from './format';

export const CHANGE_LABEL: Record<ChangeEntry['action'], string> = {
  create: 'Added',
  update: 'Edited',
  delete: 'Deleted',
  restore: 'Restored',
  erase: 'Erased for good',
};

type Rec = Record<string, any>;
interface RecordDef {
  kind: string;
  label: (r: Rec) => string;
  /** The field that identifies a record (default "id"). */
  id?: string;
}

/** Every kind of record the app keeps. */
export const RECORDS: Record<RecordKey, RecordDef> = {
  patients: { kind: 'Patient', label: (r) => r.name },
  visits: { kind: 'Visit', label: (r) => `${r.visitType}, ${fmtDate(r.date)}` },
  appointments: { kind: 'Appointment', label: (r) => `${fmtDate(r.date)} ${r.time}, ${r.purpose}` },
  payments: { kind: 'Payment', label: (r) => `${r.receiptNo}, ${fmtMoney(r.amount)}` },
  plans: { kind: 'Treatment plan', label: (r) => r.title },
  attachments: { kind: 'Attachment', label: (r) => `${r.type}: ${r.name}` },
  consents: { kind: 'Consent', label: (r) => r.title },
  messages: { kind: 'Message', label: (r) => `${r.channel} to ${r.to}` },
  procedures: { kind: 'Procedure & fee', label: (r) => r.name, id: 'code' },
  rxTemplates: { kind: 'Prescription template', label: (r) => r.name },
  inventory: { kind: 'Inventory item', label: (r) => r.name },
  stockMoves: { kind: 'Stock movement', label: (r) => `${r.type === 'in' ? 'Received' : r.type === 'out' ? 'Issued' : 'Adjusted'} ${r.qty}` },
  campaigns: { kind: 'Campaign', label: (r) => r.name },
  users: { kind: 'Account', label: (r) => r.name },
  departments: { kind: 'Department', label: (r) => r.name },
  smsTemplates: { kind: 'Message template', label: (r) => r.name },
};
export const RECORD_KEYS = Object.keys(RECORDS) as RecordKey[];
export const recordId = (key: RecordKey, r: Rec): string => r[RECORDS[key].id ?? 'id'];

/* ---------- Readable fields and values ---------- */

const LABELS: Record<string, string> = {
  dob: 'Date of birth', bp: 'BP', spo2: 'SpO₂', source: 'Came from', perTooth: 'Charged per tooth', off: 'Hidden', date: 'Date', at: 'Date', name: 'Name',
  departmentId: 'Department', doctorId: 'Treated by', clinicianId: 'Seen by', assignedTo: 'Attached interns', visitId: 'Visit', fromVisitId: 'Follow-up of visit',
  referredTo: 'Referred to', createdBy: 'Created by', qty: 'Quantity', by: 'Recorded by', body: 'Wording', active: 'Can sign in', short: 'Short name', to: 'Sent to',
  recallMonths: 'Recall after (months)', campaignId: 'Campaign',
};
const humanize = (k: string) => LABELS[k] ?? (k.charAt(0).toUpperCase() + k.slice(1)).replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`);
const PEOPLE = ['doctorId', 'clinicianId', 'assignedTo', 'registeredBy', 'createdBy', 'receivedBy', 'addedBy', 'witnessId', 'verifiedBy', 'approvedBy', 'by'];
const DEPARTMENTS = ['departmentId', 'departments', 'referredTo', 'location'];
const MONEY = ['fee', 'amount', 'concession', 'unitCost', 'budget'];
/** Not worth a line of their own: kept elsewhere, or bulky. */
const SKIP = ['id', 'history', 'custom', 'vitals', 'mimeType', 'patientId', 'planItem', 'templateId', 'verifiedAt', 'approvedAt', 'consentAt'];
const MAX_TEXT = 300;

const cut = (s: string) => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1) + '…' : s);
const sentence = (s: string) => (/^[a-z_]+$/.test(s) ? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/_/g, ' ') : s);

function show(key: string, v: any): string | undefined {
  if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) return undefined;
  if (v === true) return 'Yes';
  if (key === 'signature') return 'Signature';
  if (key === 'uri') return 'File';
  if (typeof v === 'number') return MONEY.includes(key) ? fmtMoney(v) : String(v);
  if (Array.isArray(v)) return cut(v.map((x) => show(key, x)).filter(Boolean).join('; '));
  if (typeof v === 'object') {
    // A procedure, plan step or medicine.
    return [v.name, v.tooth && `tooth ${v.tooth}`, v.dose, v.frequency, v.duration, v.fee !== undefined && fmtMoney(v.fee), v.status && sentence(v.status)].filter(Boolean).join(', ');
  }
  if (PEOPLE.includes(key)) return userById(v)?.name ?? v;
  if (DEPARTMENTS.includes(key)) return deptById(v).name;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtDate(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDateTime(v);
  return cut(key === 'status' ? sentence(v) : String(v));
}

/** One flat list of [label, text], with vitals and added fields as fields of their own. */
function flatten(r: Rec | undefined, custom: CustomField[]) {
  const out = new Map<string, { label: string; text?: string; raw: unknown }>();
  if (!r) return out;
  const put = (key: string, label: string, v: unknown, as = key) => out.set(key, { label, text: show(as, v), raw: v });
  for (const [k, v] of Object.entries(r)) if (!SKIP.includes(k)) put(k, humanize(k), v);
  for (const [k, v] of Object.entries(r.vitals ?? {})) put(`vitals.${k}`, humanize(k), v, 'vital');
  for (const [k, v] of Object.entries(r.custom ?? {})) put(`custom.${k}`, custom.find((f) => f.id === k)?.label ?? 'Added field', v, 'custom');
  return out;
}

const isBlank = (v: unknown) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length);

/** Field-by-field differences between two versions of a record. */
export function diffRecord(a: Rec | undefined, b: Rec | undefined, custom: CustomField[]): FieldChange[] {
  const before = flatten(a, custom);
  const after = flatten(b, custom);
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((k) => {
    const x = before.get(k);
    const y = after.get(k);
    if ((isBlank(x?.raw) && isBlank(y?.raw)) || JSON.stringify(x?.raw) === JSON.stringify(y?.raw)) return [];
    const no = typeof x?.raw === 'boolean' || typeof y?.raw === 'boolean' ? 'No' : undefined;
    return [{ field: (x ?? y)!.label, from: x?.text ?? no, to: y?.text ?? no }];
  });
}

/* ---------- Whole-store comparison ---------- */

export type ChangeDraft = Omit<ChangeEntry, 'id' | 'at' | 'by' | 'byName'>;

/** Everything that differs between two states of the store. */
export function diffState(before: Rec, after: Rec): ChangeDraft[] {
  const out: ChangeDraft[] = [];
  const custom: CustomField[] = [...after.masters.fields, ...before.masters.fields];
  const patientName = (id?: string) => (id ? ([...after.patients, ...before.patients] as Rec[]).find((p) => p.id === id)?.name : undefined);
  for (const key of RECORD_KEYS) {
    const a: Rec[] = before[key];
    const b: Rec[] = after[key];
    if (a === b) continue;
    const def = RECORDS[key];
    const old = new Map(a.map((r) => [recordId(key, r), r]));
    const add = (action: ChangeEntry['action'], r: Rec, changes?: FieldChange[]) => {
      const patientId = key === 'patients' ? r.id : r.patientId;
      out.push({ action, key, kind: def.kind, recordId: recordId(key, r), label: def.label(r), patientId, patientName: patientName(patientId), changes });
    };
    for (const r of b) {
      const was = old.get(recordId(key, r));
      old.delete(recordId(key, r));
      if (!was) {
        // Sent messages are a log of their own; a bulk send would push everything else out of this one.
        if (key !== 'messages') add('create', r);
      } else if (was !== r) {
        // Interns and admins get every new department by themselves.
        const automatic = key === 'users' && was.role === r.role && (r.role === 'intern' || r.role === 'admin');
        const changes = diffRecord(automatic ? { ...was, departments: r.departments } : was, r, custom);
        if (changes.length) add('update', r, changes);
      }
    }
    old.forEach((r) => add('delete', r));
  }
  if (before.masters !== after.masters) out.push(...diffMasters(before.masters, after.masters));
  return out;
}

const optionText = (list: Masters['lists'][keyof Masters['lists']]) => list?.map((o) => o.label + (o.off ? ' (hidden)' : '')).join(', ') ?? 'Standard list';

function diffMasters(a: Masters, b: Masters): ChangeDraft[] {
  const changes: (FieldChange & { id: string })[] = [];
  const add = (id: string, field: string, from?: string, to?: string) => {
    if (from !== to) changes.push({ id, field, from: from && cut(from), to: to && cut(to) });
  };
  for (const k of Object.keys({ ...a.lists, ...b.lists }) as (keyof Masters['lists'])[]) add(`list.${k}`, `${humanize(k)} options`, optionText(a.lists[k]), optionText(b.lists[k]));
  const rule = (r?: { off?: boolean; required?: boolean }) => (r?.off ? 'Hidden' : r?.required ? 'Shown, required' : 'Shown');
  for (const k of Object.keys({ ...a.builtIn, ...b.builtIn })) {
    const [form, field] = k.split('.');
    add(k, `${humanize(form)} form: ${humanize(field)}`, rule(a.builtIn[k]), rule(b.builtIn[k]));
  }
  const field = (f?: CustomField) => f && [f.label, f.type, f.options?.join(' / '), f.required && 'required', f.off && 'hidden'].filter(Boolean).join(', ');
  for (const f of new Map([...a.fields, ...b.fields].map((x) => [x.id, x])).values())
    add(f.id, `${humanize(f.form)} form: added field`, field(a.fields.find((x) => x.id === f.id)), field(b.fields.find((x) => x.id === f.id)));
  const order = (m: Masters) => m.fields.map((f) => f.id).filter((id) => a.fields.some((x) => x.id === id) && b.fields.some((x) => x.id === id));
  if (order(a).join() !== order(b).join()) add('order', 'Order of added fields', a.fields.map((f) => f.label).join(', '), b.fields.map((f) => f.label).join(', '));
  add('medicines', 'Quick-add medicines', show('medicines', a.medicines), show('medicines', b.medicines));
  for (const f of new Map([...a.consentForms, ...b.consentForms].map((x) => [x.id, x])).values()) {
    const was = a.consentForms.find((x) => x.id === f.id);
    const is = b.consentForms.find((x) => x.id === f.id);
    const head = (x?: typeof f) => x && x.title + (x.off ? ' (hidden)' : '');
    add(f.id, 'Consent form', head(was), head(is));
    add(f.id, `Consent wording: ${f.title}`, was?.body, is?.body);
  }
  return changes.map(({ id, ...c }) => ({ action: 'update', key: 'masters', kind: 'Masters', recordId: id, label: c.field, changes: [c] }));
}
