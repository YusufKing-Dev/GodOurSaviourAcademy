import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import ActionButton from '@/components/ActionButton';
import { setProgrammePublished, deleteProgramme } from '@/lib/actions/admin-site';

export const metadata = { title: 'Vocational programmes', robots: { index: false, follow: false } };

export default async function VocationalAdmin() {
  await requireUser('ADMIN');
  const list = await prisma.vocationalProgramme.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <>
      <div className="page-title"><h1>Vocational programmes</h1><p>Programmes shown on the Vocational Training page of the website.</p></div>
      <div className="panel">
        <div className="panel-head"><h2>{list.length} programme{list.length === 1 ? '' : 's'}</h2><Link href="/admin/vocational/new" className="btn btn-primary btn-small">Add a programme</Link></div>
        {list.length === 0 ? <div className="empty"><strong>No programmes yet</strong></div> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Programme</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}>
                <td data-label="Programme"><strong>{p.title}</strong><br /><span className="muted small">{p.summary}</span></td>
                <td data-label="Status">{p.published ? <span className="pill green">Published</span> : <span className="pill grey">Hidden</span>}</td>
                <td className="wide"><div className="row">
                  <Link className="btn btn-small btn-outline" href={`/admin/vocational/${p.id}`}>Edit</Link>
                  <ActionButton action={setProgrammePublished.bind(null, p.id, !p.published)}>{p.published ? 'Hide' : 'Publish'}</ActionButton>
                  <ActionButton action={deleteProgramme.bind(null, p.id)} className="btn btn-small btn-danger" confirm="Remove this programme?">Remove</ActionButton>
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
