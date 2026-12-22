/**
 * Who can see which patients.
 *  Interns     → only patients attached to them (registered by them, treated by them,
 *                booked with them, or attached by a PG / faculty / admin).
 *  Everyone else → all patients.
 */
import { useMemo } from 'react';

import type { Patient, User } from '@/data/types';
import { useMe, useStore } from '@/store';

export const canSeePatient = (u: User, p: Patient) => u.role !== 'intern' || p.assignedTo.includes(u.id);

/** Staff who may attach / detach interns to patients. */
export const canAssignInterns = (u: User) => u.role !== 'intern';

export function useVisiblePatients() {
  const me = useMe();
  const patients = useStore((s) => s.patients);
  return useMemo(() => (me ? patients.filter((p) => canSeePatient(me, p)) : []), [me, patients]);
}

/** Set of visible patient ids, handy for filtering visits, appointments and payments. */
export function useVisibleIds() {
  const visible = useVisiblePatients();
  return useMemo(() => new Set(visible.map((p) => p.id)), [visible]);
}
