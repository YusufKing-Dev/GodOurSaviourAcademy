import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { fmtDate } from '@/lib/utils';

export const metadata = { title: 'E-Library', robots: { index: false, follow: false } };

const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

export default async function StudentLibrary({ searchParams }) {
  const user = await requireUser('STUDENT');
  const st = user.student;
  const q = String(searchParams?.q || '').trim();
  const subjectId = String(searchParams?.subjectId || '');
  const open = String(searchParams?.open || '');

  // Only this pupil's own branch AND class, and only published materials.
  const base = { branchId: st.branchId, classId: st.classId, published: true };
  const [subjects, materials] = await Promise.all([
    prisma.subject.findMany({ where: { materials: { some: base } }, orderBy: { name: 'asc' } }),
    prisma.learningMaterial.findMany({
      where: {
        ...base,
        ...(subjectId ? { subjectId } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
      },
      orderBy: { createdAt: 'desc' }, include: { subject: true }, take: 200,
    }),
  ]);
  const previewing = materials.find((m) => m.id === open);

  return (
    <>
      <div className="page-title"><h1>E-Library</h1><p>Learning materials for {st.branch.name}, {st.class.name}.</p></div>

      {previewing && (
        <div className="panel">
          <div className="panel-head"><h2>{previewing.title}</h2><Link href={`/student/library?${new URLSearchParams({ ...(q ? { q } : {}), ...(subjectId ? { subjectId } : {}) })}`} className="btn btn-outline btn-small">Close preview</Link></div>
          <iframe className="pdf-frame" title={`Preview of ${previewing.title}`} src={`/api/library/${previewing.id}`} />
          <p className="muted small">If the preview does not show on your phone, use Download.</p>
        </div>
      )}

      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Search</span><input name="q" defaultValue={q} placeholder="Title or description" /></label>
          <label className="field"><span className="lbl">Subject</span>
            <select name="subjectId" defaultValue={subjectId}><option value="">All subjects</option>{subjects.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}</select>
          </label>
          <button className="btn btn-outline" type="submit">Filter</button>
          {(q || subjectId) && <Link href="/student/library" className="btn btn-ghost">Clear</Link>}
        </form>

        {subjects.length > 0 && !q && !subjectId && (
          <div className="chips" style={{ marginBottom: 16 }} aria-label="Browse by subject">
            {subjects.map((s) => (<Link key={s.id} href={`/student/library?subjectId=${s.id}`} className="chip">{s.name}</Link>))}
          </div>
        )}

        {materials.length === 0 ? (
          <div className="empty"><strong>{q || subjectId ? 'Nothing matches your search' : 'No materials yet'}</strong>{q || subjectId ? 'Try a different word or subject.' : 'Your teachers will add notes here for your class.'}</div>
        ) : (
          <div className="stack">
            {materials.map((m) => (
              <div key={m.id} className="card mat">
                <div className="mat-head">
                  <div><h3 style={{ margin: 0 }}>{m.title}</h3><p className="muted small" style={{ margin: '4px 0 0' }}>{m.subject.name} · {fmtDate(m.createdAt)} · {size(m.fileSize)}</p></div>
                </div>
                {m.description ? <p style={{ margin: '10px 0 0' }}>{m.description}</p> : null}
                <div className="row" style={{ marginTop: 12 }}>
                  <Link className="btn btn-small btn-primary" href={`/student/library?${new URLSearchParams({ ...(q ? { q } : {}), ...(subjectId ? { subjectId } : {}), open: m.id })}`}>Preview</Link>
                  <a className="btn btn-small btn-outline" href={`/api/library/${m.id}?download=1`}>Download</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
