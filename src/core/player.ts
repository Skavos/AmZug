import type { Choice } from './net.ts';
import { draw, type Rng } from './rng.ts';

/**
 * How an opponent chooses. It starts from what people of a level play there (Maia).
 * `heat` above 1 makes odd moves more likely, below 1 less likely.
 * `sight` adds a look ahead: the higher, the fewer points it gives away. 0 is none.
 */
export interface Mind { level: number; heat: number; sight: number }

/** Moves worth a look ahead: all that somebody would really play. */
export const candidates = (c: readonly Choice[], n = 8): string[] => c.filter((x, i) => i < n && x.p > 0.004).map((x) => x.uci);
/** `points` says how many points in a hundred each looked-at move keeps. Without it only habit counts. */
export function choose(c: readonly Choice[], mind: Mind, r: Rng, points?: ReadonlyMap<string, number>): string {
  if (!mind.sight || !points?.size) return draw(c, (x) => x.p, r).uci;
  const best = Math.max(...points.values());
  return draw(c.filter((x) => points.has(x.uci)), (x) => x.p * Math.exp((points.get(x.uci)! - best) * mind.sight), r).uci;
}

/** Strength on the way to a mind. Measured with `tools/matches.ts`: neighbours meet with the odds the numbers promise. */
const HEAT: [number, number][] = [[400, 4.6], [600, 3.4], [800, 2.5], [1000, 1.85], [1200, 1.45], [1400, 1.14], [1500, 1]];
const SIGHT: [number, number][] = [[1500, 0], [1600, 0.008], [1700, 0.025], [1900, 0.052], [2100, 0.1], [2300, 0.18], [2500, 0.31]];
export const WEAKEST = 400, STRONGEST = 2500;
export function along(t: readonly (readonly [number, number])[], x: number): number {
  if (x <= t[0]![0]) return t[0]![1];
  const i = t.findIndex(([k]) => k >= x);
  if (i < 0) return t.at(-1)![1];
  const [a, u] = t[i - 1]!, [b, v] = t[i]!;
  return u + (v - u) * (x - a) / (b - a);
}
/** An opponent of this strength. The habits come from people of that level, seeing further or less far does the rest. */
export const mindOf = (strength: number): Mind => ({ level: Math.round(Math.max(1100, Math.min(1900, strength)) / 100) * 100, heat: along(HEAT, strength), sight: along(SIGHT, strength) });
