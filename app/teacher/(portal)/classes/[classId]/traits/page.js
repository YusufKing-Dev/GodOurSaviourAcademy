import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { assertTeacherClass } from '@/lib/branch';
import ClassTraitsPanel from '@/components/ClassTraitsPanel';

export const metadata = { title: 'Traits and remarks', robots: { index: false, follow: false } };

export default async function TeacherTraits({ params }) {
  const user = await requireUser('TEACHER');
  const cls = await assertTeacherClass(user, params.classId);
  if (!cls) notFound(); // classes that are not assigned to this teacher are never reachable
  return (
    <>
      <div className="page-title"><h1>Traits and remarks: {cls.name}</h1><p><Link href={`/teacher/classes/${cls.id}`}>Back to the class</Link> · {cls.branch.name}</p></div>
      <div className="panel"><ClassTraitsPanel scope="teacher" cls={cls} /></div>
    </>
  );
}
