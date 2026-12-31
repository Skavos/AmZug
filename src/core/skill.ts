import type { Motif } from './why.ts';

/**
 * What the app believes about the player's eye for the board: one general strength and a difference for every motif,
 * each with its uncertainty. Every solved or missed task moves them by Bayes' rule (logistic model as in chess ratings).
 */
export interface Belief { m: number; v: number }
export interface Skill { all: Belief; by: Partial<Record<Motif, Belief & { n: number; right: number }>>; /** How much better somebody is at avoiding traps than at finding chances. How hard chances are was measured with people, for traps it is only calculated. */ traps?: Belief }

const S = 400 / Math.LN10;
/** How different motifs usually are within one person. */
const SPREAD = 110, UNSURE = 250;
/** Everybody learns, so nothing is ever known for good. */
const DRIFT = 5, PER_DAY = 14, WIDEST = 260;

export const newSkill = (m: number, sd = 230): Skill => ({ all: { m, v: sd * sd }, by: {} });
export const part = (s: Skill, k: Motif | null): Belief => (k && s.by[k]) || { m: 0, v: SPREAD * SPREAD };
const caution = (s: Skill, kind: Item['kind']): Belief => (kind === 'trap' ? s.traps ?? { m: 0, v: UNSURE * UNSURE } : { m: 0, v: 0 });
export const strengthIn = (s: Skill, k: Motif | null): number => s.all.m + part(s, k).m;

export interface Item { level: number; motif: Motif | null; kind?: 'chance' | 'trap'; /** Share that gets it right without seeing anything. */ guess?: number }
/** The chance that this player gets it right. The uncertainty pulls it towards the middle. */
export function chance(s: Skill, t: Item): number {
  const g = t.guess ?? 0, k = part(s, t.motif), c = caution(s, t.kind), v = s.all.v + k.v + c.v;
  const z = (s.all.m + k.m + c.m - t.level) / S / Math.sqrt(1 + (Math.PI * v) / (8 * S * S));
  return g + (1 - g) / (1 + Math.exp(-z));
}
export function learn(s: Skill, t: Item, right: boolean): Skill {
  const g = t.guess ?? 0, k = part(s, t.motif), c = caution(s, t.kind), va = s.all.v + DRIFT ** 2, vk = k.v + DRIFT ** 2, vc = c.v && c.v + DRIFT ** 2;
  const q = 1 / (1 + Math.exp(-(s.all.m + k.m + c.m - t.level) / S)), p = g + (1 - g) * q, slope = ((1 - g) * q * (1 - q)) / S;
  const gain = slope / (slope * slope * (va + vk + vc) + p * (1 - p)), miss = (right ? 1 : 0) - p;
  const next: Skill = { all: { m: s.all.m + va * gain * miss, v: va * (1 - va * gain * slope) }, by: { ...s.by }, ...(vc ? { traps: { m: c.m + vc * gain * miss, v: vc * (1 - vc * gain * slope) } } : s.traps && { traps: s.traps }) };
  if (t.motif) {
    const old = s.by[t.motif];
    next.by[t.motif] = { m: k.m + vk * gain * miss, v: Math.min(SPREAD ** 2, vk * (1 - vk * gain * slope)), n: (old?.n ?? 0) + 1, right: (old?.right ?? 0) + +right };
  }
  // What all motifs have in common belongs to the general strength. Otherwise somebody who improves everywhere would seem to have only strong points.
  const seen = Object.values(next.by), n = seen.reduce((x, y) => x + y.n, 0), mean = seen.reduce((x, y) => x + y.n * y.m, 0) / (n + 30);
  next.all.m += mean;
  for (const [key, x] of Object.entries(next.by)) next.by[key as Motif] = { ...x, m: x.m - mean };
  return next;
}
/** The level a task needs for this chance, the other way round from `chance`. */
export function levelFor(s: Skill, k: Motif | null, p: number, kind?: Item['kind']): number {
  const b = part(s, k), c = caution(s, kind), v = s.all.v + b.v + c.v;
  return s.all.m + b.m + c.m - Math.log(p / (1 - p)) * S * Math.sqrt(1 + (Math.PI * v) / (8 * S * S));
}
/** After a break the app is less sure. It does not assume anything was forgotten. */
export const rest = (s: Skill, days: number): Skill => ({ ...s, all: { ...s.all, v: Math.min(WIDEST ** 2, s.all.v + PER_DAY ** 2 * Math.max(0, days)) } });

/** Change in the estimate for a chance at the same reference level, in whole percentage points.
 * The general estimate also moves unrelated motifs. Require a new unassisted success in this one. */
export function increased(before: Skill, now: Skill, motif: Motif, level: number): { was: number; is: number } | null {
  if ((now.by[motif]?.right ?? 0) <= (before.by[motif]?.right ?? 0)) return null;
  if (strengthIn(now, motif) - strengthIn(before, motif) <= 8) return null;
  const estimate = (s: Skill): number => Math.round(100 * chance(s, { level, motif, kind: 'chance' }));
  const was = estimate(before), is = estimate(now);
  return is > was ? { was, is } : null;
}
