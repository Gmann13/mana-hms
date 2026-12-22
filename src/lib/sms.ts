/**
 * Message templates. In the prototype messages are only simulated (queued →
 * sent → delivered/failed). Real delivery needs an Indian SMS/WhatsApp gateway
 * with DLT-registered templates, wired through the backend.
 */
import { deptById, HOSPITAL } from '@/data/master';
import type { Appointment, Patient } from '@/data/types';
import { fmtDate } from './format';

export type TemplateVars = Partial<Record<'name' | 'id' | 'date' | 'time' | 'dept' | 'amount' | 'hospital' | 'campaign' | 'place', string>>;

export function fillTemplate(body: string, vars: TemplateVars) {
  const all: TemplateVars = { hospital: HOSPITAL.name, ...vars };
  return body.replace(/\{(\w+)\}/g, (m, k: keyof TemplateVars) => all[k] ?? m);
}

export const slotLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const varsForAppointment = (p: Patient, a: Appointment): TemplateVars => ({
  name: p.name.split(' ')[0],
  id: p.id,
  date: fmtDate(a.date),
  time: slotLabel(a.time),
  dept: deptById(a.departmentId).name,
});

/** SMS segments: 160 chars for plain text (153 when concatenated). */
export const smsParts = (text: string) => (text.length <= 160 ? 1 : Math.ceil(text.length / 153));
