import type { Department, DepartmentId, Masters, Procedure, Role, User } from './types';

/** The departments the app starts with. Screens read the live list from the store. */
export const DEPARTMENTS: Department[] = [
  { id: 'opd', name: 'OPD / Screening', short: 'OPD' },
  { id: 'omr', name: 'Oral Medicine & Radiology', short: 'OMR' },
  { id: 'oms', name: 'Oral & Maxillofacial Surgery', short: 'OMFS' },
  { id: 'perio', name: 'Periodontics', short: 'Perio' },
  { id: 'prostho', name: 'Prosthodontics', short: 'Prostho' },
  { id: 'endo', name: 'Conservative Dentistry & Endodontics', short: 'Endo' },
  { id: 'ortho', name: 'Orthodontics', short: 'Ortho' },
  { id: 'pedo', name: 'Pedodontics', short: 'Pedo' },
  { id: 'phd', name: 'Public Health Dentistry', short: 'PHD' },
  { id: 'opath', name: 'Oral Pathology', short: 'OPath' },
];

let departments: Department[] = DEPARTMENTS;
/** Kept in sync with the store, where admins add, rename and hide departments. */
export const setDepartmentRegistry = (list: Department[]) => {
  departments = list;
};
export const deptById = (id: DepartmentId): Department => departments.find((d) => d.id === id) ?? { id, name: id, short: id };

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  hod: 'HOD',
  faculty: 'Faculty',
  pg: 'PG Student',
  intern: 'Intern',
};

const ALL: DepartmentId[] = DEPARTMENTS.map((d) => d.id);

/** Demo accounts the prototype starts with. At runtime, accounts live in the store (admins can add more). */
export const SEED_USERS: User[] = [
  { id: 'u-admin', name: 'Sanjay Deshpande', role: 'admin', title: 'Administrator', departments: ALL, active: true },

  { id: 'u-hod-omr', name: 'Dr. Meera Iyer', role: 'hod', title: 'HOD · Oral Medicine', departments: ['opd', 'omr'], active: true },
  { id: 'u-hod-perio', name: 'Dr. Kavita Shah', role: 'hod', title: 'HOD · Periodontics', departments: ['perio'], active: true },
  { id: 'u-hod-prostho', name: 'Dr. Neha Joshi', role: 'hod', title: 'HOD · Prosthodontics', departments: ['prostho'], active: true },
  { id: 'u-hod-ortho', name: 'Dr. Farah Khan', role: 'hod', title: 'HOD · Orthodontics', departments: ['ortho', 'pedo'], active: true },
  { id: 'u-fac-endo', name: 'Dr. Arjun Rao', role: 'faculty', title: 'MDS · Reader, Endodontics', departments: ['endo'], active: true },
  { id: 'u-fac-oms', name: 'Dr. Vikram Singh', role: 'faculty', title: 'MDS · Professor, OMFS', departments: ['oms'], active: true },
  { id: 'u-fac-phd', name: 'Dr. Lata Pillai', role: 'faculty', title: 'MDS · Reader, PHD & OPath', departments: ['phd', 'opath'], active: true },

  { id: 'u-pg-omr', name: 'Dr. Priya Nair', role: 'pg', title: 'PG · Year 2, Oral Medicine', departments: ['opd', 'omr'], active: true },
  { id: 'u-pg-endo', name: 'Dr. Rahul Menon', role: 'pg', title: 'PG · Year 3, Endodontics', departments: ['endo'], active: true },
  { id: 'u-pg-perio', name: 'Dr. Sneha Patil', role: 'pg', title: 'PG · Year 1, Periodontics', departments: ['perio'], active: true },
  { id: 'u-pg-oms', name: 'Dr. Aditya Kumar', role: 'pg', title: 'PG · Year 2, OMFS', departments: ['oms'], active: true },
  { id: 'u-pg-prostho', name: 'Dr. Ananya Gupta', role: 'pg', title: 'PG · Year 2, Prosthodontics', departments: ['prostho'], active: true },
  { id: 'u-pg-ortho', name: 'Dr. Sameer Ali', role: 'pg', title: 'PG · Year 1, Orthodontics', departments: ['ortho', 'pedo'], active: true },
  { id: 'u-pg-phd', name: 'Dr. Nikhil Bose', role: 'pg', title: 'PG · Year 2, PHD', departments: ['phd', 'opath'], active: true },

  { id: 'u-int-1', name: 'Rohan Verma', role: 'intern', title: 'Intern', departments: ALL, active: true },
  { id: 'u-int-2', name: 'Isha Reddy', role: 'intern', title: 'Intern', departments: ALL, active: true },
  { id: 'u-int-3', name: 'Karan Mehta', role: 'intern', title: 'Intern', departments: ALL, active: true },
];

