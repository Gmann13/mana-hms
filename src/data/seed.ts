/**
 * Demo data, generated relative to "today" so the prototype always feels current.
 * Deterministic: the same date produces the same data.
 */
import { addDays, dayKey, makePatientId } from '@/lib/format';
import { CONSENT_TEMPLATES, DEFAULT_RX_TEMPLATES, HOSPITAL, PROCEDURES, SEED_USERS as USERS, SMS_TEMPLATES_SEED, TIME_SLOTS, deptById } from './master';
import type {
  BuiltInDepartmentId,
  AccessEntry,
  Appointment,
  Attachment,
  Campaign,
  Consent,
  InventoryItem,
  Message,
  DepartmentId,
  Gender,
  Medicine,
  Patient,
  Payment,
  PlanItem,
  ProcedureLine,
  RxTemplate,
  SmsTemplate,
  StockMove,
  TreatmentPlan,
  User,
  Visit,
  VisitStatus,
} from './types';

let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const proc = (code: string, tooth?: string): ProcedureLine => {
  const p = PROCEDURES.find((x) => x.code === code)!;
  return { code, name: p.name, tooth, fee: p.fee };
};
const med = (name: string, dose: string, frequency: string, duration: string): Medicine => ({ name, dose, frequency, duration });

interface Template {
  complaint: string;
  notes: string;
  observations: string;
  investigations: string;
  diagnosis: string;
  treatment: string;
  procedures: ProcedureLine[];
  medicines: Medicine[];
  advice: string;
  followUpDays?: number;
}

