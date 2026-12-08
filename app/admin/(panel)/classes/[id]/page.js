import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getCurrent } from '@/lib/academic';
import ActionForm from '@/components/ActionForm';
import ActionButton from '@/components/ActionButton';
import { saveClass, deleteClass, setClassTeachers, setClassSubjects, addStudentsToClass } from '@/lib/actions/admin-people';
import { savePrincipalRemarks } from '@/lib/actions/admin-academic';
import { studentName } from '@/lib/utils';
import { isSecondaryClass } from '@/lib/branch';

export const metadata = { title: 'Class', robots: { index: false, follow: false } };

export default async function ClassPage({ params }) {
  await requireUser('ADMIN');
  const c = await prisma.schoolClass.findUnique({
    where: { id: params.id },
    include: { branch: true, level: true, assignments: true, classSubjects: true, students: { include: { user: { select: { active: true } } }, orderBy: [{ surname: 'asc' }, { firstName: 'asc' }] } },
  });
  if (!c) notFound();
  const secondary = isSecondaryClass(c);
  const [levels, teachers, subjects] = await Promise.all([
    prisma.level.findMany({ orderBy: { sortOrder: 'asc' } }),
    // Secondary class: every active Secondary teacher of this branch (automatic).
    // Other classes: Primary teachers authorised for THIS class's branch, assigned one by one.
    prisma.teacher.findMany({ where: { user: { active: true }, section: secondary ? 'SECONDARY' : 'PRIMARY', branches: { some: { branchId: c.branchId } } }, orderBy: { displayName: 'asc' } }),
    prisma.subject.findMany({ where: { branchId: c.branchId, active: true }, orderBy: { name: 'asc' } }),
  ]);
  const { term, session, termName } = await getCurrent();
  const remarks = term ? await prisma.reportRemark.findMany({ where: { termId: term.id, student: { classId: c.id } } }) : [];
  const remarkOf = Object.fromEntries(remarks.map((r) => [r.studentId, r.principalRemark || '']));
  const tSet = new Set(c.assignments.map((a) => a.teacherId));
  const sSet = new Set(c.classSubjects.map((a) => a.subjectId));

  return (
    <>
      <div className="page-title"><h1>{c.name}</h1><p><Link href="/admin/classes">All classes</Link> · {c.branch.name} · {c.level.name}</p></div>

      <div className="panel"><h2>Class details</h2>
        <ActionForm action={saveClass.bind(null, c.id)} className="form-grid two">
          <label className="field"><span className="lbl req">Class name</span><input name="name" required defaultValue={c.name} maxLength={40} /></label>
          <label className="field"><span className="lbl req">Level</span>
            <select name="levelId" defaultValue={c.levelId}>{levels.map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}</select>
          </label>
          <label className="field"><span className="lbl">Order in lists</span><input name="sortOrder" type="number" defaultValue={c.sortOrder} /></label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={c.active} /> Class is active</label>
        </ActionForm>
      </div>

      <div className="panel"><h2>Teachers for this class</h2>
        {secondary ? (
          <>
            <p className="muted small">This is a Secondary class, so it is open to <strong>every Secondary teacher</strong> of {c.branch.name}. No assignment is needed. To add a teacher, register them as Secondary in <Link href="/admin/teachers">Teachers</Link>.</p>
            {teachers.length === 0 ? <div className="empty"><strong>No Secondary teachers in {c.branch.name} yet</strong></div> : (
              <div className="checks">{teachers.map((t) => (<span className="pill green" key={t.id}>{t.displayName}</span>))}</div>
            )}
          </>
        ) : teachers.length === 0 ? <div className="empty"><strong>No active Primary teachers in {c.branch.name} yet</strong><Link href="/admin/teachers/new">Add a teacher</Link> first. For subject-level assignment, open the teacher’s page.</div> : (
          <ActionForm action={setClassTeachers.bind(null, c.id)} submit="Save teachers">
            <div className="checks" style={{ marginBottom: 14 }}>
              {teachers.map((t) => (<label className="check" key={t.id}><input type="checkbox" name="teacherIds" value={t.id} defaultChecked={tSet.has(t.id)} /> {t.displayName}</label>))}
            </div>
          </ActionForm>
        )}
      </div>

      <div className="panel"><h2>Subjects for this class</h2>
        <p className="muted small">Only subjects of {c.branch.name} are shown. Manage the list on the <Link href="/admin/subjects">Subjects</Link> page.</p>
        {subjects.length === 0 ? <div className="empty"><strong>No subjects in this branch yet</strong></div> : (
          <ActionForm action={setClassSubjects.bind(null, c.id)} submit="Save subjects">
            <div className="checks" style={{ marginBottom: 14 }}>
              {subjects.map((s) => (<label className="check" key={s.id}><input type="checkbox" name="subjectIds" value={s.id} defaultChecked={sSet.has(s.id)} /> {s.name}</label>))}
            </div>
          </ActionForm>
        )}
      </div>

      <div className="panel"><h2>Students ({c.students.length})</h2>
        {c.students.length === 0 ? <div className="empty"><strong>No students in this class yet</strong>Register a student or move students in below.</div> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Name</th><th>Admission no</th><th>Portal</th><th></th></tr></thead>
            <tbody>{c.students.map((s) => (
              <tr key={s.id}><td data-label="Name"><strong>{studentName(s)}</strong>{!s.user.active && <span className="pill grey" style={{ marginLeft: 8 }}>Inactive</span>}</td><td data-label="Admission no">{s.admissionNo}</td><td data-label="Portal">{s.portalEnabled ? <span className="pill green">ON</span> : <span className="pill red">OFF</span>}</td><td><Link className="btn btn-small btn-outline" href={`/admin/students/${s.id}`}>Open</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
        <h3 style={{ marginTop: 22 }}>Move students into this class</h3>
        <ActionForm action={addStudentsToClass.bind(null, c.id)} submit="Move students" resetOnSuccess>
          <label className="field" style={{ marginBottom: 12 }}><span className="lbl">Admission numbers</span><textarea name="admissionNos" rows={2} placeholder="GOSA/BA/001, GOSA/BA/002" /><span className="help">Separate with commas or new lines. Only pupils of {c.branch.name} can be moved here.</span></label>
        </ActionForm>
      </div>

      {term && c.students.length > 0 && (
        <div className="panel"><div className="panel-head"><h2>Headmaster/Headmistress’ comments</h2><Link className="btn btn-outline btn-small" href={`/admin/classes/${c.id}/traits`}>Traits and class teacher remarks</Link></div>
          <p className="muted small">For {session.name}, {termName}. Shown on each student’s result sheet, beside the class teacher’s remark.</p>
          <ActionForm action={savePrincipalRemarks.bind(null, c.id)} submit="Save remarks" className="form-grid">
            {c.students.map((s) => (<label className="field" key={s.id}><span className="lbl">{studentName(s)}</span><input name={'rem_' + s.id} defaultValue={remarkOf[s.id] || ''} maxLength={300} placeholder="Optional remark" /></label>))}
          </ActionForm>
        </div>
      )}

      <div className="panel"><h2>Delete class</h2>
        <p className="muted small">A class can be deleted only when it has no students and no result, attendance or library records. Otherwise, untick “Class is active” above.</p>
        <ActionButton action={deleteClass.bind(null, c.id)} className="btn btn-small btn-danger" confirm={`Delete ${c.name}?`}>Delete class</ActionButton>
      </div>
    </>
  );
}