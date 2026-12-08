import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, isSecondaryClass } from '@/lib/branch';

export const metadata = { title: 'Teachers', robots: { index: false, follow: false } };

export default async function Teachers({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const q = String(searchParams?.q || '').trim();
  const teachers = await prisma.teacher.findMany({
    where: {
      ...(scope.branchId ? { branches: { some: { branchId: scope.branchId } } } : {}),
      ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { displayName: { contains: q, mode: 'insensitive' } }, { user: { username: { contains: q, mode: 'insensitive' } } }] } : {}),
    },
    include: { user: true, branches: { include: { branch: true } }, assignments: { include: { class: { include: { level: true } } } }, subjects: true },
    orderBy: { displayName: 'asc' },
  });
  return (
    <>
      <div className="page-title"><h1>Teachers</h1><p>{scope.branch ? `${scope.branch.name} only.` : 'All branches.'} Teacher accounts, branches, classes and subjects.</p></div>
      <div className="panel">
        <div className="panel-head"><h2>{teachers.length} teacher{teachers.length === 1 ? '' : 's'}</h2><Link href="/admin/teachers/new" className="btn btn-primary btn-small">Add a teacher</Link></div>
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Search</span><input name="q" defaultValue={q} placeholder="Name or login name" /></label>
          <button className="btn btn-outline" type="submit">Search</button>
          {q && <Link href="/admin/teachers" className="btn btn-ghost">Clear</Link>}
        </form>
        {teachers.length === 0 ? (
          <div className="empty"><strong>No teachers yet</strong>Add a teacher, choose their branch, then assign classes and subjects.</div>
        ) : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Name</th><th>Login name</th><th>Branches</th><th>Classes</th><th>Status</th><th></th></tr></thead>
            <tbody>{teachers.map((t) => (
              <tr key={t.id}>
                <td data-label="Name"><strong>{t.displayName}</strong> <span className={`pill ${t.section === 'SECONDARY' ? 'green' : 'grey'}`}>{t.section === 'SECONDARY' ? 'Secondary' : 'Primary'}</span></td>
                <td data-label="Login name">{t.user.username}</td>
                <td data-label="Branches">{t.branches.map((b) => b.branch.name).join(', ') || '-'}</td>
                <td data-label="Classes">{t.section === 'SECONDARY' ? 'All Secondary classes' : (() => { const n = t.assignments.filter((a) => !isSecondaryClass(a.class)).length; return n ? `${n} class${n === 1 ? '' : 'es'}` : <span className="muted">None</span>; })()}</td>
                <td data-label="Status">{t.user.active ? <span className="pill green">Active</span> : <span className="pill grey">Deactivated</span>}</td>
                <td><Link className="btn btn-small btn-outline" href={`/admin/teachers/${t.id}`}>Open</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}