const TEMPLATES: Record<Exclude<BuiltInDepartmentId, 'opd' | 'omr'>, Template[]> = {
  endo: [
    {
      complaint: 'Pain in lower right back tooth since 1 week',
      notes: 'Pain aggravated on hot and cold, lingering for >30 seconds. Disturbs sleep.',
      observations: 'Deep occlusal caries wrt 26, tender on percussion.',
      investigations: 'IOPA wrt 26',
      diagnosis: 'Symptomatic irreversible pulpitis wrt 26',
      treatment: 'RCT initiated – access opening, working length determination, BMP.',
      procedures: [proc('IOPA', '26'), proc('RCT-P', '26')],
      medicines: [med('Ibuprofen 400 mg', '1 tab', 'TDS after food', '3 days')],
      advice: 'Avoid chewing on right side. Crown recommended after RCT.',
      followUpDays: 7,
    },
    {
      complaint: 'Food lodgement in upper left tooth',
      notes: 'No history of spontaneous pain.',
      observations: 'Proximal caries wrt 46, vital on pulp testing.',
      investigations: 'IOPA wrt 46',
      diagnosis: 'Dentinal caries wrt 46',
      treatment: 'Composite restoration done.',
      procedures: [proc('COMP', '46')],
      medicines: [],
      advice: 'Floss daily.',
    },
  ],
  perio: [
    {
      complaint: 'Bleeding gums while brushing',
      notes: 'Bleeding since 2 months. Brushes once daily, horizontal technique.',
      observations: 'Generalised gingival inflammation, calculus ++, BOP present.',
      investigations: 'Periodontal charting',
      diagnosis: 'Chronic generalised gingivitis',
      treatment: 'Full mouth scaling and polishing done.',
      procedures: [proc('SCL')],
      medicines: [med('Chlorhexidine 0.2% mouthwash', '10 ml', 'BD', '14 days')],
      advice: 'Modified Bass brushing technique demonstrated.',
      followUpDays: 14,
    },
    {
      complaint: 'Loose teeth in lower front region',
      notes: 'Known diabetic, on metformin.',
      observations: 'Grade I mobility wrt 31, 21. Pocket depth 5–6 mm.',
      investigations: 'OPG, FBS/PPBS',
      diagnosis: 'Chronic generalised periodontitis',
      treatment: 'Phase I therapy – scaling, root planing in quadrant 3, 4.',
      procedures: [proc('SCL'), proc('CUR')],
      medicines: [med('Metronidazole 400 mg', '1 tab', 'TDS', '5 days')],
      advice: 'Control blood sugar. Review after 4 weeks for re-evaluation.',
      followUpDays: 28,
    },
  ],
  oms: [
    {
      complaint: 'Pain and swelling in lower left back region',
      notes: 'Difficulty in mouth opening for 3 days.',
      observations: 'Partially erupted 38, pericoronal flap inflamed.',
      investigations: 'OPG',
      diagnosis: 'Mesioangular impaction wrt 38 with pericoronitis',
      treatment: 'Surgical extraction of 38 under LA. Sutures placed.',
      procedures: [proc('OPG'), proc('SEXT', '38')],
      medicines: [
        med('Amoxicillin 500 mg', '1 cap', 'TDS', '5 days'),
        med('Aceclofenac + Paracetamol', '1 tab', 'BD after food', '3 days'),
      ],
      advice: 'Cold packs for 24 hrs. Soft diet. Suture removal after 7 days.',
      followUpDays: 7,
    },
    {
      complaint: 'Broken tooth in upper right region',
      notes: 'Tooth fractured while eating.',
      observations: 'Root stumps wrt 16.',
      investigations: 'IOPA wrt 16',
      diagnosis: 'Root stumps wrt 16',
      treatment: 'Extraction of 16 under LA.',
      procedures: [proc('EXT', '16')],
      medicines: [med('Paracetamol 650 mg', '1 tab', 'SOS', '3 days')],
      advice: 'Bite on gauze for 45 min. No spitting for 24 hrs.',
    },
  ],
  prostho: [
    {
      complaint: 'Missing teeth, difficulty in chewing',
      notes: 'Teeth extracted 1 year ago.',
      observations: 'Partially edentulous; missing 36, 26. Ridges well formed.',
      investigations: 'OPG',
      diagnosis: 'Kennedy class III partially edentulous mandibular arch',
      treatment: 'Primary impressions made for RPD.',
      procedures: [proc('RPD')],
      medicines: [],
      advice: 'Next appointment for jaw relation.',
      followUpDays: 5,
    },
  ],
  ortho: [
    {
      complaint: 'Forwardly placed upper front teeth',
      notes: 'Patient concerned about appearance.',
      observations: 'Class II div 1 malocclusion, overjet 7 mm.',
      investigations: 'Lateral ceph, OPG, study models',
      diagnosis: 'Angle class II div 1 malocclusion',
      treatment: 'Ortho records taken.',
      procedures: [proc('OREC')],
      medicines: [],
      advice: 'Treatment plan discussion on next visit.',
      followUpDays: 10,
    },
  ],
  pedo: [
    {
      complaint: 'Child complains of pain in lower back tooth',
      notes: 'Pain while eating sweets.',
      observations: 'Deep caries wrt 74, no abscess.',
      investigations: 'IOPA wrt 74',
      diagnosis: 'Reversible pulpitis wrt 74',
      treatment: 'Pulpotomy done wrt 74. Fluoride application.',
      procedures: [proc('PULP', '74'), proc('FLU')],
      medicines: [],
      advice: 'Reduce sugar intake. Stainless steel crown planned.',
      followUpDays: 7,
    },
  ],
  phd: [
    {
      complaint: 'Routine check-up',
      notes: 'School screening referral.',
      observations: 'Deep pits and fissures on permanent molars.',
      investigations: '—',
      diagnosis: 'Caries-susceptible pits and fissures',
      treatment: 'Pit and fissure sealants placed wrt 36, 26.',
      procedures: [proc('PFS', '36'), proc('PFS', '26')],
      medicines: [],
      advice: 'Brush twice daily with fluoridated toothpaste.',
    },
  ],
  opath: [
    {
      complaint: 'White patch on inner cheek',
      notes: 'Tobacco chewer for 10 years.',
      observations: 'Non-scrapable white patch 2×1 cm on left buccal mucosa.',
      investigations: 'Incisional biopsy',
      diagnosis: 'Leukoplakia, left buccal mucosa (provisional)',
      treatment: 'Incisional biopsy done, specimen sent for HPE.',
      procedures: [proc('BIOP')],
      medicines: [],
      advice: 'Stop tobacco. Tobacco cessation counselling given.',
      followUpDays: 7,
    },
  ],
};

const OPD_REASON: Record<keyof typeof TEMPLATES, string> = {
  endo: 'Toothache / caries',
  perio: 'Gum problem',
  oms: 'Extraction / swelling',
  prostho: 'Missing teeth',
  ortho: 'Irregular teeth',
  pedo: 'Child dental problem',
  phd: 'Routine check-up',
  opath: 'Mucosal lesion',
};

