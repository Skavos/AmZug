import type { Motif } from './why.ts';

/**
 * What the app believes about the player's eye for the board: one general strength and a difference for every motif,
 * each with its uncertainty. Every solved or missed task moves them by Bayes' rule (logistic model as in chess ratings).
 */
export interface Belief { m: number; v: number }
export interface Skill { all: Belief; by: Partial<Record<Motif, Belief & { n: number; right: number }>>; }

const S = 400 / Math.LN10;
/** How different motifs usually are within one person. */
const SPREAD = 110;
/** Everybody learns, so nothing is ever known for good. */
const DRIFT = 5, PER_DAY = 14, WIDEST = 260;

export const newSkill = (m: number, sd = 230): Skill => ({ all: { m, v: sd * sd }, by: {} });
export const part = (s: Skill, k: Motif | null): Belief => (k && s.by[k]) || { m: 0, v: SPREAD * SPREAD };
export const strengthIn = (s: Skill, k: Motif | null): number => s.all.m + part(s, k).m;

export interface Item { level: number; motif: Motif | null; /** Share that gets it right without seeing anything. */ guess?: number }
/** The chance that this player gets it right. The uncertainty pulls it towards the middle. */
export function chance(s: Skill, t: Item): number {
  const g = t.guess ?? 0, k = part(s, t.motif), v = s.all.v + k.v;
  const z = (s.all.m + k.m - t.level) / S / Math.sqrt(1 + (Math.PI * v) / (8 * S * S));
  return g + (1 - g) / (1 + Math.exp(-z));
}
export function learn(s: Skill, t: Item, right: boolean): Skill {
  const g = t.guess ?? 0, k = part(s, t.motif), va = s.all.v + DRIFT ** 2, vk = k.v + DRIFT ** 2;
  const q = 1 / (1 + Math.exp(-(s.all.m + k.m - t.level) / S)), p = g + (1 - g) * q, slope = ((1 - g) * q * (1 - q)) / S;
  const gain = slope / (slope * slope * (va + vk) + p * (1 - p)), miss = (right ? 1 : 0) - p;
  const next: Skill = { all: { m: s.all.m + va * gain * miss, v: va * (1 - va * gain * slope) }, by: { ...s.by } };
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
export function levelFor(s: Skill, k: Motif | null, p: number): number {
  const b = part(s, k), v = s.all.v + b.v;
  return s.all.m + b.m - Math.log(p / (1 - p)) * S * Math.sqrt(1 + (Math.PI * v) / (8 * S * S));
}
/** After a break the app is less sure. It does not assume anything was forgotten. */
export const rest = (s: Skill, days: number): Skill => ({ ...s, all: { ...s.all, v: Math.min(WIDEST ** 2, s.all.v + PER_DAY ** 2 * Math.max(0, days)) } });
