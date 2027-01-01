/**
 * Masters: what admins can change about the app's forms.
 *   lists    options behind each dropdown
 *   builtIn  show / hide / require the standard optional fields
 *   fields   extra fields the admin adds to a form
 * Options are stored in records as plain text, so hiding or removing one never
 * changes records that already use it.
 */
import { TIME_SLOTS } from '@/data/master';
import type { Campaign, CustomField, CustomValues, DepartmentId, FormId, ListId, MasterOption, Masters } from '@/data/types';
import { useStore } from '@/store';
import { fmtDate } from './format';

const opts = (...values: string[]): MasterOption[] => values.map((value) => ({ value, label: value }));

export const LISTS: Record<ListId, { label: string; options: MasterOption[]; locked?: string[]; hint?: string }> = {
  gender: { label: 'Gender', options: opts('Male', 'Female', 'Other') },
  bloodGroup: { label: 'Blood group', options: opts('A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-') },
  medicalConditions: {
    label: 'Medical history',
    options: opts('Diabetes', 'Hypertension', 'Cardiac disease', 'Asthma', 'Thyroid disorder', 'Bleeding disorder', 'Epilepsy', 'Pregnancy', 'Hepatitis', 'HIV', 'Tuberculosis', 'Kidney disease'),
  },
  source: {
    label: 'Came from',
    options: [{ value: 'walk-in', label: 'Walk-in' }, { value: 'referral', label: 'Referral' }],
    hint: 'Active and scheduled campaigns are added to this list automatically.',
  },
  language: { label: 'Language', options: opts('English', 'Hindi', 'Marathi') },
  contactPreference: { label: 'Contact by', options: opts('SMS', 'WhatsApp', 'Call'), hint: 'Messages go by WhatsApp when that is chosen, and by SMS for every other option.' },
  visitType: { label: 'Visit type', options: opts('OPD Checkup', 'Consultation', 'Treatment', 'Follow-up', 'Review', 'Emergency') },
  timeSlots: { label: 'Time slots', options: opts(...TIME_SLOTS), hint: 'Enter times as HH:MM in 24-hour format, e.g. 17:30.' },
  paymentMode: { label: 'Payment mode', options: opts('Cash', 'UPI', 'Card', 'Insurance'), locked: ['Cash'], hint: 'Every mode except Cash also asks for a reference number. It is required for UPI and Card.' },
  attachmentType: { label: 'Attachment type', options: opts('X-ray', 'Report', 'Photo', 'Case paper', 'Consent', 'Other'), locked: ['Case paper'] },
  relation: { label: 'Relation to patient', options: opts('Self', 'Parent', 'Guardian', 'Spouse'), locked: ['Self', 'Parent'] },
  itemCategory: { label: 'Category', options: opts('Medicine', 'Consumable', 'Instrument', 'Equipment') },
  campaignType: { label: 'Campaign type', options: opts('Dental camp', 'School screening', 'Awareness', 'Recall'), locked: ['Recall'] },
};

interface FormDef {
  id: FormId;
  title: string;
  text: string;
  icon: 'person-add' | 'pulse' | 'calendar' | 'cash' | 'create' | 'attach' | 'list' | 'pricetags' | 'medkit' | 'cube' | 'swap-vertical' | 'megaphone' | 'people-circle';
  /** Where the form's records live in the store. */
  records: 'patients' | 'visits' | 'appointments' | 'payments' | 'consents' | 'attachments' | 'plans' | 'procedures' | 'rxTemplates' | 'inventory' | 'stockMoves' | 'campaigns' | 'users';
  lists: ListId[];
  /** Standard optional fields: [key, label]. */
  fields: [string, string][];
  extras?: ('departments' | 'medicines' | 'consentForms' | 'procedures')[];
}

