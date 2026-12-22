const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Parse ISO strings; plain "YYYY-MM-DD" dates are read as local days, not UTC. */
export function toDate(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso);
}

/** "16 Dec 2026" */
export function fmtDate(iso?: string) {
  if (!iso) return '—';
  const d = toDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "10:30 AM" */
export function fmtTime(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${ampm}`;
}

export const fmtDateTime = (iso?: string) => (iso ? `${fmtDate(iso)}, ${fmtTime(iso)}` : '—');

export const fmtMoney = (n: number) => '₹' + n.toLocaleString('en-IN');

/** Local calendar day key, YYYY-MM-DD */
export function dayKey(d: Date | string) {
  const x = typeof d === 'string' ? toDate(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export const isToday = (iso: string) => dayKey(iso) === dayKey(new Date());

/** "DD/MM/YYYY" -> ISO date, or undefined if invalid */
export function parseDMY(text: string): string | undefined {
  const m = text.trim().match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (!m) return undefined;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return undefined;
  return dayKey(dt);
}

/** ISO date -> "DD/MM/YYYY" */
export function toDMY(iso?: string) {
  if (!iso) return '';
  const d = toDate(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function ageFromDob(isoDob: string) {
  const dob = toDate(isoDob);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return Math.max(age, 0);
}

export function addDays(d: Date, days: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

/**
 * Patient ID = DDMMYYYY + daily sequence (2 digits, grows if > 99).
 * e.g. first patient on 10 Dec 2026 -> 1012202601
 */
export function makePatientId(date: Date, existingIds: string[]) {
  const prefix = `${pad(date.getDate())}${pad(date.getMonth() + 1)}${date.getFullYear()}`;
  const todays = existingIds.filter((id) => id.startsWith(prefix)).map((id) => Number(id.slice(8)) || 0);
  const next = (todays.length ? Math.max(...todays) : 0) + 1;
  return prefix + pad(next);
}

export function initials(name: string) {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