const PEOPLE: [string, Gender, number][] = [
  ['Aarav Sharma', 'Male', 34],
  ['Diya Patel', 'Female', 27],
  ['Mohammed Irfan', 'Male', 45],
  ['Sunita Deshmukh', 'Female', 52],
  ['Vihaan Kapoor', 'Male', 9],
  ['Pooja Kulkarni', 'Female', 31],
  ['Rajesh Yadav', 'Male', 58],
  ['Anjali Mishra', 'Female', 23],
  ['Siddharth Jain', 'Male', 29],
  ['Fatima Shaikh', 'Female', 40],
  ['Harish Gowda', 'Male', 63],
  ['Neelam Chauhan', 'Female', 36],
  ['Arjun Thakur', 'Male', 12],
  ['Lakshmi Narayan', 'Female', 67],
  ['Manish Agarwal', 'Male', 41],
  ['Ritu Bansal', 'Female', 19],
  ['Imran Qureshi', 'Male', 38],
  ['Kavya Sinha', 'Female', 8],
  ['Deepak Pawar', 'Male', 49],
  ['Shreya Ghosh', 'Female', 26],
  ['Ganesh Iyer', 'Male', 55],
  ['Meenakshi Rao', 'Female', 44],
];

const CONDITIONS = [[], [], ['Diabetes'], ['Hypertension'], [], ['Diabetes', 'Hypertension'], ['Asthma'], [], ['Thyroid disorder']];

const INTERNS = USERS.filter((u) => u.role === 'intern');
const pgFor = (d: DepartmentId) => USERS.find((u) => u.role === 'pg' && u.departments.includes(d))!;
const facFor = (d: DepartmentId) => USERS.find((u) => (u.role === 'hod' || u.role === 'faculty') && u.departments.includes(d))!;

let NOW = new Date();

/** A time on the given day, never later than a few minutes ago. */
function at(day: Date, hour: number, min: number) {
  const d = new Date(day);
  d.setHours(hour, min, 0, 0);
  return new Date(Math.min(d.getTime(), NOW.getTime() - 20 * 60000)).toISOString();
}

function signOff(v: Visit, status: VisitStatus, now: Date) {
  const base = new Date(v.date).getTime();
  const plus = (mins: number) => new Date(Math.min(base + mins * 60000, now.getTime())).toISOString();
  const pg = pgFor(v.departmentId);
  const fac = facFor(v.departmentId);
  if (status === 'pending_approval' || status === 'approved') {
    v.verifiedBy = pg.id;
    v.verifiedAt = plus(40);
    v.history.push({ action: 'verified', by: pg.id, at: v.verifiedAt });
  }
  if (status === 'approved') {
    v.approvedBy = fac.id;
    v.approvedAt = plus(120);
    v.history.push({ action: 'approved', by: fac.id, at: v.approvedAt });
  }
  if (status === 'returned') {
    v.history.push({
      action: 'returned',
      by: pg.id,
      at: plus(30),
      comment: 'Please add tooth number to the diagnosis and record vitals.',
    });
  }
  v.status = status;
}

