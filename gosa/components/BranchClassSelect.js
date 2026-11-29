'use client';

import { useState } from 'react';

// Branch first, then ONLY the classes of that branch (the server checks this again).
export default function BranchClassSelect({ branches, branchId = '', classId = '', branchName = 'branchId', classNameField = 'classId', required = true, allowAllClasses = false }) {
  const [b, setB] = useState(branchId || (branches.length === 1 ? branches[0].id : ''));
  const branch = branches.find((x) => x.id === b);
  return (
    <>
      <label className="field"><span className={'lbl' + (required ? ' req' : '')}>Branch</span>
        <select name={branchName} required={required} value={b} onChange={(e) => setB(e.target.value)}>
          <option value="" disabled>Select a branch</option>
          {branches.map((x) => (<option key={x.id} value={x.id}>{x.name}</option>))}
        </select>
      </label>
      <label className="field"><span className={'lbl' + (required ? ' req' : '')}>Class</span>
        <select name={classNameField} required={required} defaultValue={branch?.classes.some((c) => c.id === classId) ? classId : ''} key={b} disabled={!branch}>
          <option value="" disabled={!allowAllClasses}>{branch ? (allowAllClasses ? 'All classes' : 'Select a class') : 'Choose a branch first'}</option>
          {(branch?.classes || []).map((c) => (<option key={c.id} value={c.id}>{c.name}{c.active === false ? ' (inactive)' : ''}</option>))}
        </select>
      </label>
    </>
  );
}
