import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import ClassTraitsPanel from '@/components/ClassTraitsPanel';

export const metadata = { title: 'Traits and remarks', robots: { index: false, follow: false } };

export default async function AdminClassTraits({ params }) {
  await requireUser('ADMIN');
  const cls = await prisma.schoolClass.findUnique({ where: { id: params.id }, include: { branch: true } });
  if (!cls) notFound();
  return (
    <>
      <div className="page-title"><h1>Traits and remarks: {cls.name}</h1><p><Link href={`/admin/classes/${cls.id}`}>Back to the class</Link> · {cls.branch.name}</p></div>
      <div className="panel"><ClassTraitsPanel scope="admin" cls={cls} /></div>
    </>
  );
}
