import { prisma } from '@/lib/db';
import { getCurrent } from '@/lib/academic';
import { getSettings, phoneList } from '@/lib/settings';
import { TERM_NAMES } from '@/lib/utils';

export const PAYMENT_METHODS = ['Cash', 'Bank transfer', 'POS', 'Cheque', 'Other'];
export const naira = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');
export const termLabel = (t) => `${t.session.name}, ${TERM_NAMES[t.number]}`;

// Every term from the first one up to and including the current term, oldest first.
// Future terms are never charged.
export async function termsUpToCurrent() {
  const { term: cur } = await getCurrent();
  if (!cur) return [];
  const all = await prisma.term.findMany({ include: { session: true } });
  all.sort((a, b) => a.session.name.localeCompare(b.session.name) || a.number - b.number);
  const i = all.findIndex((t) => t.id === cur.id);
  return i < 0 ? [] : all.slice(0, i + 1);
}

// Makes sure every student has a copy of the class fee for each term up to now.
// The copy is made from the class the student is in at this moment.
export async function ensureStudentFees(students, terms) {
  if (!students.length || !terms.length) return [];
  const studentIds = students.map((s) => s.id);
  const termIds = terms.map((t) => t.id);
  let have = await prisma.studentFee.findMany({ where: { studentId: { in: studentIds }, termId: { in: termIds } } });
  const key = (s, t) => s + ':' + t;
  const haveSet = new Set(have.map((h) => key(h.studentId, h.termId)));

  const classIds = [...new Set(students.map((s) => s.classId))];
  const classFees = await prisma.classFee.findMany({ where: { classId: { in: classIds }, termId: { in: termIds } } });
  const feeOf = new Map(classFees.map((f) => [key(f.classId, f.termId), f.amount]));

  const data = [];
  for (const s of students) {
    for (const t of terms) {
      if (haveSet.has(key(s.id, t.id))) continue;
      const amount = feeOf.get(key(s.classId, t.id));
      if (amount !== undefined) data.push({ studentId: s.id, termId: t.id, classId: s.classId, amount });
    }
  }
  if (data.length) {
    await prisma.studentFee.createMany({ data, skipDuplicates: true });
    have = await prisma.studentFee.findMany({ where: { studentId: { in: studentIds }, termId: { in: termIds } } });
  }
  return have;
}

// What each student owes. students: [{ id, classId }]. Returns Map(studentId -> {
//   rows: [{ termId, label, fee, paid, balance, isCurrent }],  (only terms that have a fee)
//   total, arrears, currentBalance, currentFee, hasFees }).
// Only ACTIVE (not cancelled) payments count.
export async function balancesFor(students) {
  const out = new Map();
  const terms = await termsUpToCurrent();
  const { term: cur } = await getCurrent();
  const fees = await ensureStudentFees(students, terms);
  const ids = students.map((s) => s.id);
  const paidRows = ids.length && terms.length
    ? await prisma.paymentAllocation.findMany({
        where: { termId: { in: terms.map((t) => t.id) }, payment: { studentId: { in: ids }, status: 'ACTIVE' } },
        select: { termId: true, amount: true, payment: { select: { studentId: true } } },
      })
    : [];
  const paid = new Map();
  for (const r of paidRows) {
    const k = r.payment.studentId + ':' + r.termId;
    paid.set(k, (paid.get(k) || 0) + r.amount);
  }
  for (const s of students) {
    const rows = [];
    for (const t of terms) {
      const f = fees.find((x) => x.studentId === s.id && x.termId === t.id);
      if (!f) continue;
      const p = paid.get(s.id + ':' + t.id) || 0;
      rows.push({ termId: t.id, label: termLabel(t), fee: f.amount, paid: p, balance: Math.max(0, f.amount - p), isCurrent: !!cur && t.id === cur.id });
    }
    const total = rows.reduce((n, r) => n + r.balance, 0);
    const arrears = rows.filter((r) => !r.isCurrent).reduce((n, r) => n + r.balance, 0);
    const current = rows.find((r) => r.isCurrent);
    out.set(s.id, { rows, total, arrears, currentBalance: current ? current.balance : 0, currentFee: current ? current.fee : null, currentRow: current || null, hasFees: rows.length > 0 });
  }
  return out;
}

export async function balanceFor(student) {
  return (await balancesFor([student])).get(student.id);
}

// The data a receipt PDF is drawn from (also shown on screen).
export async function buildReceipt(paymentId) {
  const p = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { branch: true, allocations: { include: { term: { include: { session: true } } } } },
  });
  if (!p) return null;
  const s = await getSettings();
  const website = String(process.env.NEXT_PUBLIC_SITE_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  return {
    id: p.id,
    receiptNo: p.receiptNo,
    cancelled: p.status === 'CANCELLED',
    cancelReason: p.cancelReason || '',
    schoolName: s.schoolName,
    motto: s.motto || '',
    logo: s.logo || '',
    stamp: s.stamp || '',
    website,
    address: p.branch.address || '',
    phones: p.branch.phones || phoneList(s).join(', '),
    student: { name: p.studentName, admissionNo: p.admissionNo, className: p.className, branchName: p.branchName },
    amount: p.amount,
    method: p.method,
    reference: p.reference || '',
    note: p.note || '',
    paidAt: p.paidAt.toISOString().slice(0, 10),
    balanceAfter: p.balanceAfter,
    recordedBy: p.recordedBy || '',
    lines: p.allocations
      .map((a) => ({ label: termLabel(a.term), amount: a.amount, order: a.term.session.name + a.term.number }))
      .sort((a, b) => a.order.localeCompare(b.order)),
  };
}
