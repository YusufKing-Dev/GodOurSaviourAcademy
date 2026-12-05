import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import { balancesFor, naira } from '@/lib/payments';
import { studentName } from '@/lib/utils';

export const metadata = { title: 'Outstanding balances', robots: { index: false, follow: false } };

export default async function Outstanding({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const classId = String(searchParams?.classId || '');
  const classes = await prisma.schoolClass.findMany({ where: byBranch(scope), orderBy: [{ branch: { sortOrder: 'asc' } }, { sortOrder: 'asc' }], include: { branch: true } });
  const students = await prisma.student.findMany({
    where: { ...byBranch(scope), ...(classId ? { classId } : {}), user: { active: true } },
    include: { class: true, branch: true }, orderBy: [{ branch: { sortOrder: 'asc' } }, { class: { sortOrder: 'asc' } }, { surname: 'asc' }],
  });
  const bal = await balancesFor(students);
  const owing = students.map((s) => ({ s, b: bal.get(s.id) })).filter((x) => x.b && x.b.total > 0);
  const sum = owing.reduce((n, x) => n + x.b.total, 0);
  const noFee = students.filter((s) => !bal.get(s.id)?.hasFees).length;

  return (
    <>
      <div className="page-title"><h1>Outstanding balances</h1><p>{scope.branch ? `${scope.branch.name} only. ` : 'All branches. '}Pupils who still owe school fees, including earlier terms.</p></div>
      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Class</span>
            <select name="classId" defaultValue={classId}><option value="">All classes</option>{classes.map((c) => (<option key={c.id} value={c.id}>{scope.branchId ? c.name : `${c.branch.name}: ${c.name}`}</option>))}</select>
          </label>
          <button className="btn btn-outline" type="submit">Filter</button>
          <Link href="/admin/payments" className="btn btn-ghost">Back to payments</Link>
          <a className="btn btn-outline" href={`/admin/payments/outstanding/export?${classId ? `classId=${classId}` : ''}`}>Download CSV</a>
        </form>
        <div className="row"><span className="pill red">{owing.length} owing · {naira(sum)}</span>{noFee > 0 && <span className="pill grey">{noFee} with no fee set</span>}</div>
        {owing.length === 0 ? <div className="empty"><strong>No outstanding balances</strong></div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Student</th><th>Branch</th><th>Class</th><th>Earlier terms</th><th>Current term</th><th>Total</th><th>Portal</th></tr></thead>
            <tbody>{owing.map(({ s, b }) => (
              <tr key={s.id}>
                <td data-label="Student"><Link href={`/admin/students/${s.id}`}><strong>{studentName(s)}</strong></Link><br /><span className="muted small">{s.admissionNo}</span></td>
                <td data-label="Branch">{s.branch.name}</td><td data-label="Class">{s.class.name}</td>
                <td data-label="Earlier terms">{b.arrears > 0 ? naira(b.arrears) : '-'}</td>
                <td data-label="Current term">{b.currentBalance > 0 ? naira(b.currentBalance) : '-'}</td>
                <td data-label="Total"><strong>{naira(b.total)}</strong></td>
                <td data-label="Portal">{s.portalEnabled ? <span className="pill green">ON</span> : <span className="pill red">OFF</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
