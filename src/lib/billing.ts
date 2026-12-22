import type { Payment, Visit } from '@/data/types';

export const visitTotal = (v: Visit) => v.procedures.reduce((sum, x) => sum + x.fee, 0);

export interface Ledger {
  charges: { visit: Visit; amount: number }[];
  payments: Payment[];
  billed: number;
  paid: number;
  concession: number;
  due: number;
}

/** A patient's running account: every visit's procedures are charged; payments are patient-level. */
export function ledgerFor(patientId: string, visits: Visit[], payments: Payment[]): Ledger {
  const charges = visits
    .filter((v) => v.patientId === patientId)
    .map((visit) => ({ visit, amount: visitTotal(visit) }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.visit.date.localeCompare(a.visit.date));
  const pays = payments.filter((p) => p.patientId === patientId).sort((a, b) => b.at.localeCompare(a.at));
  const billed = charges.reduce((s, c) => s + c.amount, 0);
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  const concession = pays.reduce((s, p) => s + p.concession, 0);
  return { charges, payments: pays, billed, paid, concession, due: Math.max(0, billed - paid - concession) };
}
