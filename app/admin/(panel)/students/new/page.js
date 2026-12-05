import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope } from '@/lib/branch';
import StudentForm from '@/components/StudentForm';
import { createStudent } from '@/lib/actions/admin-people';

export const metadata = { title: 'Register Student', robots: { index: false, follow: false } };

export default async function NewStudent() {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const branches = await prisma.branch.findMany({
    where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { classes: { where: { active: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } } },
  });
  const noClasses = branches.every((b) => b.classes.length === 0);
  return (
    <>
      <div className="page-title"><h1>Register a student</h1><p>This creates the pupil’s record and portal login together.</p></div>
      <div className="panel">
        {noClasses
          ? <div className="notice warn">No active classes exist yet. Add classes under Classes first.</div>
          : <StudentForm action={createStudent} branches={branches} defaultBranchId={scope.branchId || ''} submit="Register student" />}
      </div>
    </>
  );
}