let registry: User[] = [];
/** Kept in sync with the store's users so plain functions can resolve names. */
export const setUserRegistry = (users: User[]) => {
  registry = users;
};
export const userById = (id?: string) => registry.find((u) => u.id === id);

export const PROCEDURES: Procedure[] = [
  { code: 'REG', name: 'OPD Registration', departmentId: 'opd', fee: 50 },
  { code: 'CONS', name: 'Consultation', departmentId: 'opd', fee: 100 },
  { code: 'IOPA', name: 'IOPA X-ray', departmentId: 'omr', fee: 100, perTooth: true },
  { code: 'OPG', name: 'OPG X-ray', departmentId: 'omr', fee: 350 },
  { code: 'BIOP', name: 'Biopsy', departmentId: 'opath', fee: 1000 },
  { code: 'SCL', name: 'Scaling & Polishing', departmentId: 'perio', fee: 500 },
  { code: 'CUR', name: 'Curettage (per quadrant)', departmentId: 'perio', fee: 800 },
  { code: 'FLAP', name: 'Flap Surgery (per quadrant)', departmentId: 'perio', fee: 3000 },
  { code: 'GIC', name: 'GIC Restoration', departmentId: 'endo', fee: 400, perTooth: true },
  { code: 'COMP', name: 'Composite Restoration', departmentId: 'endo', fee: 600, perTooth: true },
  { code: 'RCT-A', name: 'RCT – Anterior', departmentId: 'endo', fee: 1500, perTooth: true },
  { code: 'RCT-P', name: 'RCT – Posterior', departmentId: 'endo', fee: 2500, perTooth: true },
  { code: 'EXT', name: 'Extraction', departmentId: 'oms', fee: 300, perTooth: true },
  { code: 'SEXT', name: 'Surgical Extraction', departmentId: 'oms', fee: 1500, perTooth: true },
  { code: 'CD', name: 'Complete Denture (set)', departmentId: 'prostho', fee: 6000 },
  { code: 'RPD', name: 'Removable Partial Denture', departmentId: 'prostho', fee: 2000 },
  { code: 'PFM', name: 'Crown – PFM', departmentId: 'prostho', fee: 3500, perTooth: true },
  { code: 'OREC', name: 'Ortho Records & Models', departmentId: 'ortho', fee: 500 },
  { code: 'FOA', name: 'Fixed Ortho Appliance (per arch)', departmentId: 'ortho', fee: 15000 },
  { code: 'PULP', name: 'Pulpotomy', departmentId: 'pedo', fee: 800, perTooth: true },
  { code: 'FLU', name: 'Fluoride Application', departmentId: 'pedo', fee: 300 },
  { code: 'PFS', name: 'Pit & Fissure Sealant', departmentId: 'phd', fee: 400, perTooth: true },
];

export const COMMON_MEDICINES = [
  { name: 'Amoxicillin 500 mg', dose: '1 cap', frequency: 'TDS', duration: '5 days' },
  { name: 'Ibuprofen 400 mg', dose: '1 tab', frequency: 'TDS after food', duration: '3 days' },
  { name: 'Paracetamol 650 mg', dose: '1 tab', frequency: 'SOS', duration: '3 days' },
  { name: 'Metronidazole 400 mg', dose: '1 tab', frequency: 'TDS', duration: '5 days' },
  { name: 'Pantoprazole 40 mg', dose: '1 tab', frequency: 'OD before food', duration: '5 days' },
  { name: 'Chlorhexidine 0.2% mouthwash', dose: '10 ml', frequency: 'BD', duration: '14 days' },
  { name: 'Aceclofenac + Paracetamol', dose: '1 tab', frequency: 'BD after food', duration: '3 days' },
];

/* ---------- Phase 2 master data ---------- */

/** 30-minute appointment slots, 09:00 to 16:30. */
export const TIME_SLOTS = Array.from({ length: 16 }, (_, i) => {
  const mins = 9 * 60 + i * 30;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
});

