'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { SCOPE_COOKIE } from '@/lib/branch';

// Admin branch selector: "all" or a real branch id. Anything else becomes "all".
export async function setBranchScope(value) {
  await requireUser('ADMIN');
  const v = String(value || 'all');
  const ok = v !== 'all' && (await prisma.branch.findUnique({ where: { id: v }, select: { id: true } }));
  cookies().set(SCOPE_COOKIE, ok ? v : 'all', { httpOnly: true, sameSite: 'lax', path: '/admin', maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === 'production' });
  revalidatePath('/admin', 'layout');
  return { ok: true };
}