export const FORMS: FormDef[] = [
  {
    id: 'patient', title: 'Patient registration', text: 'Gender, medical history, languages, sources…', icon: 'person-add', records: 'patients',
    lists: ['gender', 'bloodGroup', 'medicalConditions', 'source', 'language', 'contactPreference'],
    fields: [['email', 'Email'], ['bloodGroup', 'Blood group'], ['address', 'Address'], ['medicalConditions', 'Medical history'], ['allergies', 'Allergies'], ['currentMedications', 'Current medications'], ['source', 'Came from'], ['preferredLanguage', 'Preferred language'], ['contactPreference', 'Contact by']],
    extras: ['departments'],
  },
  {
    id: 'visit', title: 'Visit record', text: 'Visit types, vitals, clinical fields, medicines', icon: 'pulse', records: 'visits', lists: ['visitType'],
    fields: [['bp', 'BP'], ['pulse', 'Pulse'], ['bloodSugar', 'Blood sugar'], ['temperature', 'Temperature'], ['spo2', 'SpO₂'], ['weight', 'Weight'], ['teeth', 'Affected teeth'], ['clinicalNotes', 'Clinical notes'], ['observations', 'Observations'], ['investigations', 'Investigations'], ['diagnosis', 'Diagnosis'], ['treatment', 'Treatment done'], ['advice', 'Advice'], ['remarks', 'Remarks'], ['referredBy', 'Referred by'], ['referredTo', 'Refer to department'], ['followUpDate', 'Follow-up date']],
    extras: ['medicines', 'procedures', 'departments'],
  },
  { id: 'appointment', title: 'Appointment booking', text: 'Time slots and booking fields', icon: 'calendar', records: 'appointments', lists: ['timeSlots'], fields: [['clinicianId', 'Seen by'], ['notes', 'Notes']], extras: ['departments'] },
  { id: 'payment', title: 'Payment collection', text: 'Payment modes and receipt fields', icon: 'cash', records: 'payments', lists: ['paymentMode'], fields: [] },
  { id: 'consent', title: 'Consent form', text: 'Consent wording, languages, relations', icon: 'create', records: 'consents', lists: ['language', 'relation'], fields: [['procedure', 'Procedure / tooth']], extras: ['consentForms'] },
  { id: 'attachment', title: 'Attachment', text: 'File types', icon: 'attach', records: 'attachments', lists: ['attachmentType'], fields: [['name', 'Title']] },
  { id: 'plan', title: 'Treatment plan', text: 'Plan fields', icon: 'list', records: 'plans', lists: [], fields: [['notes', 'Notes']], extras: ['procedures', 'departments'] },
  { id: 'procedure', title: 'Procedure & fee', text: 'Fields in the fee master', icon: 'pricetags', records: 'procedures', lists: [], fields: [], extras: ['procedures', 'departments'] },
  { id: 'rxTemplate', title: 'Prescription template', text: 'Quick-add medicines and fields', icon: 'medkit', records: 'rxTemplates', lists: [], fields: [['advice', 'Advice']], extras: ['medicines', 'departments'] },
  { id: 'item', title: 'Inventory item', text: 'Categories and item fields', icon: 'cube', records: 'inventory', lists: ['itemCategory'], fields: [['batch', 'Batch'], ['supplier', 'Supplier'], ['expiry', 'Expiry']], extras: ['departments'] },
  { id: 'stockMove', title: 'Stock movement', text: 'Fields for receiving and issuing stock', icon: 'swap-vertical', records: 'stockMoves', lists: [], fields: [['note', 'Note']], extras: ['departments'] },
  { id: 'campaign', title: 'Campaign', text: 'Campaign types and fields', icon: 'megaphone', records: 'campaigns', lists: ['campaignType'], fields: [['departmentId', 'Lead department'], ['target', 'Target people'], ['budget', 'Budget'], ['message', 'Invitation message'], ['notes', 'Notes']], extras: ['departments'] },
  { id: 'account', title: 'Staff & student account', text: 'Fields on accounts', icon: 'people-circle', records: 'users', lists: [], fields: [['mobile', 'Mobile'], ['email', 'Email'], ['batch', 'Batch']], extras: ['departments'] },
];
export const formById = (id: string) => FORMS.find((f) => f.id === id);

