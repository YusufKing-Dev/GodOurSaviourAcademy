import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import TeacherForm from '@/components/TeacherForm';
import { createTeacher } from '@/lib/actions/admin-people';

export const metadata = { title: 'Add Teacher', robots: { index: false, follow: false } };

export default async function NewTeacher() {
  await requireUser('ADMIN');
  const branches = await prisma.branch.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  return (
    <>
      <div className="page-title"><h1>Add a teacher</h1><p>Set the login and branch. You will assign classes and subjects on the next page.</p></div>
      <div className="panel"><TeacherForm action={createTeacher} branches={branches} submit="Create teacher" /></div>
    </>
  );
}
