import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import ImageField from '@/components/ImageField';
import { saveProgramme } from '@/lib/actions/admin-site';

export const metadata = { title: 'Programme', robots: { index: false, follow: false } };

export default async function ProgrammeEditor({ params }) {
  await requireUser('ADMIN');
  const isNew = params.id === 'new';
  const p = isNew ? null : await prisma.vocationalProgramme.findUnique({ where: { id: params.id } });
  if (!isNew && !p) notFound();
  return (
    <>
      <div className="page-title"><h1>{isNew ? 'Add a programme' : 'Edit programme'}</h1><p><Link href="/admin/vocational">All programmes</Link></p></div>
      <div className="panel">
        <ActionForm action={saveProgramme.bind(null, params.id)} submit={isNew ? 'Save programme' : 'Save changes'} className="form-grid">
          <label className="field"><span className="lbl req">Programme name</span><input name="title" required defaultValue={p?.title || ''} maxLength={100} /></label>
          <label className="field"><span className="lbl req">Short summary (shown on the card)</span><input name="summary" required defaultValue={p?.summary || ''} maxLength={300} /></label>
          <label className="field"><span className="lbl">Full description</span><textarea name="description" rows={8} defaultValue={p?.description || ''} maxLength={6000} /><span className="help">Leave a blank line between paragraphs.</span></label>
          <ImageField name="imageUrl" label="Image (optional)" folder="vocational" defaultValue={p?.imageUrl || ''} />
          <label className="check"><input type="checkbox" name="published" defaultChecked={p ? p.published : true} /> Published on the website</label>
        </ActionForm>
      </div>
    </>
  );
}