export const FIELD_TYPES: { value: CustomField['type']; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'multiline', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'choice', label: 'Choose one' },
  { value: 'multi', label: 'Choose several' },
  { value: 'yesno', label: 'Yes / No' },
];

/** Every option of a list, hidden ones included. */
export const allOptions = (m: Masters, id: ListId) => m.lists[id] ?? LISTS[id].options;

/** Where a patient came from: a campaign, or an option of the "Came from" list. */
export const sourceName = (source: string | undefined, campaigns: Campaign[], m: Masters) =>
  source ? (campaigns.find((x) => x.id === source)?.name ?? allOptions(m, 'source').find((o) => o.value === source)?.label ?? source) : 'Not recorded';

/* ---------- Hooks for forms ---------- */

/** Options to offer. A hidden option still shows when the record being edited already uses it. */
export function useOptions(id: ListId, current?: string | string[]): MasterOption[] {
  const all = allOptions(useStore((s) => s.masters), id);
  const used = current === undefined ? [] : Array.isArray(current) ? current : [current];
  const shown = all.filter((o) => !o.off || used.includes(o.value));
  const missing = used.filter((v) => v && !all.some((o) => o.value === v));
  return [...shown, ...opts(...missing)];
}

/** The usual default if it is still offered, otherwise the first option. */
export function useDefaultOption(id: ListId, preferred: string) {
  const on = allOptions(useStore((s) => s.masters), id).filter((o) => !o.off);
  return on.some((o) => o.value === preferred) ? preferred : (on[0]?.value ?? preferred);
}

/** Department chips for a form, plus the record's own departments if those are now hidden. */
export function useDepartmentOptions(current?: DepartmentId | DepartmentId[]) {
  const used: string[] = current === undefined ? [] : Array.isArray(current) ? current : [current];
  return useStore((s) => s.departments)
    .filter((d) => !d.off || used.includes(d.id))
    .map((d) => ({ value: d.id, label: d.short }));
}

const blank = (v: unknown) => v === undefined || v === null || v === 0 || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);

/** How the admin has set up one form. */
export function useFormSetup(form: FormId) {
  const masters = useStore((s) => s.masters);
  const rule = (key: string) => masters.builtIn[`${form}.${key}`] ?? {};
  const on = (key: string) => !rule(key).off;
  const req = (key: string) => on(key) && !!rule(key).required;
  /** Messages for required fields left empty, standard and added. */
  const check = (values: Record<string, unknown>, custom: CustomValues | undefined) => [
    ...formById(form)!.fields.filter(([key]) => req(key) && blank(values[key])).map(([, label]) => `${label} is required`),
    ...masters.fields
      .filter((f) => f.form === form && !f.off)
      .flatMap((f) => {
        const v = custom?.[f.id];
        if (blank(v)) return f.required ? [`${f.label} is required`] : [];
        return f.type === 'number' && !Number.isFinite(Number(v)) ? [`${f.label} must be a number`] : [];
      }),
  ];
  return { on, req, check };
}

/** Drops empty answers, so records only carry what was filled in. */
export function cleanCustom(custom: CustomValues | undefined): CustomValues | undefined {
  const kept = Object.entries(custom ?? {}).filter(([, v]) => !blank(v)).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v] as const);
  return kept.length ? Object.fromEntries(kept) : undefined;
}

export const showCustom = (f: CustomField, v: string | string[] | undefined) =>
  v === undefined ? undefined : Array.isArray(v) ? v.join(', ') : f.type === 'date' ? fmtDate(v) : v;

/** Filled-in extra fields of a record, hidden fields included, as [label, value]. */
export function useCustomEntries(form: FormId, custom: CustomValues | undefined) {
  const fields = useStore((s) => s.masters.fields);
  return fields.filter((f) => f.form === form && custom?.[f.id] !== undefined).map((f) => [f.id, f.label, showCustom(f, custom![f.id])!] as const);
}
