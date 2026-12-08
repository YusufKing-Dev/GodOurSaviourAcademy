import { headers } from 'next/headers';
import { createHash } from 'crypto';

export const TERM_NAMES = { 1: '1st Term', 2: '2nd Term', 3: '3rd Term' };
export const RESTRICTED_MESSAGE =
  'Your portal access is currently restricted. Please contact the school administration regarding your school fees.';

export const normKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const normAdmission = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
// The school's admission numbers are typed by the administrator and look like
// GOSA/BA/001 (Branch A) or GOSA/BB/001 (Branch B).
export const isAdmissionFormat = (s) => /^GOSA\/B[AB]\/\d{3,}$/.test(normAdmission(s));
export const ADMISSION_HINT = 'Use the school format: GOSA/BA/000 for Branch A or GOSA/BB/000 for Branch B (for example GOSA/BA/001).';
// 'A' or 'B' from a branch name such as "Branch A"; null if the name does not say.
export const branchLetter = (name) => {
  const m = /branch\s*([ab])\b/i.exec(String(name || ''));
  return m ? m[1].toUpperCase() : null;
};
export const ATTENDANCE_LABEL = { PRESENT: 'Present', ABSENT: 'Absent', LATE: 'Late' };
export const loginKey = (role, username) =>
  role === 'STUDENT' ? normAdmission(username).toLowerCase() : normKey(username);

export const studentName = (s) => [s.firstName, s.otherNames, s.surname].filter(Boolean).join(' ');

export function fmtDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos',
  });
}
export function fmtDateTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos',
  });
}
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function str(fd, key, max = 500) {
  return String(fd.get(key) ?? '').trim().slice(0, max);
}

export function lines(text) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
}

export function getIpHash() {
  try {
    const h = headers();
    const ip = (h.get('x-forwarded-for') || h.get('x-real-ip') || 'unknown').split(',')[0].trim();
    return createHash('sha256').update(ip + (process.env.AUTH_SECRET || '')).digest('hex').slice(0, 32);
  } catch {
    return 'unknown';
  }
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
export const isPhone = (s) => /^\+?[\d\s-]{7,20}$/.test(s);

export const ok = (message, extra = {}) => ({ ok: true, message, ...extra });
export const fail = (error) => ({ ok: false, error });