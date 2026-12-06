import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const TRAIT_KINDS = { AFFECTIVE: 'Affective traits', PSYCHOMOTOR: 'Psychomotor traits' };

// The rating scale printed on result sheets. One line each: "value | meaning".
export const DEFAULT_TRAIT_SCALE = [
  '5 | Excellent degree of observable trait',
  '4 | Good level of observable trait',
  '3 | Fair but acceptable level of observable trait',
  '2 | Poor level of observable trait',
  '1 | No observable trait',
].join('\n');

export function parseScale(text) {
  const rows = String(text || DEFAULT_TRAIT_SCALE)
    .split(/\r?\n/)
    .map((l) => l.split('|'))
    .filter((p) => p.length >= 2 && /^\d$/.test(p[0].trim()) && p.slice(1).join('|').trim())
    .map((p) => ({ value: Number(p[0].trim()), text: p.slice(1).join('|').trim() }))
    .sort((a, b) => b.value - a.value);
  return rows.length ? rows : parseScale(DEFAULT_TRAIT_SCALE);
}

export async function getTraitScale() {
  const s = await getSettings();
  return parseScale(s.traitScale);
}

// Active traits, grouped, in the order the administrator set.
export async function getActiveTraits() {
  const all = await prisma.trait.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  return {
    affective: all.filter((t) => t.kind === 'AFFECTIVE'),
    psychomotor: all.filter((t) => t.kind === 'PSYCHOMOTOR'),
  };
}
