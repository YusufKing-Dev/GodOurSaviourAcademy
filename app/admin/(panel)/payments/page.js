import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import PaymentForm from '@/components/PaymentForm';
import CancelPayment from '@/components/CancelPayment';
import { naira } from '@/lib/payments';
import { fmtDate } from '@/lib/utils';

export const metadata = { title: 'Payments', robots: { index: false, follow: false } };

export default async function PaymentsAdmin({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const q = String(searchParams?.q || '').trim();
  const status = ['ACTIVE', 'CANCELLED'].includes(searchParams?.status) ? searchParams.status : '';

  const payments = await prisma.payment.findMany({
    where: {
      ...byBranch(scope),
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ studentName: { contains: q, mode: 'insensitive' } }, { admissionNo: { contains: q, mode: 'insensitive' } }, { receiptNo: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: { createdAt: 'desc' }, take: 200,
  });
  const total = payments.filter((p) => p.status === 'ACTIVE').reduce((n, p) => n + p.amount, 0);

  return (
    <>
      <div className="page-title"><h1>Payments</h1><p>{scope.branch ? `${scope.branch.name} only. ` : 'All branches. '}Record school fees received by the office. Each payment creates a receipt that appears on the student’s portal.</p></div>

      <div className="panel"><h2>Record a payment</h2><PaymentForm /></div>

      <div className="panel">
        <div className="panel-head"><h2>Payments</h2><Link href="/admin/payments/outstanding" className="btn btn-outline btn-small">Outstanding balances</Link></div>
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Search</span><input name="q" defaultValue={q} placeholder="Name, admission no or receipt no" /></label>
          <label className="field"><span className="lbl">Status</span>
            <select name="status" defaultValue={status}><option value="">All</option><option value="ACTIVE">Active</option><option value="CANCELLED">Cancelled</option></select>
          </label>
          <button className="btn btn-outline" type="submit">Filter</button>
          {(q || status) && <Link href="/admin/payments" className="btn btn-ghost">Clear</Link>}
        </form>
        <div className="row"><span className="pill green">Total received (active) {naira(total)}</span></div>
        {payments.length === 0 ? <div className="empty"><strong>No payments yet</strong>Recorded payments appear here.</div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Receipt</th><th>Date</th><th>Student</th><th>Branch</th><th>Amount</th><th>Method</th><th>Status</th><th></th></tr></thead>
            <tbody>{payments.map((p) => (
              <tr key={p.id}>
                <td data-label="Receipt"><Link href={`/admin/payments/${p.id}`}><strong>{p.receiptNo}</strong></Link></td>
                <td data-label="Date">{fmtDate(p.paidAt)}</td>
                <td data-label="Student">{p.studentName}<br /><span className="muted small">{p.admissionNo} · {p.className}</span></td>
                <td data-label="Branch">{p.branchName}</td>
                <td data-label="Amount"><strong>{naira(p.amount)}</strong></td>
                <td data-label="Method">{p.method}</td>
                <td data-label="Status">{p.status === 'ACTIVE' ? <span className="pill green">Active</span> : <span className="pill red">Cancelled</span>}</td>
                <td className="wide"><div className="row"><Link className="btn btn-small btn-outline" href={`/admin/payments/${p.id}`}>Receipt</Link>{p.status === 'ACTIVE' && <CancelPayment id={p.id} />}</div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {payments.length === 200 && <p className="muted small">Showing the latest 200 payments.</p>}
      </div>
    </>
  );
}
