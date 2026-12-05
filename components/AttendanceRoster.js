'use client';

import { useState } from 'react';

const OPTIONS = [['PRESENT', 'Present'], ['ABSENT', 'Absent'], ['LATE', 'Late']];

// One row per pupil with Present / Absent / Late. Every pupil must be marked before saving.
export default function AttendanceRoster({ students, initial = {} }) {
  const [vals, setVals] = useState(() => ({ ...initial }));
  const set = (id, v) => setVals((o) => ({ ...o, [id]: v }));
  const markAll = (v) => setVals(Object.fromEntries(students.map((s) => [s.id, v])));
  const unmarked = students.filter((s) => !vals[s.id]).length;

  return (
    <div className="roster">
      <div className="row" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-small btn-outline" onClick={() => markAll('PRESENT')}>Mark everyone present</button>
        <span className="muted small">{unmarked ? `${unmarked} not marked yet` : 'Everyone is marked'}</span>
      </div>
      <div className="table-wrap">
        <table className="rtable">
          <thead><tr><th>#</th><th>Pupil</th><th>Attendance</th></tr></thead>
          <tbody>
            {students.map((s, i) => (
              <tr key={s.id}>
                <td data-label="#">{i + 1}</td>
                <td data-label="Pupil"><strong>{s.name}</strong><br /><span className="muted small">{s.admissionNo}</span></td>
                <td data-label="Attendance" className="wide">
                  <div className="seg" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
                    {OPTIONS.map(([v, label]) => (
                      <label key={v} className={'seg-opt ' + v.toLowerCase() + (vals[s.id] === v ? ' on' : '')}>
                        <input type="radio" name={'st_' + s.id} value={v} checked={vals[s.id] === v} onChange={() => set(s.id, v)} required />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