export function buildSeed(now = new Date()) {
  seed = 42;
  NOW = now;
  const patients: Patient[] = [];
  const visits: Visit[] = [];
  const depts = Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[];
  let visitNo = 1;

  // Registration offsets in days ago; the first few are today.
  const offsets = [0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 17, 18, 20, 21];

  PEOPLE.forEach(([name, gender, age], i) => {
    const daysAgo = offsets[i];
    const regDay = addDays(now, -daysAgo);
    const regAt = at(regDay, 9 + (i % 4), 5 + ((i * 7) % 50));
    const adultDepts = depts.filter((d) => d !== 'pedo');
    const targetDept: keyof typeof TEMPLATES = age < 14 ? 'pedo' : adultDepts[i % adultDepts.length];

    const intern = INTERNS[i % INTERNS.length];
    const id = makePatientId(regDay, patients.map((p) => p.id));
    const dob = dayKey(new Date(regDay.getFullYear() - age, (i * 5) % 12, 1 + ((i * 3) % 27)));

    patients.push({
      id,
      name,
      mobile: '9' + String(800000000 + Math.floor(rand() * 199999999)).slice(0, 9),
      email: i % 3 === 0 ? name.toLowerCase().replace(/\s+/g, '.') + '@example.com' : undefined,
      dob,
      age,
      gender,
      bloodGroup: pick(['A+', 'B+', 'O+', 'AB+', 'O-', undefined]),
      address: pick(['Shivaji Nagar, Pune', 'Kothrud, Pune', 'Hadapsar, Pune', 'Aundh, Pune', 'Wakad, Pune']),
      departmentId: daysAgo === 0 ? 'opd' : targetDept,
      medicalConditions: age < 14 ? [] : pick(CONDITIONS),
      allergies: i % 7 === 0 ? 'Penicillin' : undefined,
      preferredLanguage: pick(['English', 'Hindi', 'Marathi']),
      contactPreference: pick(['SMS', 'WhatsApp', 'Call'] as const),
      consentGiven: true,
      consentAt: regAt,
      registeredAt: regAt,
      registeredBy: intern.id,
      assignedTo: [intern.id],
    });

    // 1) OPD screening on registration day
    const opd: Visit = {
      id: 'V' + String(visitNo++).padStart(5, '0'),
      patientId: id,
      date: new Date(new Date(regAt).getTime() + 15 * 60000).toISOString(),
      departmentId: 'opd',
      visitType: 'OPD Checkup',
      doctorId: intern.id,
      chiefComplaint: OPD_REASON[targetDept],
      clinicalNotes: 'Patient reported to OPD. Basic oral examination done.',
      observations: 'Oral hygiene: ' + pick(['Fair', 'Poor', 'Good']) + '.',
      investigations: '',
      diagnosis: 'Provisional – ' + OPD_REASON[targetDept].toLowerCase(),
      treatment: 'Screening done, referred to department.',
      procedures: [proc('REG'), proc('CONS')],
      medicines: [],
      vitals: { bp: pick(['120/80', '130/86', '118/76', '142/90']), pulse: String(70 + Math.floor(rand() * 20)) },
      advice: '',
      remarks: '',
      referredBy: '',
      referredTo: [targetDept],
      status: 'pending_verification',
      history: [],
    };
    opd.history.push({ action: 'created', by: intern.id, at: opd.date });
    signOff(opd, daysAgo === 0 ? (i === 2 ? 'pending_approval' : 'pending_verification') : 'approved', now);
    visits.push(opd);

    if (daysAgo === 0) return;

    // 2) Department treatment visit, 0-1 days after OPD
    const tDay = addDays(regDay, Math.min(daysAgo, i % 2));
    const t = TEMPLATES[targetDept][i % TEMPLATES[targetDept].length];
    const tDaysAgo = Math.round((now.getTime() - tDay.getTime()) / 86400000);
    const treater = intern; // each patient is followed by one intern
    const dv: Visit = {
      id: 'V' + String(visitNo++).padStart(5, '0'),
      patientId: id,
      date: at(tDay, 11 + (i % 5), (i * 11) % 60),
      departmentId: targetDept,
      visitType: 'Treatment',
      doctorId: treater.id,
      chiefComplaint: t.complaint,
      clinicalNotes: t.notes,
      observations: t.observations,
      investigations: t.investigations,
      diagnosis: t.diagnosis,
      treatment: t.treatment,
      procedures: t.procedures,
      medicines: t.medicines,
      vitals: { bp: pick(['120/80', '126/84', '110/70']), pulse: String(68 + Math.floor(rand() * 18)), bloodSugar: i % 4 === 0 ? '146' : undefined },
      advice: t.advice,
      remarks: '',
      referredBy: 'OPD',
      referredTo: [],
      followUpDate: t.followUpDays ? dayKey(addDays(tDay, t.followUpDays)) : undefined,
      status: 'pending_verification',
      history: [],
    };
    dv.history.push({ action: 'created', by: treater.id, at: dv.date });
    const recent: VisitStatus[] = ['pending_verification', 'pending_approval', 'returned', 'approved'];
    signOff(dv, tDaysAgo <= 7 ? recent[i % recent.length] : 'approved', now);
    visits.push(dv);

    // 3) Older patients come back for a follow-up in the last few days, so
    //    every department has records waiting for sign-off in the demo.
    if (daysAgo < 8) return;
    const fDay = addDays(now, -(i % 3));
    const fuBy = intern;
    const fu: Visit = {
      ...dv,
      id: 'V' + String(visitNo++).padStart(5, '0'),
      date: at(fDay, 9 + (i % 6), (i * 13) % 60),
      visitType: 'Follow-up',
      doctorId: fuBy.id,
      chiefComplaint: 'Review after treatment',
      clinicalNotes: 'Patient reports reduced discomfort.',
      observations: 'Healing satisfactory.',
      investigations: '',
      treatment: 'Review done. ' + (t.followUpDays ? 'Next stage of treatment planned.' : 'No further treatment needed.'),
      procedures: [proc('CONS')],
      medicines: [],
      vitals: { bp: pick(['120/80', '124/82', '116/74']), pulse: String(70 + Math.floor(rand() * 14)) },
      followUpDate: t.followUpDays ? dayKey(addDays(fDay, t.followUpDays)) : undefined,
      verifiedBy: undefined,
      verifiedAt: undefined,
      approvedBy: undefined,
      approvedAt: undefined,
      history: [],
    };
    fu.history.push({ action: 'created', by: fuBy.id, at: fu.date });
    const pendingCycle: VisitStatus[] = ['pending_verification', 'pending_approval', 'returned'];
    signOff(fu, pendingCycle[i % 3], now);
    visits.push(fu);
  });

  const p2 = buildPhase2(patients, visits, now);
  return { patients, visits, ...p2, ...buildPhase3(patients, visits, p2.appointments, p2.payments, now), accessLog: [] as AccessEntry[] };
}

