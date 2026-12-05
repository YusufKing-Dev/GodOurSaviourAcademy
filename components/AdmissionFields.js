'use client';

import { useState } from 'react';

// Branch first, then only the classes that exist in that branch.
export default function AdmissionFields({ branches }) {
  const [branchId, setBranchId] = useState(branches.length === 1 ? branches[0].id : '');
  const branch = branches.find((b) => b.id === branchId);
  return (
    <>
      <label className="field"><span className="lbl req">Preferred branch</span>
        <select name="branchId" required value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="" disabled>Select a branch</option>
          {branches.map((b) => (<option key={b.id} value={b.id}>{b.name}{b.address ? ` (${b.address.slice(0, 40)}${b.address.length > 40 ? '…' : ''})` : ''}</option>))}
        </select>
      </label>
      <label className="field"><span className="lbl req">Class applying for</span>
        <select name="classApplying" required defaultValue="" key={branchId} disabled={!branch}>
          <option value="" disabled>{branch ? 'Select a class' : 'Choose a branch first'}</option>
          {(branch?.levels || []).map((lv) => (
            <optgroup key={lv.name} label={lv.name}>
              {lv.classes.map((c) => (<option key={c} value={c}>{c}</option>))}
            </optgroup>
          ))}
        </select>
      </label>
    </>
  );
}
