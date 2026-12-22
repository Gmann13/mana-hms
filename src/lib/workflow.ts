/**
 * Clinical record sign-off chain:
 *   Intern records  ->  PG verifies  ->  Faculty / HOD approves  ->  locked
 * Either reviewer can return the record to the author with a comment.
 */
import type { User, Visit, VisitStatus } from '@/data/types';

export const STATUS_LABEL: Record<VisitStatus, string> = {
  pending_verification: 'Awaiting PG verification',
  pending_approval: 'Awaiting faculty approval',
  approved: 'Approved',
  returned: 'Returned for correction',
};

export const STATUS_SHORT: Record<VisitStatus, string> = {
  pending_verification: 'To verify',
  pending_approval: 'To approve',
  approved: 'Approved',
  returned: 'Returned',
};

/** Status a new (or resubmitted) record starts in, based on who wrote it. */
export function initialStatus(author: User): VisitStatus {
  if (author.role === 'intern') return 'pending_verification';
  if (author.role === 'pg') return 'pending_approval';
  return 'approved'; // faculty / HOD / admin entries are self-approved
}

const coversDept = (u: User, v: Visit) => u.departments.includes(v.departmentId);

export const canVerify = (u: User, v: Visit) =>
  v.status === 'pending_verification' && u.role === 'pg' && coversDept(u, v);

export const canApprove = (u: User, v: Visit) =>
  v.status === 'pending_approval' && (u.role === 'hod' || u.role === 'faculty') && coversDept(u, v);

export const canResubmit = (u: User, v: Visit) => v.status === 'returned' && v.doctorId === u.id;

/** Records that need this user's action right now. */
export function needsMyAction(u: User, v: Visit) {
  return canVerify(u, v) || canApprove(u, v) || canResubmit(u, v);
}