const SAMPLE_SIGNATURE = {
  width: 300,
  height: 120,
  paths: ['M20 80 C 40 20, 60 110, 80 60 S 120 20, 140 70 S 180 100, 200 50 L 240 60', 'M150 95 L 270 92'],
};

const PLAN_TEMPLATES: Partial<Record<DepartmentId, [string, string | undefined, PlanItem['status']][]>> = {
  endo: [['RCT-P', '26', 'in_progress'], ['PFM', '26', 'planned']],
  perio: [['SCL', undefined, 'done'], ['CUR', undefined, 'planned'], ['FLAP', undefined, 'planned']],
  oms: [['SEXT', '38', 'done'], ['EXT', '28', 'planned']],
  prostho: [['RPD', undefined, 'in_progress']],
  ortho: [['OREC', undefined, 'done'], ['FOA', undefined, 'planned'], ['FOA', undefined, 'planned']],
  pedo: [['PULP', '74', 'done'], ['FLU', undefined, 'planned']],
};

/** Appointments, payments, treatment plans, consents for the demo. */
function buildPhase2(patients: Patient[], visits: Visit[], now: Date) {
  const today = dayKey(now);
  const appointments: Appointment[] = [];
  const payments: Payment[] = [];
  const plans: TreatmentPlan[] = [];
  const consents: Consent[] = [];
  let a = 1;
  let r = 1;
  const slot = (n: number) => TIME_SLOTS[n % TIME_SLOTS.length];

  patients.forEach((p, i) => {
    const own = p.assignedTo[0];
    const pv = visits.filter((v) => v.patientId === p.id).sort((x, y) => x.date.localeCompare(y.date));
    const dept = pv[pv.length - 1].departmentId;

    // Booked follow-ups (future) from the latest visit
    const last = pv[pv.length - 1];
    // Every other follow-up is already booked; the rest show under "Follow-ups to book".
    if (last.followUpDate && last.followUpDate >= today && i % 2 === 0) {
      appointments.push({
        id: 'A' + String(a++).padStart(5, '0'),
        patientId: p.id,
        departmentId: last.departmentId,
        date: last.followUpDate,
        time: slot(i + 2),
        clinicianId: own,
        purpose: 'Follow-up: ' + (last.diagnosis || last.chiefComplaint),
        status: 'scheduled',
        fromVisitId: last.id,
        createdBy: own,
        createdAt: last.date,
      });
    }
    // Today's schedule for some patients
    if (i % 2 === 1 && dept !== 'opd') {
      const st = (['scheduled', 'checked_in', 'scheduled', 'completed', 'no_show'] as const)[Math.floor(i / 2) % 5];
      appointments.push({
        id: 'A' + String(a++).padStart(5, '0'),
        patientId: p.id,
        departmentId: dept,
        date: today,
        time: slot(i),
        clinicianId: own,
        purpose: 'Continue treatment',
        status: st === 'no_show' && Number(slot(i).slice(0, 2)) >= now.getHours() ? 'scheduled' : st,
        createdBy: own,
        createdAt: addDays(now, -3).toISOString(),
      });
    }

    // Tomorrow's bookings, so reminders have something to send
    if (i % 4 === 0 && dept !== 'opd') {
      appointments.push({
        id: 'A' + String(a++).padStart(5, '0'),
        patientId: p.id,
        departmentId: dept,
        date: dayKey(addDays(now, 1)),
        time: slot(i + 5),
        clinicianId: own,
        purpose: 'Continue treatment',
        status: 'scheduled',
        createdBy: own,
        createdAt: addDays(now, -2).toISOString(),
      });
    }

    // Payments: older visits paid; every 5th patient has a pending balance.
    const charged = pv.filter((v) => dayKey(v.date) !== today).reduce((s, v) => s + v.procedures.reduce((t, x) => t + x.fee, 0), 0);
    if (charged > 0) {
      const partial = i % 5 === 0;
      const conc = i % 7 === 3 ? Math.round(charged * 0.1) : 0;
      payments.push({
        id: 'P' + String(r).padStart(5, '0'),
        receiptNo: 'R' + String(r++).padStart(5, '0'),
        patientId: p.id,
        amount: partial ? Math.round((charged - conc) * 0.5) : charged - conc,
        concession: conc,
        concessionReason: conc ? 'Senior citizen' : undefined,
        mode: (['Cash', 'UPI', 'UPI', 'Card'] as const)[i % 4],
        reference: i % 4 === 1 || i % 4 === 2 ? 'UPI' + (482910 + i * 77) : undefined,
        at: new Date(new Date(pv[pv.length - 1].date).getTime() + 30 * 60000).toISOString(),
        receivedBy: own,
      });
    }

    // Treatment plans
    const tpl = PLAN_TEMPLATES[dept];
    if (tpl && i % 2 === 0) {
      plans.push({
        id: 'T' + String(plans.length + 1).padStart(4, '0'),
        patientId: p.id,
        title: 'Treatment plan',
        items: tpl.map(([code, tooth, status]) => {
          const pr = PROCEDURES.find((x) => x.code === code)!;
          return { code, name: pr.name, tooth, fee: pr.fee, departmentId: pr.departmentId, status };
        }),
        createdBy: own,
        createdAt: pv[0].date,
      });
    }

    // General consent signed at registration
    const g = CONSENT_TEMPLATES[0];
    consents.push({
      id: 'C' + String(i + 1).padStart(5, '0'),
      patientId: p.id,
      templateId: g.id,
      title: g.title,
      procedure: 'Examination and treatment',
      body: g.body,
      language: p.preferredLanguage ?? 'English',
      signerName: p.age < 18 ? 'Parent of ' + p.name : p.name,
      relation: p.age < 18 ? 'Parent' : 'Self',
      signature: SAMPLE_SIGNATURE,
      witnessId: own,
      signedAt: p.registeredAt,
    });
  });

  return {
    appointments,
    payments,
    plans,
    consents,
    attachments: [] as Attachment[],
    rxTemplates: DEFAULT_RX_TEMPLATES.map((t) => ({ ...t, medicines: t.medicines.map((m) => ({ ...m })) })) as RxTemplate[],
    procedures: PROCEDURES.map((p) => ({ ...p })),
  };
}

