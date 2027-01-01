import { fenOf, type Color } from './chess.ts';
import { stationById } from './foes.ts';
import { dayOf } from './memory.ts';
import { positions } from './review.ts';
import type { Game, Save } from './save.ts';
import { course } from './scenes.ts';

/**
 * Games in which the player stood better for a while and did not win. Winning what is won is a skill of its own, and it
 * is practised best where it went wrong. So the short game starts there, before any position from other people's games.
 */
export interface Lead { fen: string; side: Color; /** Points of the player there. */ from: number; /** The opponent of that game and how it ended. */ foe: string; score: number }
/** From here on somebody stands so well that it should be enough. */
export const AHEAD = 78;
/** How many own moves before the lead was last there. The mistake is then among the eight moves, but not the first one. */
const BEFORE = 3;
/** A place comes once more when it went wrong again, then it is enough. */
const TRIES = 2;

/** Number of the half move where it starts. Null when there never was a lead that lasted longer than one own move. */
export function placeIn(g: Pick<Game, 'start' | 'side' | 'score' | 'short' | 'curve'>): number | null {
  if (!g.curve || g.short || g.score === 1) return null;
  const first = (g.start.split(' ')[1] === 'w') === (g.side === 'white') ? 0 : 1, curve = g.curve, own = curve.map((_, i) => i).filter((i) => i % 2 === first);
  const last = own.findLastIndex((i) => curve[i]! >= AHEAD);
  let at = last;
  while (at > 0 && last - at < BEFORE && curve[own[at - 1]!]! >= AHEAD) at--;
  return last > 0 && at < last ? own[at]! : null;
}
const known = new WeakMap<object, string>();
/** Empty when the moves of a damaged save do not fit together. */
function fenAt(g: Game, n: number): string {
  let f = known.get(g);
  if (f === undefined) { try { f = fenOf(positions({ start: g.start, moves: g.moves.slice(0, n) }).at(-1)!); } catch { f = ''; } known.set(g, f); }
  return f;
}
const held = (g: Game): boolean => (g.short?.to !== undefined && g.end === 'short' ? course(g.short.from, g.short.to) !== 'schlechter' : g.score === 1);
/** The next one of these places, the newest game first. Never on the same day: by then the moves are no longer fresh. */
export function leadOf(s: Save, now: number): Lead | null {
  const today = dayOf(now), open: { lead: Lead; tries: number }[] = [];
  for (const [i, g] of [...s.games.entries()].reverse()) {
    const n = g.day < today && stationById(g.foe) ? placeIn(g) : null;
    if (n === null) continue;
    const later = s.games.slice(i + 1), path = g.moves.slice(0, n).join();
    // Played on from the look back and won: that settles it.
    if (later.some((x) => x.score === 1 && x.start === g.start && x.moves.length > n && x.moves.slice(0, n).join() === path)) continue;
    const fen = fenAt(g, n);
    if (!fen) continue;
    const tries = later.filter((x) => x.start === fen);
    if (tries.some(held) || tries.length >= TRIES || tries.some((x) => x.day === today)) continue;
    open.push({ lead: { fen, side: g.side, from: g.curve![n]!, foe: g.foe, score: g.score }, tries: tries.length });
  }
  return open.sort((a, b) => a.tries - b.tries)[0]?.lead ?? null;
}
