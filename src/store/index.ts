/**
 * App state for the MVP. Everything lives on the device (AsyncStorage on
 * phones, localStorage on web). Screens only talk to this store, so swapping
 * it for a real API later does not touch the UI.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { defaultMasters, DEPARTMENTS, setDepartmentRegistry, setUserRegistry } from '@/data/master';
import { buildSeed } from '@/data/seed';
import type {
  AccessEntry,
  Appointment,
  AppointmentStatus,
  Attachment,
  Campaign,
  ChangeEntry,
  Consent,
  Department,
  InventoryItem,
  Masters,
  Message,
  Patient,
  Payment,
  PlanItemStatus,
  Procedure,
  RecordKey,
  RxTemplate,
  SmsTemplate,
  StockMove,
  TrashEntry,
  TreatmentPlan,
  User,
  Visit,
} from '@/data/types';
import type { AccessInput } from '@/lib/accessLog';
import { diffState, RECORD_KEYS, recordId, RECORDS } from '@/lib/changeLog';
import { makePatientId } from '@/lib/format';
import { initialStatus } from '@/lib/workflow';

export type NewPatient = Omit<Patient, 'id' | 'registeredAt' | 'registeredBy' | 'assignedTo'>;
export type VisitDraft = Omit<Visit, 'id' | 'status' | 'history' | 'verifiedBy' | 'verifiedAt' | 'approvedBy' | 'approvedAt' | 'doctorId'>;
export type NewAppointment = Omit<Appointment, 'id' | 'status' | 'createdBy' | 'createdAt'>;
export type NewPayment = Omit<Payment, 'id' | 'receiptNo' | 'at' | 'receivedBy'>;

type Seed = ReturnType<typeof buildSeed>;

interface State extends Seed {
  masters: Masters;
  departments: Department[];
  /** Newest first. Written automatically, see lib/changeLog.ts. */
  changeLog: ChangeEntry[];
  /** Deleted records, newest first. */
  trash: TrashEntry[];
  userId?: string;
  toast?: { text: string; key: number };

  login: (userId: string) => void;
  logout: () => void;

  addPatient: (p: NewPatient) => Patient;
  attachIntern: (patientId: string, internId: string) => void;
  detachIntern: (patientId: string, internId: string) => void;

  addVisit: (v: VisitDraft, opts?: { appointmentId?: string }) => Visit;
  updateVisit: (id: string, v: VisitDraft) => void;
  verify: (id: string) => void;
  approve: (id: string) => void;
  returnVisit: (id: string, comment: string) => void;

  addAppointment: (a: NewAppointment) => Appointment;
  setAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => void;

  addPayment: (p: NewPayment) => Payment;
  saveProcedure: (p: Procedure) => void;

  addAttachment: (a: Omit<Attachment, 'id' | 'addedBy' | 'addedAt'>) => Attachment;

  addConsent: (c: Omit<Consent, 'id' | 'witnessId' | 'signedAt'>) => Consent;

  savePlan: (p: Omit<TreatmentPlan, 'id' | 'createdBy' | 'createdAt'> & { id?: string }) => TreatmentPlan;
  setPlanItemStatus: (planId: string, index: number, status: PlanItemStatus) => void;

  saveRxTemplate: (t: Omit<RxTemplate, 'id'> & { id?: string }) => void;

  addUser: (u: Omit<User, 'id' | 'createdAt' | 'active'>) => User;
  updateUser: (id: string, patch: Partial<User>) => void;
  bulkAddInterns: (rows: { name: string; mobile?: string }[], batch: string) => number;

  saveItem: (item: Omit<InventoryItem, 'id'> & { id?: string }) => InventoryItem;
  moveStock: (m: Omit<StockMove, 'id' | 'by' | 'at'>) => void;

  saveCampaign: (c: Omit<Campaign, 'id' | 'createdBy'> & { id?: string }) => Campaign;

  /** Queue messages; the prototype simulates the gateway (sent → delivered / failed). */
  sendMessages: (drafts: Omit<Message, 'id' | 'status' | 'createdAt' | 'by'>[]) => number;
  retryMessage: (id: string) => void;
  saveSmsTemplate: (t: SmsTemplate) => void;

  /** Admin only: change lists, field rules or added fields. */
  updateMasters: (fn: (m: Masters) => Masters) => void;
  /** Admin only: add a department (no id) or change one. */
  saveDepartment: (d: Omit<Department, 'id'> & { id?: string }) => void;

  /** Admin only: correct any field of a record. */
  updateRecord: <K extends RecordKey>(key: K, id: string, patch: Partial<State[K][number]>, comment: string) => void;
  /** Move a record, and everything that belongs to it, to Deleted records. Returns a message if it can't be deleted. */
  deleteRecord: (key: RecordKey, id: string, comment: string) => string | undefined;
  /** Admin only: put a deletion back. Returns a message if it can't be restored. */
  restoreTrash: (id: string, comment: string) => string | undefined;
  /** Admin only: remove a deletion for good. */
  eraseTrash: (id: string, comment: string) => void;

  /** Record that the signed-in user opened, printed or downloaded something. */
  logAccess: (e: AccessInput) => void;

  /** Admin only: replace all records with fresh demo data. */
  resetDemo: (comment: string) => void;
  showToast: (text: string) => void;
}