/* ---------- Phase 3: accounts, inventory, campaigns, messages ---------- */

function buildPhase3(patients: Patient[], visits: Visit[], appointments: Appointment[], payments: Payment[], now: Date) {
  const today = dayKey(now);
  const ago = (d: number, h = 10) => {
    const x = addDays(now, -d);
    x.setHours(h, 0, 0, 0);
    return new Date(Math.min(x.getTime(), now.getTime() - 30 * 60000)).toISOString();
  };

  const users: User[] = USERS.map((u, i) => ({
    ...u,
    mobile: '98' + String(22001100 + i * 7919).slice(0, 8),
    email: u.name.toLowerCase().replace(/^dr\.\s*/, '').replace(/\s+/g, '.') + '@college.example',
    batch: u.role === 'intern' ? 'Intern 2026' : u.role === 'pg' ? u.title.split(',')[0].replace('PG · ', '') : undefined,
    createdAt: ago(120 - i),
  }));

  // [name, category, unit, stock, reorder, cost, location, expiryInDays?]
  const ITEMS: [string, InventoryItem['category'], string, number, number, number, InventoryItem['location'], number?][] = [
    ['Lignocaine 2% + Adrenaline (cartridge)', 'Medicine', 'cartridge', 420, 200, 18, 'Central store', 210],
    ['Amoxicillin 500 mg', 'Medicine', 'strip', 38, 50, 42, 'Central store', 140],
    ['Ibuprofen 400 mg', 'Medicine', 'strip', 120, 40, 12, 'Central store', 300],
    ['Paracetamol 650 mg', 'Medicine', 'strip', 95, 40, 15, 'Central store', 45],
    ['Metronidazole 400 mg', 'Medicine', 'strip', 22, 30, 10, 'Central store', 400],
    ['Chlorhexidine 0.2% mouthwash', 'Medicine', 'bottle', 64, 30, 85, 'Central store', -5],
    ['Nitrile gloves (M)', 'Consumable', 'box', 18, 40, 320, 'Central store'],
    ['Face masks 3-ply', 'Consumable', 'box', 75, 30, 150, 'Central store'],
    ['Cotton rolls', 'Consumable', 'pack', 140, 60, 55, 'Central store'],
    ['GIC restorative kit', 'Consumable', 'kit', 9, 10, 1450, 'endo', 330],
    ['Composite syringe A2', 'Consumable', 'syringe', 26, 15, 980, 'endo', 520],
    ['Gutta-percha points F2', 'Consumable', 'box', 31, 12, 240, 'endo'],
    ['K-files 25 mm (assorted)', 'Instrument', 'pack', 14, 10, 410, 'endo'],
    ['Alginate impression material', 'Consumable', 'pack', 6, 12, 380, 'prostho', 25],
    ['Black silk suture 3-0', 'Consumable', 'box', 40, 20, 620, 'oms', 600],
    ['Dental needles 26G', 'Consumable', 'box', 33, 15, 260, 'Central store', 700],
    ['IOPA X-ray films', 'Consumable', 'pack', 12, 10, 1150, 'omr', 50],
    ['Extraction forceps set', 'Instrument', 'set', 24, 10, 6800, 'oms'],
    ['Air-rotor handpiece', 'Instrument', 'piece', 7, 8, 9500, 'Central store'],
    ['Ultrasonic scaler tips', 'Instrument', 'piece', 18, 10, 750, 'perio'],
    ['Autoclave (class B)', 'Equipment', 'unit', 3, 1, 285000, 'Central store'],
    ['Dental chair unit', 'Equipment', 'unit', 46, 0, 210000, 'Central store'],
  ];
  const inventory: InventoryItem[] = ITEMS.map(([name, category, unit, stock, reorderLevel, unitCost, location, exp], i) => ({
    id: 'I' + String(i + 1).padStart(4, '0'),
    name,
    category,
    unit,
    stock,
    reorderLevel,
    unitCost,
    location,
    batch: category === 'Medicine' || category === 'Consumable' ? 'B' + (24100 + i * 37) : undefined,
    expiry: exp !== undefined ? dayKey(addDays(now, exp)) : undefined,
    supplier: ['Prime Dental Supplies', 'Medisure Distributors', 'Unident India'][i % 3],
  }));
  const admin = 'u-admin';
  const stockMoves: StockMove[] = [];
  inventory.slice(0, 18).forEach((it, i) => {
    stockMoves.push({ id: 'M' + String(stockMoves.length + 1).padStart(5, '0'), itemId: it.id, type: 'in', qty: Math.max(10, it.reorderLevel * 2), note: 'Purchase · ' + it.supplier, by: admin, at: ago(20 + (i % 6)) });
    if (it.category !== 'Equipment')
      stockMoves.push({
        id: 'M' + String(stockMoves.length + 1).padStart(5, '0'),
        itemId: it.id,
        type: 'out',
        qty: Math.max(2, Math.round(it.reorderLevel / 3)),
        departmentId: it.location === 'Central store' ? (['oms', 'endo', 'perio', 'opd'] as const)[i % 4] : it.location,
        note: 'Issued to department',
        by: admin,
        at: ago(i % 7, 11),
      });
  });

  const campaigns: Campaign[] = [
    {
      id: 'c1', name: 'School screening – ZP School, Hadapsar', type: 'School screening', status: 'completed',
      startDate: dayKey(addDays(now, -22)), endDate: dayKey(addDays(now, -21)), location: 'ZP Primary School, Hadapsar',
      departmentId: 'pedo', budget: 8000, target: 150, screened: 142, createdBy: admin,
      notes: '38 children referred for treatment; fluoride varnish applied to 96.',
      message: 'Free dental check-up camp by {hospital}: {campaign}, {date} at {place}. All are welcome.',
    },
    {
      id: 'c2', name: 'Rural dental camp – Mulshi', type: 'Dental camp', status: 'active',
      startDate: dayKey(addDays(now, -1)), endDate: dayKey(addDays(now, 1)), location: 'Gram Panchayat Hall, Mulshi',
      departmentId: 'phd', budget: 25000, target: 300, screened: 86, createdBy: admin,
      message: 'Free dental check-up camp by {hospital}: {campaign}, {date} at {place}. All are welcome.',
    },
    {
      id: 'c3', name: 'Oral cancer awareness week', type: 'Awareness', status: 'scheduled',
      startDate: dayKey(addDays(now, 7)), endDate: dayKey(addDays(now, 13)), location: 'College OPD & nearby colleges',
      departmentId: 'omr', budget: 12000, target: 1000, screened: 0, createdBy: admin,
      message: 'Oral cancer awareness week at {hospital} from {date}. Free mouth screening for tobacco users.',
    },
    {
      id: 'c4', name: '6-month recall – Periodontics', type: 'Recall', status: 'draft',
      startDate: today, endDate: dayKey(addDays(now, 30)), location: 'Periodontics OPD',
      departmentId: 'perio', recallMonths: 6, budget: 0, target: 0, screened: 0, createdBy: admin,
      message: 'Dear {name}, it has been a while since your gum treatment at {hospital}. Book your free review: call the Periodontics OPD.',
    },
  ];
  // Patients registered around the school camp came from it
  patients.forEach((p) => {
    p.source = p.age < 14 ? 'c1' : Number(p.id.slice(8)) === 2 ? 'referral' : 'walk-in';
  });

  const smsTemplates: SmsTemplate[] = SMS_TEMPLATES_SEED.map((t) => ({ ...t }));
  const messages: Message[] = [];
  const push = (m: Omit<Message, 'id' | 'channel' | 'status'> & { status?: Message['status'] }, p?: Patient) =>
    messages.push({
      id: 'S' + String(messages.length + 1).padStart(5, '0'),
      channel: p?.contactPreference === 'WhatsApp' ? 'WhatsApp' : 'SMS',
      status: m.status ?? (messages.length % 13 === 5 ? 'failed' : 'delivered'),
      ...m,
    });
  const fill = (b: string, v: Record<string, string>) => b.replace(/\{(\w+)\}/g, (x, k) => (k === 'hospital' ? HOSPITAL.name : (v[k] ?? x)));
  const tpl = (k: string) => SMS_TEMPLATES_SEED.find((t) => t.kind === k)!.body;
  const pById = (id: string) => patients.find((p) => p.id === id)!;

  appointments
    .filter((a) => a.date >= today && a.status !== 'cancelled')
    .forEach((a) => {
      const p = pById(a.patientId);
      push({ patientId: p.id, to: p.mobile, kind: 'appointment', createdAt: ago(1, 18), by: admin,
        body: fill(tpl('appointment'), { name: p.name.split(' ')[0], dept: deptById(a.departmentId).name, date: a.date.split('-').reverse().join('/'), time: a.time }) }, p);
    });
  patients.filter((p) => dayKey(p.registeredAt) >= dayKey(addDays(now, -6))).forEach((p) =>
    push({ patientId: p.id, to: p.mobile, kind: 'welcome', createdAt: p.registeredAt, by: p.registeredBy, body: fill(tpl('welcome'), { name: p.name.split(' ')[0], id: p.id }) }, p),
  );
  const paidBy = new Map<string, number>();
  payments.forEach((x) => paidBy.set(x.patientId, (paidBy.get(x.patientId) ?? 0) + x.amount + x.concession));
  patients.forEach((p) => {
    const billed = visits.filter((v) => v.patientId === p.id && dayKey(v.date) !== today).reduce((s2, v) => s2 + v.procedures.reduce((t, x) => t + x.fee, 0), 0);
    const due = billed - (paidBy.get(p.id) ?? 0);
    if (due > 0) push({ patientId: p.id, to: p.mobile, kind: 'payment', createdAt: ago(3, 12), by: admin, body: fill(tpl('payment'), { name: p.name.split(' ')[0], amount: '₹' + due.toLocaleString('en-IN') }) }, p);
  });
  patients.slice(0, 8).forEach((p) =>
    push({ patientId: p.id, to: p.mobile, kind: 'campaign', campaignId: 'c2', createdAt: ago(4, 17), by: admin,
      body: fill(campaigns[1].message!, { campaign: campaigns[1].name, date: campaigns[1].startDate.split('-').reverse().join('/'), place: campaigns[1].location }) }, p),
  );

  return { users, inventory, stockMoves, campaigns, messages, smsTemplates };
}
