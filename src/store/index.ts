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
  Consent,
  Department,
  InventoryItem,
  Masters,
  Message,
  Patient,
  Payment,
  PlanItemStatus,
  Procedure,
  RxTemplate,
  SmsTemplate,
  StockMove,
  TreatmentPlan,
  User,
  Visit,
} from '@/data/types';
import type { AccessInput } from '@/lib/accessLog';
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
  removeAttachment: (id: string) => void;

  addConsent: (c: Omit<Consent, 'id' | 'witnessId' | 'signedAt'>) => Consent;

  savePlan: (p: Omit<TreatmentPlan, 'id' | 'createdBy' | 'createdAt'> & { id?: string }) => TreatmentPlan;
  setPlanItemStatus: (planId: string, index: number, status: PlanItemStatus) => void;

  saveRxTemplate: (t: Omit<RxTemplate, 'id'> & { id?: string }) => void;
  deleteRxTemplate: (id: string) => void;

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

  /** Record that the signed-in user opened, printed or downloaded something. */
  logAccess: (e: AccessInput) => void;

  resetDemo: () => void;
  showToast: (text: string) => void;
}

const now = () => new Date().toISOString();

/** Keeps the log within browser storage limits; the oldest entries drop off first. */
const MAX_LOG = 5000;

/** Interns and admins work across every department. */
const withAllDepartments = (users: User[], departments: Department[]) =>
  users.map((u) => (u.role === 'intern' || u.role === 'admin' ? { ...u, departments: departments.map((d) => d.id) } : u));

/** Next id like V00042 for a list whose ids share a one-letter prefix. */
const nextId = (prefix: string, ids: string[], width = 5) =>
  prefix + String(Math.max(0, ...ids.map((id) => Number(id.slice(prefix.length)) || 0)) + 1).padStart(width, '0');

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const userById = (id?: string) => get().users.find((u) => u.id === id);
      const me = () => userById(get().userId)!;
      const deliver = (ids: string[]) =>
        setTimeout(() => {
          set((s) => ({
            messages: s.messages.map((m) =>
              ids.includes(m.id) && m.status === 'sent' ? { ...m, status: /0$/.test(m.to) ? 'failed' : 'delivered' } : m,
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

        login: (userId) => set({ userId }),
        logout: () => set({ userId: undefined }),

        addPatient: (p) => {
          const date = new Date();
          const u = me();
          const patient: Patient = {
            ...p,
            id: makePatientId(date, get().patients.map((x) => x.id)),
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
            id: nextId('V', get().visits.map((v) => v.id)),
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
          patchVisit(id, (v) => ({
            ...v,
            ...draft,
            status: initialStatus(author),
            ...(author.role === 'pg' ? { verifiedBy: author.id, verifiedAt: now() } : {}),
            history: [...v.history, { action: 'resubmitted', by: author.id, at: now() }],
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
            id: nextId('A', get().appointments.map((x) => x.id)),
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
          const ids = get().payments.map((x) => x.id);
          const id = nextId('P', ids);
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
          const att: Attachment = { ...a, id: nextId('F', get().attachments.map((x) => x.id)), addedBy: me().id, addedAt: now() };
          set((s) => ({ attachments: [att, ...s.attachments] }));
          return att;
        },
        removeAttachment: (id) => set((s) => ({ attachments: s.attachments.filter((a) => a.id !== id) })),

        addConsent: (c) => {
          const consent: Consent = { ...c, id: nextId('C', get().consents.map((x) => x.id)), witnessId: me().id, signedAt: now() };
          set((s) => ({ consents: [consent, ...s.consents] }));
          return consent;
        },

        savePlan: (p) => {
          const existing = p.id ? get().plans.find((x) => x.id === p.id) : undefined;
          const plan: TreatmentPlan = existing
            ? { ...existing, ...p, id: existing.id }
            : { ...p, id: nextId('T', get().plans.map((x) => x.id), 4), createdBy: me().id, createdAt: now() };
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
        deleteRxTemplate: (id) => set((s) => ({ rxTemplates: s.rxTemplates.filter((x) => x.id !== id) })),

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
          const saved: InventoryItem = existing ? { ...existing, ...item, id: existing.id } : { ...item, id: nextId('I', get().inventory.map((x) => x.id), 4) };
          set((s) => ({ inventory: existing ? s.inventory.map((x) => (x.id === saved.id ? saved : x)) : [...s.inventory, saved] }));
          return saved;
        },
        moveStock: (m) => {
          const move: StockMove = { ...m, id: nextId('M', get().stockMoves.map((x) => x.id)), by: me().id, at: now() };
          const delta = m.type === 'in' ? m.qty : m.type === 'out' ? -m.qty : m.qty;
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
          let ids = get().messages.map((m) => m.id);
          const by = me().id;
          const created: Message[] = drafts.map((d) => {
            const id = nextId('S', ids);
            ids = [...ids, id];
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
          set({ accessLog: [entry, ...log].slice(0, MAX_LOG) });
        },

        // Any user can reset the demo, so the access log and the admin's masters survive it.
        resetDemo: () =>
          set((s) => {
            const seed = buildSeed();
            return { ...seed, users: withAllDepartments(seed.users, s.departments), accessLog: s.accessLog };
          }),

        showToast: (text) => set({ toast: { text, key: Date.now() } }),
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

// Keep the plain userById() and deptById() lookups (used for names everywhere) in step with the store.
setUserRegistry(useStore.getState().users);
setDepartmentRegistry(useStore.getState().departments);
useStore.subscribe((s, prev) => {
  if (s.departments !== prev.departments) setDepartmentRegistry(s.departments);
  if (s.users !== prev.users) setUserRegistry(s.users);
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
