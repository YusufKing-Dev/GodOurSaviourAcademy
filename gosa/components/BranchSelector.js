'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setBranchScope } from '@/lib/actions/branch-scope';

// Administrator branch switcher: All Branches / Branch A / Branch B.
export default function BranchSelector({ branches, value }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <label className="branch-select">
      <span className="sr">Branch</span>
      <select
        value={value || 'all'}
        disabled={pending}
        aria-label="Choose branch"
        onChange={(e) => start(async () => { await setBranchScope(e.target.value); router.refresh(); })}
      >
        <option value="all">All Branches</option>
        {branches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
      </select>
    </label>
  );
}
