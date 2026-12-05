import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { buildReceipt, naira } from '@/lib/payments';
import ReceiptPdfButton from '@/components/ReceiptPdfButton';
import CancelPayment from '@/components/CancelPayment';
import { fmtDate } from '@/lib/utils';

export const metadata = { title: 'Receipt', robots: { index: false, follow: false } };

export default async function ReceiptAdmin({ params }) {
  await requireUser('ADMIN');
  const r = await buildReceipt(params.id);
  if (!r) notFound();
  return (
    <>
      <div className="page-title"><h1>Receipt {r.receiptNo}</h1><p><Link href="/admin/payments">All payments</Link></p></div>
      <div className="panel">
        {r.cancelled && <div className="notice err">This receipt was cancelled. Reason: {r.cancelReason}</div>}
        <dl className="dl">
          <div><dt>Student</dt><dd>{r.student.name}</dd></div>
          <div><dt>Admission number</dt><dd>{r.student.admissionNo}</dd></div>
          <div><dt>Class and branch</dt><dd>{r.student.className}, {r.student.branchName}</dd></div>
          <div><dt>Date received</dt><dd>{fmtDate(r.paidAt)}</dd></div>
          <div><dt>Amount</dt><dd><strong>{naira(r.amount)}</strong></dd></div>
          <div><dt>Method</dt><dd>{r.method}{r.reference ? `, ref ${r.reference}` : ''}</dd></div>
          <div><dt>Paid for</dt><dd>{r.lines.map((l) => `${l.label}: ${naira(l.amount)}`).join('; ')}</dd></div>
          <div><dt>Balance after payment</dt><dd>{r.balanceAfter > 0 ? naira(r.balanceAfter) : 'Nil'}</dd></div>
          <div><dt>Recorded by</dt><dd>{r.recordedBy || '-'}</dd></div>
        </dl>
        <div className="row" style={{ marginTop: 16 }}>
          <ReceiptPdfButton data={r} />
          {!r.cancelled && <CancelPayment id={r.id} />}
        </div>
      </div>
    </>
  );
}
