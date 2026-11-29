import ActionButton from '@/components/ActionButton';
import MaterialForm from '@/components/MaterialForm';
import { setMaterialPublished, deleteMaterial } from '@/lib/actions/library';
import { fmtDate } from '@/lib/utils';

const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// scope: 'admin' | 'teacher'. materials include class (with branch) and subject.
export default function MaterialList({ scope, materials, targets, showBranch = true }) {
  if (!materials.length) return <div className="empty"><strong>No materials yet</strong>Uploaded PDFs will be listed here.</div>;
  return (
    <div className="stack">
      {materials.map((m) => (
        <div key={m.id} className="card mat">
          <div className="mat-head">
            <div>
              <h3 style={{ margin: 0 }}>{m.title}</h3>
              <p className="muted small" style={{ margin: '4px 0 0' }}>
                {showBranch ? `${m.class.branch.name} · ` : ''}{m.class.name} · {m.subject.name} · {fmtDate(m.createdAt)} · {size(m.fileSize)}
                {m.uploadedBy ? ` · by ${m.uploadedBy}` : ''}
              </p>
            </div>
            <span className={'pill ' + (m.published ? 'green' : 'grey')}>{m.published ? 'Published' : 'Not published'}</span>
          </div>
          {m.description ? <p style={{ margin: '10px 0 0' }}>{m.description}</p> : null}
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn btn-small btn-outline" href={`/api/library/${m.id}`} target="_blank" rel="noopener noreferrer">Preview</a>
            <a className="btn btn-small btn-outline" href={`/api/library/${m.id}?download=1`}>Download</a>
            <ActionButton action={setMaterialPublished.bind(null, scope, m.id, !m.published)}>{m.published ? 'Unpublish' : 'Publish'}</ActionButton>
            <ActionButton action={deleteMaterial.bind(null, scope, m.id)} className="btn btn-small btn-danger" confirm="Delete this material and its PDF?">Delete</ActionButton>
          </div>
          <details className="mat-edit">
            <summary>Edit or replace the PDF</summary>
            <MaterialForm scope={scope} targets={targets} material={{ id: m.id, classId: m.classId, subjectId: m.subjectId, title: m.title, description: m.description, published: m.published }} />
          </details>
        </div>
      ))}
    </div>
  );
}
