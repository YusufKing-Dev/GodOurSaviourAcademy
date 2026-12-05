import { balanceFor, naira } from '@/lib/payments';
import { getCurrent } from '@/lib/academic';
import { prisma } from '@/lib/db';
import { RESTRICTED_MESSAGE } from '@/lib/utils';

export { naira };

// Message shown to a pupil whose portal is switched OFF. It adds the unpaid balance
// of earlier terms to the new term's fee, so parents see ONE total and understand
// that the earlier balance is cleared first, then the new term.
export async function restrictedMessage(studentId) {
  try {
    if (!studentId) return RESTRICTED_MESSAGE;
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, classId: true } });
    if (!student) return RESTRICTED_MESSAGE;
    const { session, termName } = await getCurrent();
    const b = await balanceFor(student);
    if (!b || !b.hasFees) return RESTRICTED_MESSAGE;
    const termText = `${termName}${session ? ` (${session.name})` : ''}`;

    if (b.arrears > 0) {
      const earlier = b.rows.filter((r) => !r.isCurrent && r.balance > 0).map((r) => `${r.label}: ${naira(r.balance)}`).join('; ');
      const current = b.currentRow ? b.currentRow.balance : 0;
      return `Your portal access is currently restricted. Outstanding from earlier terms: ${naira(b.arrears)} (${earlier}). Fee for ${termText}: ${naira(current)}. Total to pay: ${naira(b.total)}. The earlier balance must be cleared first, then the fee for ${termName}. Please contact the school administration regarding payment.`;
    }
    if (b.currentBalance > 0) {
      const part = b.currentRow && b.currentRow.paid > 0 ? ` (you have already paid ${naira(b.currentRow.paid)} of ${naira(b.currentFee)})` : '';
      return `Your portal access is currently restricted. The outstanding school fees for ${termText} is ${naira(b.currentBalance)}${part}. Please contact the school administration regarding payment.`;
    }
    return RESTRICTED_MESSAGE;
  } catch {
    return RESTRICTED_MESSAGE;
  }
}