const now = () => new Date().toISOString();

/** Keeps the log within browser storage limits; the oldest entries drop off first. */
const MAX_LOG = 5000;
const MAX_CHANGES = 3000;

/** The comment given for the change being made right now. */
let reason: string | undefined;
/** Run store actions with the user's comment attached to every change they log. */
export function withReason<X>(comment: string, fn: () => X): X {
  reason = comment;
  try {
    return fn();
  } finally {
    reason = undefined;
  }
}

/** Stock effect of a movement. */
const stockDelta = (m: Pick<StockMove, 'type' | 'qty'>) => (m.type === 'out' ? -m.qty : m.qty);

/** What is deleted together with a record. */
const BELONGS: Partial<Record<RecordKey, { field: string; keys: RecordKey[] }>> = {
  patients: { field: 'patientId', keys: ['visits', 'appointments', 'payments', 'plans', 'attachments', 'consents', 'messages'] },
  inventory: { field: 'itemId', keys: ['stockMoves'] },
};
type Collections = Record<RecordKey, any[]>;

/** A record with everything that belongs to it. */
export function withDependents(s: State, key: RecordKey, id: string): Partial<Collections> {
  const all = s as unknown as Collections;
  const own = all[key].filter((r) => recordId(key, r) === id);
  const dep = BELONGS[key];
  const rest = dep ? dep.keys.map((k) => [k, all[k].filter((r) => r[dep.field] === id)] as const).filter(([, list]) => list.length) : [];
  return { [key]: own, ...Object.fromEntries(rest) };
}

/** Deleted records of one kind, for names that old records still refer to. */
export const trashed = (trash: TrashEntry[], key: RecordKey): any[] => trash.flatMap((t) => t.records[key] ?? []);

/** Why a department can't be deleted, if it is in use. */
const departmentInUse = (s: State, id: string) =>
  [s.patients, s.visits, s.appointments, s.procedures, s.rxTemplates, s.campaigns, s.stockMoves].some((list) => (list as { departmentId?: string }[]).some((r) => r.departmentId === id)) ||
  s.visits.some((v) => v.referredTo.includes(id)) ||
  s.plans.some((p) => p.items.some((i) => i.departmentId === id)) ||
  s.inventory.some((i) => i.location === id);

/** Interns and admins work across every department. */
const withAllDepartments = (users: User[], departments: Department[]) =>
  users.map((u) => (u.role === 'intern' || u.role === 'admin' ? { ...u, departments: departments.map((d) => d.id) } : u));

/** Next id like V00042 for a list whose ids share a one-letter prefix. */
const nextId = (prefix: string, ids: string[], width = 5) =>
  prefix + String(Math.max(0, ...ids.map((id) => Number(id.slice(prefix.length)) || 0)) + 1).padStart(width, '0');

