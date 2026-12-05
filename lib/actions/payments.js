'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { balanceFor, PAYMENT_METHODS, naira } from '@/lib/payments';
import { parseDay, todayLagos } from '@/lib/dates';
import { str, normAdmission, studentName, ok, fail } from '@/lib/utils';

const RECEIPT_PREFIX = 'GOSA';
const refresh = () => {
  revalidatePath('/admin', 'layout');
  revalidatePath('/student', 'layout');
};

// Records one payment (money received by the school office). It is NOT an online
// payment: the administrator types in what was actually received.
// The payment clears the OLDEST unpaid term first, then the next, and so on.
export async function recordPayment(fd) {
  const admin = await requireUser('ADMIN');

  const studentId = str(fd, 'studentId', 40);
  const admissionNo = normAdmission(str(fd, 'admissionNo', 60));
  const student = studentId
    ? await prisma.student.findUnique({ where: { id: studentId }, include: { class: true, branch: true } })
    : admissionNo
      ? await prisma.student.findUnique({ where: { admissionNo }, include: { class: true, branch: true } })
      : null;
  if (!student) return fail('Student not found. Check the admission number.');

  const amount = Number(str(fd, 'amount', 14).replace(/[,\s₦]/g, ''));
  if (!Number.isInteger(amount) || amount <= 0 || amount > 100000000) return fail('Enter the amount as a whole number of naira, for example 25000.');
  const method = str(fd, 'method', 30);
  if (!PAYMENT_METHODS.includes(method)) return fail('Choose how the payment was made.');
  const paidAt = parseDay(str(fd, 'paidAt', 12));
  if (!paidAt) return fail('Choose the date the payment was received.');
  if (paidAt.toISOString().slice(0, 10) > todayLagos()) return fail('The payment date cannot be in the future.');
  const reference = str(fd, 'reference', 80) || null;
  const note = str(fd, 'note', 300) || null;

  const b = await balanceFor(student);
  if (!b || !b.hasFees) return fail('No school fee has been set for this student’s class yet. Set it under School fees first.');
  if (b.total <= 0) return fail(`${studentName(student)} has no outstanding balance.`);
  if (amount > b.total) return fail(`The amount is more than the outstanding balance of ${naira(b.total)}.`);

  // oldest unpaid term first
  let left = amount;
  const allocations = [];
  for (const r of b.rows) {
    if (left <= 0) break;
    if (r.balance <= 0) continue;
    const take = Math.min(left, r.balance);
    allocations.push({ termId: r.termId, amount: take });
    left -= take;
  }

  const year = new Date(Date.now() + 3600000).getUTCFullYear();
  const recorder = admin.username;
  const payment = await prisma.$transaction(async (tx) => {
    const c = await tx.receiptCounter.upsert({ where: { year }, create: { year, last: 1 }, update: { last: { increment: 1 } } });
    const receiptNo = `${RECEIPT_PREFIX}/${year}/${String(c.last).padStart(4, '0')}`;
    return tx.payment.create({
      data: {
        receiptNo, studentId: student.id, branchId: student.branchId, amount, method, reference, note, paidAt,
        recordedBy: recorder, studentName: studentName(student), admissionNo: student.admissionNo,
        className: student.class.name, branchName: student.branch.name, balanceAfter: b.total - amount,
        allocations: { create: allocations },
      },
    });
  });
  await audit(admin, 'PAYMENT_RECORDED', 'payment', payment.id, `${payment.receiptNo}: ${naira(amount)} from ${studentName(student)} (${student.admissionNo})`);
  refresh();
  return ok(`Payment recorded. Receipt ${payment.receiptNo}. Balance now ${naira(b.total - amount)}.`, { id: payment.id });
}

// A wrong entry is cancelled, never deleted. The receipt stays on record, marked cancelled,
// and the student's balance goes back up.
export async function cancelPayment(id, fd) {
  const admin = await requireUser('ADMIN');
  const reason = str(fd, 'reason', 300);
  if (reason.length < 3) return fail('Write a short reason for cancelling this payment.');
  const p = await prisma.payment.findUnique({ where: { id } });
  if (!p) return fail('Payment not found.');
  if (p.status === 'CANCELLED') return fail('This payment is already cancelled.');
  await prisma.payment.update({
    where: { id },
    data: { status: 'CANCELLED', cancelReason: reason, cancelledAt: new Date(), cancelledBy: admin.username },
  });
  await audit(admin, 'PAYMENT_CANCELLED', 'payment', id, `${p.receiptNo}: ${reason}`);
  refresh();
  return ok(`Receipt ${p.receiptNo} cancelled.`);
}
