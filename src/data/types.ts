export type Role = 'admin' | 'hod' | 'faculty' | 'pg' | 'intern';

export type DepartmentId =
  | 'opd'
  | 'omr'
  | 'oms'
  | 'perio'
  | 'prostho'
  | 'endo'
  | 'ortho'
  | 'pedo'
  | 'phd'
  | 'opath';

export interface Department {
  id: DepartmentId;
  name: string;
  short: string;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  /** Display title, e.g. "HOD", "MDS · Reader", "PG · Year 2", "Intern" */
  title: string;
  /** Departments this user verifies / approves for. Interns work across all. */
  departments: DepartmentId[];
  mobile?: string;
  email?: string;
  /** Batch / year for students, e.g. "Intern 2026" */
  batch?: string;
  active: boolean;
  createdAt?: string;
}

export type Gender = 'Male' | 'Female' | 'Other';

export interface Patient {
  /** Format DDMMYYYY + daily sequence, e.g. 1012202601 */
  id: string;
  name: string;
  mobile: string;
  email?: string;
  dob?: string; // ISO date (YYYY-MM-DD)
  age: number;
  gender: Gender;
  bloodGroup?: string;
  address?: string;
  departmentId: DepartmentId;
  medicalConditions: string[];
  allergies?: string;
  currentMedications?: string;
  preferredLanguage?: string;
  contactPreference?: 'SMS' | 'WhatsApp' | 'Call';
  consentGiven: boolean;
  consentAt?: string;
  registeredAt: string; // ISO datetime
  registeredBy: string; // user id
  /** Interns this patient is attached to. Interns only see their own patients. */
  assignedTo: string[];
  /** How the patient came: 'walk-in', 'referral', or a campaign id. */
  source?: string;
}

export type VisitStatus = 'pending_verification' | 'pending_approval' | 'approved' | 'returned';

export type VisitType = 'OPD Checkup' | 'Consultation' | 'Treatment' | 'Follow-up' | 'Emergency' | 'Review';

export interface Vitals {
  bp?: string; // "120/80"
  pulse?: string;
  bloodSugar?: string;
  temperature?: string;
  spo2?: string;
  weight?: string;
}

