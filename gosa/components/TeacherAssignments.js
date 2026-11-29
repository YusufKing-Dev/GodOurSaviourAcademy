import ActionForm from '@/components/ActionForm';

// One checkbox per class, and under each class the subjects of that class.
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
                  {c.classSubjects.length === 0 ? <span className="muted small">No subjects assigned to this class yet.</span> : (
                    <div className="checks">
                      {c.classSubjects.filter((cs) => cs.subject.active).map((cs) => (
                        <label key={cs.subject.id} className="check small"><input type="checkbox" name="ts" value={`${c.id}:${cs.subject.id}`} defaultChecked={pset.has(`${c.id}:${cs.subject.id}`)} /> {cs.subject.name}</label>
                      ))}
                    </div>
                  )}
                </fieldset>
              ))}
            </div>
          )}
        </div>
      ))}
    </ActionForm>
  );
}
