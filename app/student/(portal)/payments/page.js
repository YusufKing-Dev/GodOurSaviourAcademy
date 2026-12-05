import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { balanceFor, buildReceipt, naira } from '@/lib/payments';
import BalanceTable from '@/components/BalanceTable';
import ReceiptPdfButton from '@/components/ReceiptPdfButton';
import { fmtDate } from '@/lib/utils';

export const metadata = { title: 'Fees and receipts', robots: { index: false, follow: false } };

// Always the logged-in pupil's own fees and receipts. Nothing is read from the address.
export default async function StudentPayments() {
  const user = await requireUser('STUDENT');
  const st = user.student;
  const [b, list] = await Promise.all([
    balanceFor({ id: st.id, classId: st.classId }),
    prisma.payment.findMany({ where: { studentId: st.id }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true } }),
  ]);
  const receipts = (await Promise.all(list.map((p) => buildReceipt(p.id)))).filter(Boolean);

  return (
    <>
      <div className="page-title"><h1>Fees and receipts</h1><p>Your school fees, what you have paid and your receipts.</p></div>
      <div className="panel">
        <h2>Outstanding payments</h2>
        {!b || !b.hasFees ? (
          <p className="muted">No school fee has been set for your class yet.</p>
        ) : b.total <= 0 ? (
          <div className="notice ok" role="status"><strong>No outstanding payments</strong></div>
        ) : (
          <div className="notice warn" role="status">You have an outstanding balance of <strong>{naira(b.total)}</strong>.{b.arrears > 0 ? ` This includes ${naira(b.arrears)} from earlier terms.` : ''}</div>
        )}
        {b && b.hasFees && <BalanceTable b={b} />}
      </div>

      <div className="panel">
        <h2>Receipts</h2>
        {receipts.length === 0 ? (
          <div className="empty"><strong>No receipts yet</strong>A receipt appears here each time the school office records a payment.</div>
        ) : (
          <div className="stack">
            {receipts.map((r) => (
              <div key={r.id} className="card mat">
                <div className="mat-head">
                  <div>
                    <h3 style={{ margin: 0 }}>{r.receiptNo}</h3>
                    <p className="muted small" style={{ margin: '4px 0 0' }}>{fmtDate(r.paidAt)} · {r.method}{r.reference ? ` · ref ${r.reference}` : ''}</p>
                  </div>
                  {r.cancelled ? <span className="pill red">Cancelled</span> : <span className="pill green">{naira(r.amount)}</span>}
                </div>
                <p style={{ margin: '10px 0 0' }}>{r.lines.map((l) => `${l.label}: ${naira(l.amount)}`).join('; ')}</p>
                {r.cancelled && <p className="muted small" style={{ margin: '6px 0 0' }}>Cancelled by the school office. Reason: {r.cancelReason}</p>}
                <div className="row" style={{ marginTop: 12 }}><ReceiptPdfButton data={r} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