export const CONSENT_TEMPLATES: { id: string; title: string; body: string }[] = [
  {
    id: 'general',
    title: 'General treatment consent',
    body:
      'I consent to dental examination, investigations (including X-rays) and treatment at this teaching hospital. ' +
      'I understand that treatment may be carried out by interns and postgraduate students under the supervision of qualified faculty, ' +
      'and that my records may be used for teaching and research without revealing my identity.',
  },
  {
    id: 'extraction',
    title: 'Tooth extraction',
    body:
      'The procedure, alternatives and risks have been explained to me, including pain, swelling, bleeding, infection, dry socket, ' +
      'damage to adjacent teeth or restorations, numbness of lip/tongue (usually temporary), and the possibility of root fragments ' +
      'remaining or needing surgical removal. I consent to extraction under local anaesthesia.',
  },
  {
    id: 'rct',
    title: 'Root canal treatment',
    body:
      'Root canal treatment has been explained to me, including the need for multiple visits, the possibility of instrument separation, ' +
      'perforation, persistent infection, tooth fracture and the need for a crown afterwards. I understand that success cannot be guaranteed ' +
      'and that extraction may become necessary.',
  },
  {
    id: 'surgery',
    title: 'Minor oral surgery',
    body:
      'The surgical procedure, anaesthesia, expected post-operative course and risks (pain, swelling, bleeding, infection, nerve injury, ' +
      'sinus involvement, delayed healing) have been explained. I agree to follow post-operative instructions and attend review visits.',
  },
  {
    id: 'photo',
    title: 'Clinical photographs & teaching',
    body:
      'I consent to clinical photographs, models and radiographs being taken and used for my treatment records, student teaching, ' +
      'case presentations and publications, with my identity kept confidential.',
  },
];

export const defaultMasters = (): Masters => ({
  lists: {},
  builtIn: {},
  fields: [],
  medicines: COMMON_MEDICINES.map((m) => ({ ...m })),
  consentForms: CONSENT_TEMPLATES.map((t) => ({ ...t })),
});

export const DEFAULT_RX_TEMPLATES = [
  {
    id: 'rx-ext',
    name: 'Post-extraction',
    departmentId: 'oms' as const,
    medicines: [
      { name: 'Amoxicillin 500 mg', dose: '1 cap', frequency: 'TDS', duration: '5 days' },
      { name: 'Aceclofenac + Paracetamol', dose: '1 tab', frequency: 'BD after food', duration: '3 days' },
      { name: 'Pantoprazole 40 mg', dose: '1 tab', frequency: 'OD before food', duration: '5 days' },
    ],
    advice: 'Bite on gauze for 45 min. Cold, soft diet for 24 hrs. No spitting, rinsing or smoking for 24 hrs.',
  },
  {
    id: 'rx-rct',
    name: 'RCT – pain relief',
    departmentId: 'endo' as const,
    medicines: [{ name: 'Ibuprofen 400 mg', dose: '1 tab', frequency: 'TDS after food', duration: '3 days' }],
    advice: 'Avoid chewing hard food on the treated side until the crown is placed.',
  },
  {
    id: 'rx-perio',
    name: 'Gingivitis / scaling',
    departmentId: 'perio' as const,
    medicines: [{ name: 'Chlorhexidine 0.2% mouthwash', dose: '10 ml', frequency: 'BD', duration: '14 days' }],
    advice: 'Brush twice daily (modified Bass technique). Use interdental brush.',
  },
  {
    id: 'rx-pedo',
    name: 'Child – mild pain',
    departmentId: 'pedo' as const,
    medicines: [{ name: 'Paracetamol syrup 250 mg/5 ml', dose: '5 ml', frequency: 'SOS', duration: '3 days' }],
    advice: 'Reduce sugary snacks. Parent-supervised brushing twice daily.',
  },
];

/** Shown on printed receipts, prescriptions and consent forms. Replace with the institution's details. */
export const HOSPITAL = { name: 'Dental College & Hospital', tagline: 'Teaching hospital · Out-patient department' };

export const SMS_TEMPLATES_SEED = [
  { id: 't-appt', kind: 'appointment' as const, name: 'Appointment reminder', body: 'Dear {name}, reminder of your appointment at {hospital}, {dept} on {date} at {time}. Please bring your OPD card.' },
  { id: 't-fu', kind: 'follow_up' as const, name: 'Follow-up due', body: 'Dear {name}, your follow-up visit at {hospital} ({dept}) is due on {date}. Call us to book a time.' },
  { id: 't-pay', kind: 'payment' as const, name: 'Payment due', body: 'Dear {name}, an amount of {amount} is pending on your account at {hospital}. Please clear it at your next visit.' },
  { id: 't-welcome', kind: 'welcome' as const, name: 'Welcome', body: 'Welcome to {hospital}, {name}. Your patient ID is {id}. Keep it for all future visits.' },
  { id: 't-camp', kind: 'campaign' as const, name: 'Camp invitation', body: 'Free dental check-up camp by {hospital}: {campaign}, {date} at {place}. All are welcome.' },
];
