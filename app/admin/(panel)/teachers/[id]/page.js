import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import TeacherForm from '@/components/TeacherForm';
import TeacherAssignments from '@/components/TeacherAssignments';
import ActionForm from '@/components/ActionForm';
import ActionButton from '@/components/ActionButton';
import { updateTeacher, setTeacherAssignments, resetTeacherPassword, deleteTeacher } from '@/lib/actions/admin-people';
import { fmtDateTime } from '@/lib/utils';
import { SECONDARY_CLASS_WHERE, isSecondaryClass } from '@/lib/branch';

export const metadata = { title: 'Teacher', robots: { index: false, follow: false } };

export default async function TeacherPage({ params, searchParams }) {
  await requireUser('ADMIN');
  const t = await prisma.teacher.findUnique({
    where: { id: params.id },
    include: { user: true, branches: { include: { branch: true } }, assignments: true, subjects: true },
  });
  if (!t) notFound();
  const [allBranches, myBranches] = await Promise.all([
    prisma.branch.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.branch.findMany({
      where: { id: { in: t.branches.map((b) => b.branchId) } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        classes: {
          where: { active: true, NOT: SECONDARY_CLASS_WHERE }, orderBy: { sortOrder: 'asc' },
          include: { classSubjects: { include: { subject: true }, orderBy: { subject: { name: 'asc' } } } },
        },
      },
    }),
  ]);
  return (
    <>
      <div className="page-title"><h1>{t.displayName}</h1><p><Link href="/admin/teachers">All teachers</Link></p></div>
      {searchParams?.created === '1' && (
        <div className="creds" role="status"><strong>Teacher created.</strong> Login name: <code>{t.user.username}</code> and the password you set. They will choose a new password at first login. Now assign their classes and subjects below.</div>
      )}
      <div className="panel">
        <div className="profile-head">
          {t.photoPath ? <img src={`/api/photo/teacher/${t.id}`} alt="" className="avatar" /> : <div className="avatar ph" aria-hidden="true">{t.displayName[0]}</div>}
          <dl className="dl" style={{ margin: 0 }}>
            <div><dt>Login name</dt><dd>{t.user.username}</dd></div>
            <div><dt>Status</dt><dd>{t.user.active ? <span className="pill green">Active</span> : <span className="pill grey">Deactivated</span>}</dd></div>
            <div><dt>Section</dt><dd>{t.section === 'SECONDARY' ? 'Secondary (JSS 1 to SS 3)' : 'Primary'}</dd></div>
            <div><dt>Branches</dt><dd>{t.branches.map((b) => b.branch.name).join(', ') || 'None'}</dd></div>
            <div><dt>Last login</dt><dd>{t.user.lastLoginAt ? fmtDateTime(t.user.lastLoginAt) : 'Never'}</dd></div>
          </dl>
        </div>
      </div>

      <div className="panel">
        <h2>Classes and subjects taught</h2>
        {t.section === 'SECONDARY' ? (
          <p className="muted">This is a <strong>Secondary</strong> teacher. They can already take attendance, upload materials, enter results and set CBT exams in <strong>every Secondary class (JSS 1 to SS 3)</strong> of {t.branches.map((b) => b.branch.name).join(' and ') || 'their branches'}, with every subject of those classes. No class assignment is needed. To assign classes one by one, change the section to Primary in the form below.</p>
        ) : (
          <>
            <p className="muted small">The teacher can only take attendance, upload materials and enter results for what is ticked here. A subject appears only after it has been assigned to the class. Secondary classes (JSS 1 to SS 3) are not listed: they belong to Secondary teachers.</p>
            <TeacherAssignments
              action={setTeacherAssignments.bind(null, t.id)}
              branches={myBranches}
              classIds={t.assignments.map((a) => a.classId)}
              pairs={t.subjects.map((s) => `${s.classId}:${s.subjectId}`)}
            />
          </>
        )}
      </div>

      <div className="panel"><h2>Edit teacher</h2><TeacherForm action={updateTeacher.bind(null, t.id)} teacher={t} branches={allBranches} /></div>
      <div className="panel">
        <h2>Reset password</h2>
        <ActionForm action={resetTeacherPassword.bind(null, t.id)} submit="Reset password" submitClass="btn btn-outline btn-small" className="toolbar" confirm="Reset this teacher's password?">
          <label className="field"><span className="lbl">New password</span><input name="password" required minLength={6} maxLength={60} /></label>
        </ActionForm>
      </div>
      <div className="panel">
        <h2>Delete teacher</h2>
        <p className="muted small">A teacher with result submissions or uploaded materials cannot be deleted. Untick “Account active” above to deactivate instead.</p>
        <ActionButton action={deleteTeacher.bind(null, t.id)} className="btn btn-small btn-danger" confirm={`Delete ${t.displayName} permanently?`}>Delete teacher</ActionButton>
      </div>
    </>
  );
}