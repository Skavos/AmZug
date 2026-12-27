import type { Chess } from 'chessops/chess';
import { fenOf, read } from './chess.ts';
import type { Engines, Line } from './engines.ts';
import { LOOK, points, slip } from './judge.ts';
import { mindOf } from './player.ts';
import { median, type Play } from './review.ts';

/** From here on it is worth taking time, see docs/PRUEFUNG.md. */
export const HARD = 30;
/** Tips in one game. Halt comes by itself, a tip has to be asked for, and help on demand takes away part of the learning. */
export const TIPS = 3;
/** Tips that are left before half move `n`. Asking again in the same place is free, that one has been paid for. */
export function tips(asked: readonly number[] = [], n: number): { left: number; free: boolean } {
  const free = asked.includes(n);
  return { left: Math.max(0, TIPS - asked.length), free };
}
/**
 * Where thinking pays. Out of 100 people as strong as the player, how many make a serious mistake in this position?
 * Overlooking a win counts as well as walking into something, so the number never says which of the two it is.
 */
export async function risk(h: readonly Chess[], strength: number, e: Engines, best: Line): Promise<number> {
  const pos = h.at(-1)!, top = points(best);
  // Decided either way: nothing here is worth minutes.
  if (top <= 12 || top - slip(strength) < 0) return 0;
  const mind = mindOf(strength), c = (await e.policy(mind.level, h, mind.heat)).slice(0, 7).filter((x) => x.p > 0.02);
  const seen = new Map((await e.lines(fenOf(pos), LOOK, c.length, c.map((x) => x.uci))).map((l) => [l.uci, points(l)])), most = Math.max(top, ...seen.values());
  let bad = 0, all = 0;
  for (const x of c) { const p = seen.get(x.uci); if (p === undefined) continue; all += x.p; if (most - p >= slip(strength) && p <= 88) bad += x.p; }
  return all ? (100 * bad) / all : 0;
}

/** Seconds for a move where thinking was worth it and everywhere else in one game. Null when there is too little of either. */
export function pace(g: Play & { hard?: number[] }): { hard: number; other: number; places: number } | null {
  const first = read(g.start).turn === g.side ? 0 : 1, a: number[] = [], b: number[] = [];
  g.times.forEach((t, i) => { (g.hard?.includes(first + 2 * i) ? a : b).push(t); });
  return a.length < 2 || b.length < 6 ? null : { hard: Math.round(median(a)!), other: Math.round(median(b)!), places: a.length };
}
