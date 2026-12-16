import { prisma } from '@/lib/db';
import { getCurrent } from '@/lib/academic';
import { getActiveTraits, getTraitScale } from '@/lib/traits';
import ActionForm from '@/components/ActionForm';
import { saveClassTraits } from '@/lib/actions/traits';
import { studentName } from '@/lib/utils';

// The form where ratings and the class teacher's remark are entered for a whole class.
// scope: 'teacher' | 'admin'. The caller has already checked the person may open the class.
export default async function ClassTraitsPanel({ scope, cls }) {
  const { term, session, termName } = await getCurrent();
  const [traits, scale] = await Promise.all([getActiveTraits(), getTraitScale()]);
  if (!term) return <div className="notice warn">The administrator has not set the current term yet.</div>;
  if (!traits.affective.length && !traits.psychomotor.length) {
    return <div className="notice warn">No traits have been set up yet. The administrator adds them under Report traits.</div>;
  }
  const students = await prisma.student.findMany({
    where: { classId: cls.id, branchId: cls.branchId, user: { active: true } },
    orderBy: [{ surname: 'asc' }, { firstName: 'asc' }],
  });
  if (!students.length) return <div className="empty"><strong>No students in this class yet</strong></div>;
  const [ratings, remarks] = await Promise.all([
    prisma.traitRating.findMany({ where: { termId: term.id, studentId: { in: students.map((s) => s.id) } } }),
    prisma.reportRemark.findMany({ where: { termId: term.id, studentId: { in: students.map((s) => s.id) } } }),
  ]);
  const rated = new Map(ratings.map((r) => [r.studentId + ':' + r.traitId, r.rating]));
  const remarkOf = Object.fromEntries(remarks.map((r) => [r.studentId, r.classTeacherRemark || '']));
  const daysOf = Object.fromEntries(remarks.map((r) => [r.studentId, r.daysPresent]));
  const doneCount = (sid) => ratings.filter((r) => r.studentId === sid).length;
  const totalTraits = traits.affective.length + traits.psychomotor.length;

  const group = (title, list, sid) => list.length === 0 ? null : (
    <div>
      <h4 className="trait-title">{title}</h4>
      <div className="trait-grid">
        {list.map((t) => (
          <label className="field" key={t.id}>
            <span className="lbl">{t.name}</span>
            <select name={`r_${sid}_${t.id}`} defaultValue={rated.get(sid + ':' + t.id) || ''}>
              <option value="">Not rated</option>
              {scale.map((r) => (<option key={r.value} value={r.value}>{r.value}</option>))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <strong>Rating scale</strong>
        <ul className="scale-legend">{scale.map((r) => (<li key={r.value}><b>{r.value}</b> {r.text}</li>))}</ul>
        <p className="muted small" style={{ margin: 0 }}>For {session.name}, {termName}. These ratings, the days present and the remark appear on each pupil’s result sheet.</p>
      </div>
      <ActionForm action={saveClassTraits.bind(null, scope, cls.id)} submit="Save ratings and remarks" className="stack">
        {students.map((s, i) => (
          <details key={s.id} className="trait-student" open={i === 0}>
            <summary>
              <strong>{studentName(s)}</strong>
              <span className={'pill ' + (doneCount(s.id) >= totalTraits ? 'green' : doneCount(s.id) > 0 ? 'yellow' : 'grey')}>{doneCount(s.id)}/{totalTraits} rated</span>
            </summary>
            <div className="stack" style={{ marginTop: 12 }}>
              {group('Affective traits', traits.affective, s.id)}
              {group('Psychomotor traits', traits.psychomotor, s.id)}
              <label className="field"><span className="lbl">Days present{term.daysOpen != null ? ` (school open ${term.daysOpen} days)` : ''}</span>
                <input name={'dp_' + s.id} inputMode="numeric" defaultValue={daysOf[s.id] ?? ''} maxLength={3} placeholder="e.g. 110" style={{ maxWidth: 160 }} />
              </label>
              <label className="field"><span className="lbl">Class teacher’s remark</span>
                <input name={'rem_' + s.id} defaultValue={remarkOf[s.id] || ''} maxLength={300} placeholder="Optional remark" />
              </label>
            </div>
          </details>
        ))}
      </ActionForm>
    </>
  );
}
