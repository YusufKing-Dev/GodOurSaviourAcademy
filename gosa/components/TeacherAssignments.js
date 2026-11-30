import ActionForm from '@/components/ActionForm';

// One checkbox per class. A teacher takes every subject of the classes ticked, shown under each class.
// branches: [{ id, name, classes: [{ id, name, classSubjects: [{ subject: {id,name,active} }] }] }]
export default function TeacherAssignments({ action, branches, classIds, pairs }) {
  const cset = new Set(classIds);
  const pset = new Set(pairs);
  const any = branches.some((b) => b.classes.length > 0);
  if (!any) return <p className="muted">Add this teacher to a branch that has classes first.</p>;
  return (
    <ActionForm action={action} submit="Save assignments" className="stack">
      {branches.map((b) => (
        <div key={b.id}>
          <h3>{b.name}</h3>
          {b.classes.length === 0 ? <p className="muted small">No active classes in this branch yet.</p> : (
            <div className="assign-grid">
              {b.classes.map((c) => (
                <fieldset key={c.id} className="assign-class">
                  <label className="check"><input type="checkbox" name="classIds" value={c.id} defaultChecked={cset.has(c.id)} /> <strong>{c.name}</strong></label>
                  <span className="muted small">
                    {c.classSubjects.filter((cs) => cs.subject.active).length === 0
                      ? 'No subjects assigned to this class yet.'
                      : c.classSubjects.filter((cs) => cs.subject.active).map((cs) => cs.subject.name).join(', ')}
                  </span>
                </fieldset>
              ))}
            </div>
          )}
        </div>
      ))}
    </ActionForm>
  );
}