export const useStore = create<State>()(
  persist(
    (rawSet, get) => {
      /** Like zustand's set(), and logs every record that changed. */
      const set = (next: Partial<State> | ((s: State) => Partial<State>), entry?: Partial<ChangeEntry>) => {
        const before = get();
        const patch = typeof next === 'function' ? next(before) : next;
        const u = before.users.find((x) => x.id === before.userId);
        const drafts = u ? diffState(before, { ...before, ...patch }) : [];
        if (!u || !drafts.length) return rawSet(patch);
        const at = now();
        let id = Number(before.changeLog[0]?.id.slice(1)) || 0;
        const entries: ChangeEntry[] = drafts.map((d) => ({ ...d, ...entry, comment: reason, id: 'E' + String(++id).padStart(6, '0'), at, by: u.id, byName: u.name }));
        rawSet({ ...patch, changeLog: [...entries.reverse(), ...before.changeLog].slice(0, MAX_CHANGES) });
      };
      /** A log entry for something that is not a change to a live record. */
      const note = (e: Pick<ChangeEntry, 'action' | 'key' | 'kind' | 'recordId' | 'label' | 'comment'>) => {
        const u = me();
        const log = get().changeLog;
        rawSet({ changeLog: [{ ...e, id: nextId('E', log.slice(0, 1).map((x) => x.id), 6), at: now(), by: u.id, byName: u.name }, ...log].slice(0, MAX_CHANGES) });
      };
      /** Ids in use, deleted ones included: an id must never point to two different records. */
      const ids = (key: RecordKey): string[] => [
        ...(get() as unknown as Collections)[key].map((r) => recordId(key, r)),
        ...trashed(get().trash, key).map((r) => recordId(key, r)),
        ...get().changeLog.filter((e) => e.key === key && e.action === 'delete').map((e) => e.recordId),
      ];
      const userById = (id?: string) => get().users.find((u) => u.id === id);
      const me = () => userById(get().userId)!;
      const deliver = (sentIds: string[]) =>
        setTimeout(() => {
          // Delivery reports come from the gateway, not from a user, so they are not logged.
          rawSet((s) => ({
            messages: s.messages.map((m) =>
              sentIds.includes(m.id) && m.status === 'sent' ? { ...m, status: /0$/.test(m.to) ? 'failed' : 'delivered' } : m,
            ),
          }));
        }, 1800);
      const patchVisit = (id: string, fn: (v: Visit) => Visit) =>
        set((s) => ({ visits: s.visits.map((v) => (v.id === id ? fn(v) : v)) }));
      /** Attach a patient to an intern (no-op for other roles or if already attached). */
      const attach = (patients: Patient[], patientId: string, userId?: string) => {
        const u = userById(userId);
        if (!u || u.role !== 'intern') return patients;
        return patients.map((p) => (p.id === patientId && !p.assignedTo.includes(u.id) ? { ...p, assignedTo: [...p.assignedTo, u.id] } : p));
      };

      return {
        ...buildSeed(),
        masters: defaultMasters(),
        departments: DEPARTMENTS,
        changeLog: [],
        trash: [],

        login: (userId) => rawSet({ userId }),
        logout: () => rawSet({ userId: undefined }),

        addPatient: (p) => {
          const date = new Date();
          const u = me();
          const patient: Patient = {
            ...p,
            id: makePatientId(date, ids('patients')),
            registeredAt: date.toISOString(),
            registeredBy: u.id,
            assignedTo: u.role === 'intern' ? [u.id] : [],
          };
          set((s) => ({ patients: [patient, ...s.patients] }));
          return patient;
        },

        attachIntern: (patientId, internId) => set((s) => ({ patients: attach(s.patients, patientId, internId) })),
        detachIntern: (patientId, internId) =>
          set((s) => ({
            patients: s.patients.map((p) => (p.id === patientId ? { ...p, assignedTo: p.assignedTo.filter((x) => x !== internId) } : p)),
          })),

        addVisit: (draft, opts) => {
          const author = me();
          const visit: Visit = {
            ...draft,
            id: nextId('V', ids('visits')),
            doctorId: author.id,
            status: initialStatus(author),
            history: [{ action: 'created', by: author.id, at: now() }],
          };
          if (author.role === 'pg') Object.assign(visit, { verifiedBy: author.id, verifiedAt: now() });
          if (visit.status === 'approved') Object.assign(visit, { approvedBy: author.id, approvedAt: now() });
          const appt = opts?.appointmentId ? get().appointments.find((a) => a.id === opts.appointmentId) : undefined;
          set((s) => ({
            visits: [visit, ...s.visits],
            // A referral moves the patient to the department they were sent to.
            patients: attach(s.patients, visit.patientId, author.id).map((p) =>
              p.id === visit.patientId ? { ...p, departmentId: visit.referredTo[0] ?? visit.departmentId } : p,
            ),
            appointments: appt
              ? s.appointments.map((a) => (a.id === appt.id ? { ...a, status: 'completed', visitId: visit.id } : a))
              : s.appointments,
            plans: appt?.planItem
              ? s.plans.map((pl) =>
                  pl.id === appt.planItem!.planId
                    ? { ...pl, items: pl.items.map((it, i) => (i === appt.planItem!.index ? { ...it, status: 'done' } : it)) }
                    : pl,
                )
              : s.plans,
          }));
          return visit;
        },

        updateVisit: (id, draft) => {
          const author = me();
          const comment = reason;
          // An admin's correction keeps the author, status and sign-offs as they are.
          if (author.role === 'admin') {
            patchVisit(id, (v) => ({ ...v, ...draft, history: [...v.history, { action: 'edited', by: author.id, at: now(), comment }] }));
            return;
          }
          patchVisit(id, (v) => ({
            ...v,
            ...draft,
            status: initialStatus(author),
            ...(author.role === 'pg' ? { verifiedBy: author.id, verifiedAt: now() } : {}),
            history: [...v.history, { action: 'resubmitted', by: author.id, at: now(), comment }],
          }));
        },

        verify: (id) => {
          const u = me();
          patchVisit(id, (v) => ({
            ...v,
            status: 'pending_approval',
            verifiedBy: u.id,
            verifiedAt: now(),
            history: [...v.history, { action: 'verified', by: u.id, at: now() }],
          }));
        },

        approve: (id) => {
          const u = me();
          patchVisit(id, (v) => ({
            ...v,
            status: 'approved',
            approvedBy: u.id,
            approvedAt: now(),
            history: [...v.history, { action: 'approved', by: u.id, at: now() }],
          }));
        },

        returnVisit: (id, comment) => {
          const u = me();
          patchVisit(id, (v) => ({
            ...v,
            status: 'returned',
            verifiedBy: undefined,
            verifiedAt: undefined,
            history: [...v.history, { action: 'returned', by: u.id, at: now(), comment }],
          }));
        },

        addAppointment: (a) => {
          const appt: Appointment = {
            ...a,
            id: nextId('A', ids('appointments')),
            status: 'scheduled',
            createdBy: me().id,
            createdAt: now(),
          };
          set((s) => ({
            appointments: [...s.appointments, appt],
            // The clinician an appointment is booked with is attached to the patient.
            patients: attach(s.patients, appt.patientId, appt.clinicianId),
          }));
          return appt;
        },
        setAppointmentStatus: (id, status) =>
          set((s) => ({ appointments: s.appointments.map((a) => (a.id === id ? { ...a, status } : a)) })),
        rescheduleAppointment: (id, date, time) =>
          set((s) => ({ appointments: s.appointments.map((a) => (a.id === id ? { ...a, date, time, status: 'scheduled' } : a)) })),

        addPayment: (p) => {
          const id = nextId('P', ids('payments'));
          const payment: Payment = { ...p, id, receiptNo: 'R' + id.slice(1), at: now(), receivedBy: me().id };
          set((s) => ({ payments: [...s.payments, payment] }));
          return payment;
        },

        saveProcedure: (p) =>
          set((s) => ({
            procedures: s.procedures.some((x) => x.code === p.code)
              ? s.procedures.map((x) => (x.code === p.code ? p : x))
              : [...s.procedures, p],
          })),

        addAttachment: (a) => {
          const att: Attachment = { ...a, id: nextId('F', ids('attachments')), addedBy: me().id, addedAt: now() };
          set((s) => ({ attachments: [att, ...s.attachments] }));
          return att;
        },

        addConsent: (c) => {
          const consent: Consent = { ...c, id: nextId('C', ids('consents')), witnessId: me().id, signedAt: now() };
          set((s) => ({ consents: [consent, ...s.consents] }));
          return consent;
        },

        savePlan: (p) => {
          const existing = p.id ? get().plans.find((x) => x.id === p.id) : undefined;
          const plan: TreatmentPlan = existing
            ? { ...existing, ...p, id: existing.id }
            : { ...p, id: nextId('T', ids('plans'), 4), createdBy: me().id, createdAt: now() };
          set((s) => ({ plans: existing ? s.plans.map((x) => (x.id === plan.id ? plan : x)) : [plan, ...s.plans] }));
          return plan;
        },
        setPlanItemStatus: (planId, index, status) =>
          set((s) => ({
            plans: s.plans.map((pl) => (pl.id === planId ? { ...pl, items: pl.items.map((it, i) => (i === index ? { ...it, status } : it)) } : pl)),
          })),

        saveRxTemplate: (t) =>
          set((s) =>
            t.id && s.rxTemplates.some((x) => x.id === t.id)
              ? { rxTemplates: s.rxTemplates.map((x) => (x.id === t.id ? ({ ...t, id: t.id } as RxTemplate) : x)) }
              : { rxTemplates: [...s.rxTemplates, { ...t, id: 'rx-' + Date.now() }] },
          ),

        addUser: (u) => {
          const user: User = { ...u, id: 'u-' + Date.now().toString(36), active: true, createdAt: now() };
          set((s) => ({ users: [...s.users, user] }));
          return user;
        },
        updateUser: (id, patch) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...patch, id } : u)) })),
        bulkAddInterns: (rows, batch) => {
          const stamp = Date.now().toString(36);
          const added: User[] = rows.map((r, i) => ({
            id: `u-${stamp}-${i}`,
            name: r.name,
            mobile: r.mobile,
            role: 'intern',
            title: 'Intern',
            batch,
            departments: get().departments.map((d) => d.id),
            active: true,
            createdAt: now(),
          }));
          set((s) => ({ users: [...s.users, ...added] }));
          return added.length;
        },

        saveItem: (item) => {
          const existing = item.id ? get().inventory.find((x) => x.id === item.id) : undefined;
          const saved: InventoryItem = existing ? { ...existing, ...item, id: existing.id } : { ...item, id: nextId('I', ids('inventory'), 4) };
          set((s) => ({ inventory: existing ? s.inventory.map((x) => (x.id === saved.id ? saved : x)) : [...s.inventory, saved] }));
          return saved;
        },
        moveStock: (m) => {
          const move: StockMove = { ...m, id: nextId('M', ids('stockMoves')), by: me().id, at: now() };
          const delta = stockDelta(m);
          set((s) => ({
            stockMoves: [move, ...s.stockMoves],
            inventory: s.inventory.map((x) => (x.id === m.itemId ? { ...x, stock: Math.max(0, x.stock + delta) } : x)),
          }));
        },

        saveCampaign: (c) => {
          const existing = c.id ? get().campaigns.find((x) => x.id === c.id) : undefined;
          const saved: Campaign = existing ? { ...existing, ...c, id: existing.id } : { ...c, id: 'c' + Date.now().toString(36), createdBy: me().id };
          set((s) => ({ campaigns: existing ? s.campaigns.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...s.campaigns] }));
          return saved;
        },

        sendMessages: (drafts) => {
          let used = ids('messages');
          const by = me().id;
          const created: Message[] = drafts.map((d) => {
            const id = nextId('S', used);
            used = [...used, id];
            return { ...d, id, status: 'sent', createdAt: now(), by };
          });
          set((s) => ({ messages: [...created, ...s.messages] }));
          deliver(created.map((m) => m.id));
          return created.length;
        },
        retryMessage: (id) => {
          set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, status: 'sent', to: m.to.replace(/0$/, '1') } : m)) }));
          deliver([id]);
        },
        saveSmsTemplate: (t) => set((s) => ({ smsTemplates: s.smsTemplates.map((x) => (x.id === t.id ? t : x)) })),

        updateMasters: (fn) => {
          if (me()?.role === 'admin') set((s) => ({ masters: fn(s.masters) }));
        },
        saveDepartment: (d) => {
          if (me()?.role !== 'admin') return;
          const id = d.id ?? 'd-' + Date.now().toString(36);
          const saved: Department = { ...d, id };
          set((s) =>
            d.id
              ? { departments: s.departments.map((x) => (x.id === id ? saved : x)) }
              : { departments: [...s.departments, saved], users: withAllDepartments(s.users, [...s.departments, saved]) },
          );
        },

        updateRecord: (key, id, patch, comment) => {
          if (me()?.role !== 'admin') return;
          const list = (get() as unknown as Collections)[key];
          const was = list.find((r) => recordId(key, r) === id);
          if (!was) return;
          withReason(comment, () =>
            set((s) => {
              const next: Partial<State> = { [key]: list.map((r) => (r === was ? { ...was, ...patch } : r)) };
              // Correcting a stock movement corrects the stock too.
              if (key === 'stockMoves') {
                const by = stockDelta({ ...was, ...patch }) - stockDelta(was);
                next.inventory = s.inventory.map((i) => (by && i.id === was.itemId ? { ...i, stock: i.stock + by } : i));
              }
              return next;
            }),
          );
        },
        deleteRecord: (key, id, comment) => {
          const s = get();
          const u = me();
          const record = (s as unknown as Collections)[key].find((r) => recordId(key, r) === id);
          if (!u || !record) return 'This record no longer exists';
          const allowed = u.role === 'admin' || (key === 'rxTemplates' && u.role !== 'intern') || (key === 'attachments' && (u.role !== 'intern' || record.addedBy === u.id));
          if (!allowed) return 'Only an admin can delete this';
          if (key === 'users' && id === u.id) return 'You can’t delete your own account';
          if (key === 'departments' && (id === 'opd' || departmentInUse(s, id))) return 'This department is used by existing records. Hide it instead.';
          const records = withDependents(s, key, id);
          const next: Partial<Collections> = {};
          for (const k of RECORD_KEYS) if (records[k]) next[k] = (s as unknown as Collections)[k].filter((r) => !records[k]!.includes(r));
          if (key === 'stockMoves') {
            const item = s.inventory.find((i) => i.id === record.itemId);
            if (item && item.stock - stockDelta(record) < 0) return 'Stock would go below zero. Correct the later movements first.';
            next.inventory = s.inventory.map((i) => (i === item ? { ...i, stock: i.stock - stockDelta(record) } : i));
          }
          const entry: TrashEntry = {
            id: 'D' + Date.now().toString(36),
            at: now(),
            by: u.id,
            byName: u.name,
            key,
            recordId: id,
            label: RECORDS[key].label(record),
            comment,
            records,
          };
          withReason(comment, () => set({ ...(next as Partial<State>), trash: [entry, ...s.trash] }));
          return undefined;
        },
        restoreTrash: (id, comment) => {
          const s = get();
          const t = s.trash.find((x) => x.id === id);
          if (me()?.role !== 'admin' || !t) return 'Only an admin can restore this';
          const record = t.records[t.key]?.[0];
          if (t.key !== 'patients' && record?.patientId && !s.patients.some((p) => p.id === record.patientId)) return 'Restore the patient first';
          if (t.key === 'stockMoves') {
            const item = s.inventory.find((i) => i.id === record.itemId);
            if (!item) return 'Restore the inventory item first';
            if (item.stock + stockDelta(record) < 0) return 'Stock would go below zero';
          }
          const all = s as unknown as Collections;
          for (const k of RECORD_KEYS) if (t.records[k]?.some((r) => all[k].some((x) => recordId(k, x) === recordId(k, r)))) return 'A record with the same ID already exists';
          const next: Partial<Collections> = {};
          for (const k of RECORD_KEYS) if (t.records[k]) next[k] = [...t.records[k]!, ...all[k]];
          const live = { ...next, trash: s.trash.filter((x) => x !== t) } as Partial<State>;
          withReason(comment, () => {
            set(live, { action: 'restore' });
            if (t.key === 'stockMoves') set((x) => ({ inventory: x.inventory.map((i) => (i.id === record.itemId ? { ...i, stock: i.stock + stockDelta(record) } : i)) }));
          });
          return undefined;
        },
        eraseTrash: (id, comment) => {
          const t = get().trash.find((x) => x.id === id);
          if (me()?.role !== 'admin' || !t || t.key === 'users') return;
          rawSet((s) => ({ trash: s.trash.filter((x) => x !== t) }));
          note({ action: 'erase', key: t.key, kind: RECORDS[t.key].kind, recordId: t.recordId, label: t.label, comment });
        },

        logAccess: (e) => {
          const u = userById(get().userId);
          if (!u) return;
          const at = now();
          const log = get().accessLog;
          // Reloading a page is not a new view: skip repeats within a minute. Prints and downloads always count.
          const since = new Date(Date.now() - 60000).toISOString();
          const repeat = (x: AccessEntry) => x.at > since && x.by === u.id && x.action === e.action && x.kind === e.kind && x.recordId === e.recordId;
          if ((e.action === 'view' || e.action === 'blocked') && log.some(repeat)) return;
          const entry: AccessEntry = { ...e, id: nextId('L', log.slice(0, 1).map((x) => x.id)), at, by: u.id, byName: u.name };
          rawSet({ accessLog: [entry, ...log].slice(0, MAX_LOG) });
        },

        // Both logs and the admin's masters survive a reset.
        resetDemo: (comment) => {
          if (me()?.role !== 'admin') return;
          rawSet((s) => {
            const seed = buildSeed();
            return { ...seed, users: withAllDepartments(seed.users, s.departments), accessLog: s.accessLog, trash: [] };
          });
          if (me()) note({ action: 'update', key: 'system', kind: 'App', recordId: 'demo', label: 'Demo data reset', comment });
        },

        showToast: (text) => rawSet({ toast: { text, key: Date.now() } }),
      };
    },
    {
      name: 'mana-hms',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ toast, ...rest }) => {
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(rest)) if (typeof v !== 'function') data[k] = v;
        return data as Partial<State>;
      },
      // Data saved by an older version of the prototype is replaced with fresh demo data.
      migrate: (persisted) => {
        const old = persisted as Partial<State> | undefined;
        return {
          ...buildSeed(),
          userId: old?.userId,
          accessLog: old?.accessLog ?? [],
          masters: old?.masters ?? defaultMasters(),
          departments: old?.departments ?? DEPARTMENTS,
          changeLog: old?.changeLog ?? [],
        } as unknown as State;
      },
    },
  ),
);

export function useMe(): User | undefined {
  const id = useStore((s) => s.userId);
  const users = useStore((s) => s.users);
  return users.find((u) => u.id === id && u.active);
}

/** Live and deleted accounts: a deleted person's name stays on the records they signed. */
const everyone = (s: State): User[] => [...s.users, ...trashed(s.trash, 'users')];

// Keep the plain userById() and deptById() lookups (used for names everywhere) in step with the store.
setUserRegistry(everyone(useStore.getState()));
setDepartmentRegistry(useStore.getState().departments);
useStore.subscribe((s, prev) => {
  if (s.departments !== prev.departments) setDepartmentRegistry(s.departments);
  if (s.users !== prev.users || s.trash !== prev.trash) setUserRegistry(everyone(s));
});

/** True once saved data has been loaded from device storage. */
export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}

// Handy for debugging in the browser console during development.
if (__DEV__ && typeof window !== 'undefined') (window as any).__store = useStore;
