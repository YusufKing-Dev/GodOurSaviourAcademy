import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertTeacherClass, teacherClasses } from '@/lib/branch';
import { getCurrent } from '@/lib/academic';
import ActionForm from '@/components/ActionForm';
import ReportPdfButton from '@/components/ReportPdfButton';
import { buildReports } from '@/lib/reportData';
import { saveClassRemarks } from '@/lib/actions/teacher';
import { studentName } from '@/lib/utils';

export const metadata = { title: 'Class', robots: { index: false, follow: false } };

export default async function TeacherClass({ params, searchParams }) {
  const user = await requireUser('TEACHER');
  const cls = await assertTeacherClass(user, params.classId);
  if (!cls) notFound(); // not assigned: no access

  const q = String(searchParams?.q || '').trim();
  const { term } = await getCurrent();
  const [mine, students, remarks] = await Promise.all([
    teacherClasses(user),
    prisma.student.findMany({
      where: {
        classId: cls.id, branchId: cls.branchId, user: { active: true },
        ...(q ? { OR: [
          { firstName: { contains: q, mode: 'insensitive' } }, { surname: { contains: q, mode: 'insensitive' } },
          { otherNames: { contains: q, mode: 'insensitive' } }, { admissionNo: { contains: q, mode: 'insensitive' } },
        ] } : {}),
      },
      orderBy: [{ surname: 'asc' }, { firstName: 'asc' }],
    }),
    term ? prisma.reportRemark.findMany({ where: { termId: term.id, student: { classId: cls.id } } }) : [],
  ]);
  const reports = term ? await buildReports({ studentIds: students.map((s) => s.id), termId: term.id }) : new Map();
  const remarkOf = Object.fromEntries(remarks.map((r) => [r.studentId, r.classTeacherRemark || '']));

  return (
    <>
      <div className="page-title"><h1>{cls.name}</h1><p>{cls.branch.name}</p></div>
      <div className="tabs">
        {mine.map((m) => (<Link key={m.id} href={`/teacher/classes/${m.id}`} className={'btn btn-small ' + (m.id === cls.id ? 'btn-primary' : 'btn-outline')}>{m.name}</Link>))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Students</h2>
          <div className="row"><Link href={`/teacher/attendance?classId=${cls.id}`} className="btn btn-outline btn-small">Attendance</Link><Link href="/teacher/results" className="btn btn-primary btn-small">Enter results</Link></div>
        </div>
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Search this class</span><input name="q" defaultValue={q} placeholder="Name or admission number" /></label>
          <button className="btn btn-outline" type="submit">Search</button>
          {q && <Link href={`/teacher/classes/${cls.id}`} className="btn btn-ghost">Clear</Link>}
        </form>
        {students.length === 0 ? (
          <div className="empty"><strong>{q ? 'No student matches your search' : 'No students in this class yet'}</strong>{q ? 'Check the spelling or clear the search.' : 'The administrator adds students to classes.'}</div>
        ) : (
          <div className="table-wrap">
            <table className="rtable">
              <thead><tr><th>Name</th><th>Admission no</th><th>Gender</th><th>Parent or guardian</th>{term && <th>Report sheet</th>}</tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td data-label="Name"><strong>{studentName(s)}</strong></td>
                    <td data-label="Admission no">{s.admissionNo}</td>
                    <td data-label="Gender">{s.gender}</td>
                    <td data-label="Parent or guardian">{s.guardianName || '-'}{s.guardianPhone ? <><br /><a href={`tel:${s.guardianPhone}`}>{s.guardianPhone}</a></> : null}</td>
                    {term && (
                      <td data-label="Report sheet">
                        {reports.get(s.id) ? <ReportPdfButton data={reports.get(s.id)} label="Download PDF" className="btn btn-outline btn-small" /> : <span className="muted small">No approved results yet</span>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {term && students.length > 0 && !q && (
        <div className="panel">
          <h2>Class teacher’s remarks for the current term</h2>
          <p className="muted small">These appear on each student’s result sheet once their results are published.</p>
          <ActionForm action={saveClassRemarks.bind(null, cls.id)} submit="Save remarks" className="form-grid">
            {students.map((s) => (
              <label className="field" key={s.id}>
                <span className="lbl">{studentName(s)}</span>
                <input name={'rem_' + s.id} defaultValue={remarkOf[s.id] || ''} maxLength={300} placeholder="Optional remark" />
              </label>
            ))}
          </ActionForm>
        </div>
      )}
    </>
  );
}