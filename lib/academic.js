import { cache } from 'react';
import { prisma } from './db';
import { getSettings } from './settings';
import { TERM_NAMES } from './utils';

export const getCurrent = cache(async () => {
  const session = await prisma.academicSession.findFirst({ where: { isCurrent: true } });
  const term = session
    ? await prisma.term.findFirst({ where: { sessionId: session.id, isCurrent: true } })
    : null;
  return { session, term, termName: term ? TERM_NAMES[term.number] : null };
});

export const getGradeBands = cache(async () =>
  prisma.gradeBand.findMany({ orderBy: { minScore: 'desc' } })
);

export async function getScoreLimits() {
  const s = await getSettings();
  // 1st CA + 2nd CA = the old single CA. If only the old total is saved, split it in two.
  const oldTotal = Number(s.maxCA) || 40;
  const set1 = Number(s.maxCA1), set2 = Number(s.maxCA2);
  const maxCA1 = set1 > 0 && set2 > 0 ? set1 : Math.ceil(oldTotal / 2);
  const maxCA2 = set1 > 0 && set2 > 0 ? set2 : oldTotal - maxCA1;
  const maxCA = maxCA1 + maxCA2;
  const maxExam = Number(s.maxExam) || 60;
  return { maxCA1, maxCA2, maxCA, maxExam, maxTotal: maxCA + maxExam };
}

export function gradeFor(total, bands) {
  if (total == null || Number.isNaN(total)) return { grade: null, remark: null };
  const t = Math.round(total);
  const b = bands.find((x) => t >= x.minScore && t <= x.maxScore);
  return b ? { grade: b.grade, remark: b.remark } : { grade: null, remark: null };
}