export interface Medicine {
  name: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface ProcedureLine {
  code: string;
  name: string;
  tooth?: string;
  fee: number;
}

export interface VisitEvent {
  action: 'created' | 'verified' | 'approved' | 'returned' | 'resubmitted';
  by: string; // user id
  at: string; // ISO datetime
  comment?: string;
}

export interface Visit {
  id: string;
  patientId: string;
  date: string; // ISO datetime of visit
  departmentId: DepartmentId;
  visitType: VisitType;
  doctorId: string; // who treated / recorded
  chiefComplaint: string;
  /** Affected teeth as quadrant+tooth codes ("16" = quadrant 1, tooth 6). */
  teeth?: string[];
  clinicalNotes?: string;
  observations?: string;
  investigations?: string;
  diagnosis?: string;
  treatment?: string;
  procedures: ProcedureLine[];
  medicines: Medicine[];
  vitals: Vitals;
  advice?: string;
  remarks?: string;
  referredBy?: string;
  referredTo: DepartmentId[];
  followUpDate?: string; // ISO date
  status: VisitStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  history: VisitEvent[];
}

export interface Procedure {
  code: string;
  name: string;
  departmentId: DepartmentId;
  fee: number;
  perTooth?: boolean;
}

/* ---------- Phase 2 ---------- */

export type AppointmentStatus = 'scheduled' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';

export interface Appointment {
  id: string;
  patientId: string;
  departmentId: DepartmentId;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  clinicianId?: string; // intern / PG who will see the patient
  purpose: string;
  status: AppointmentStatus;
  fromVisitId?: string; // booked from this visit's follow-up
  planItem?: { planId: string; index: number };
  visitId?: string; // visit recorded at this appointment
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Insurance';

export interface Payment {
  id: string;
  receiptNo: string;
  patientId: string;
  amount: number;
  concession: number;
  concessionReason?: string;
  mode: PaymentMode;
  reference?: string;
  at: string;
  receivedBy: string;
}

export type AttachmentType = 'X-ray' | 'Report' | 'Photo' | 'Case paper' | 'Consent' | 'Other';

export interface Attachment {
  id: string;
  patientId: string;
  visitId?: string;
  type: AttachmentType;
  name: string;
  uri: string;
  mimeType?: string;
  addedBy: string;
  addedAt: string;
}

export interface Signature {
  width: number;
  height: number;
  paths: string[]; // SVG path data, one per stroke
}

export interface Consent {
  id: string;
  patientId: string;
  templateId: string;
  title: string;
  procedure: string;
  body: string;
  language: string;
  signerName: string;
  relation: 'Self' | 'Parent' | 'Guardian' | 'Spouse';
  signature: Signature;
  witnessId: string;
  signedAt: string;
}

export type PlanItemStatus = 'planned' | 'in_progress' | 'done';

export interface PlanItem extends ProcedureLine {
  departmentId: DepartmentId;
  status: PlanItemStatus;
}

export interface TreatmentPlan {
  id: string;
  patientId: string;
  title: string;
  items: PlanItem[];
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface RxTemplate {
  id: string;
  name: string;
  departmentId: DepartmentId;
  medicines: Medicine[];
  advice?: string;
}

/* ---------- Phase 3 ---------- */

export type ItemCategory = 'Medicine' | 'Consumable' | 'Instrument' | 'Equipment';

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  unit: string; // tab, strip, box, ml, piece…
  stock: number;
  reorderLevel: number;
  unitCost: number;
  location: 'Central store' | DepartmentId;
  batch?: string;
  expiry?: string; // YYYY-MM-DD
  supplier?: string;
}

export interface StockMove {
  id: string;
  itemId: string;
  type: 'in' | 'out' | 'adjust';
  qty: number; // positive; 'adjust' stores the signed change
  departmentId?: DepartmentId; // issued to
  note?: string;
  by: string;
  at: string;
}

export type CampaignType = 'Dental camp' | 'School screening' | 'Awareness' | 'Recall';
export type CampaignStatus = 'draft' | 'scheduled' | 'active' | 'completed';

export interface Campaign {
  id: string;
  name: string;
  type: CampaignType;
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  location: string;
  /** Recall audience: patients whose last visit is older than this many months. */
  recallMonths?: number;
  departmentId?: DepartmentId;
  message?: string;
  budget: number;
  target: number; // people to screen / reach
  screened: number;
  notes?: string;
  createdBy: string;
}

export type MessageKind = 'appointment' | 'follow_up' | 'payment' | 'welcome' | 'campaign' | 'custom';
export type MessageStatus = 'queued' | 'sent' | 'delivered' | 'failed';

export interface Message {
  id: string;
  patientId?: string;
  to: string; // mobile number
  channel: 'SMS' | 'WhatsApp';
  kind: MessageKind;
  body: string;
  status: MessageStatus;
  campaignId?: string;
  createdAt: string;
  by: string;
}

/** One line of the access log. Names are copied in, so entries stay readable if a record changes. */
export interface AccessEntry {
  id: string;
  at: string;
  by: string;
  byName: string;
  action: 'view' | 'print' | 'download' | 'blocked';
  kind: 'Patient file' | 'Visit' | 'Prescription' | 'Attachment' | 'Consent' | 'Receipt' | 'Treatment plan' | 'Messages' | 'Entry form' | 'Report';
  recordId: string;
  patientId?: string;
  patientName?: string;
  detail?: string;
}

export interface SmsTemplate {
  id: string;
  kind: MessageKind;
  name: string;
  body: string; // placeholders: {name} {date} {time} {dept} {amount} {hospital}
}
