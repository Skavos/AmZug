import type { Chess } from 'chessops/chess';
import { after, ending, fenOf, read, type Color } from './chess.ts';
import type { Engines, Line } from './engines.ts';
import { LOOK, merit, points, reproach, slip, suited } from './judge.ts';
import type { Cause, Tally } from './aim.ts';
import { SAME } from './scenes.ts';
import type { Sign } from './steps.ts';
import type { Motif } from './why.ts';

/** A finished or running game. Everything the app keeps of it. */
export interface Play { start: string; moves: string[]; side: Color; /** Seconds for each own move. */ times: number[] }
/** All positions of a game, from the first to the present one. */
export function positions(p: Pick<Play, 'start' | 'moves'>): Chess[] {
  const h = [read(p.start)];
  for (const m of p.moves) h.push(after(h.at(-1)!, m));
  return h;
}

/** One moment of a game worth solving again. */
export interface Moment {
  /** Number of the half move that went wrong. */
  ply: number;
  played: string;
  /** The move to learn, and all others that are as good. */
  better: string;
  good: string[];
  loss: number;
  /** Points before and after, seen from the player. */
  from: number;
  to: number;
  why: string;
  gain: string;
  /** The better line, and how the mistake was used, each from its first move. */
  line: string[];
  reply: string[];
  motif: Motif | null;
  findable: number;
  /** Played much faster than the player's other moves. */
  hasty: boolean;
  /** After this move the game was never level again. */
  turning: boolean;
}
export interface Review {
  /** Points for the player after every half move, the first is the start. */
  curve: number[];
  moments: Moment[];
  /** Average points given away per own move, without the decided stretches. */
  accuracy: { loss: number; moves: number };
  /** What the game showed besides its result. */
  tally: Tally;
  /** Moves worth a sign, by the number of the half move. Few on purpose: a sign at every move would say nothing. */
  signs: { n: number; is: Sign }[];
}

/** What the engine thinks of every position. Usually already there when the game ends, because it was collected on the way. */
export async function evaluate(h: readonly Chess[], e: Engines, have: (Line | null | undefined)[] = [], tick?: (done: number) => void): Promise<(Line | null)[]> {
  const out: (Line | null)[] = [];
  for (const [i, pos] of h.entries()) {
    out.push(have[i] !== undefined ? have[i]! : ending(pos) ? null : (await e.lines(fenOf(pos), LOOK))[0]!);
    tick?.(i + 1);
  }
  return out;
}
const worth = (pos: Chess, l: Line | null): number => (l ? points(l) : pos.isCheckmate() ? 0 : 50);

export const MOST = 3;
/** Which mistakes to show: the ones that cost something, that could be found at this level, and that came while there was still something to lose. */
export async function review(p: Play & { halts?: { n: number; cause: Cause }[] }, strength: number, e: Engines, values?: (Line | null)[]): Promise<Review> {
  const h = positions(p), v = values ?? await evaluate(h, e), curve = h.map((pos, i) => { const x = worth(pos, v[i]!); return pos.turn === p.side ? x : 100 - x; });
  const mine = h.slice(0, -1).map((_, i) => i).filter((i) => h[i]!.turn === p.side);
  const lossAt = (i: number): number => (v[i] && p.moves[i] === v[i]!.uci ? 0 : Math.max(0, curve[i]! - curve[i + 1]!));
  const limit = slip(strength), open = mine.filter((i) => curve[i]! > 8 && curve[i]! < 95), usual = median(p.times) ?? 0;
  const tally: Tally = { own: open.length, slips: {}, given: 0, taken: 0, clean: 0 };
  const signs: Review['signs'] = [], near: { n: number; w: number }[] = [];
  let run = 0;
  for (const i of open) {
    // What the opponent gave away with the move before, as long as it still mattered.
    const gift = i > 0 && curve[i - 1]! < 88 ? curve[i]! - curve[i - 1]! : 0, lost = lossAt(i), slipped = lost >= limit;
    // A mistake that Halt stopped was made all the same, though it is no longer among the moves.
    const stopped = p.halts?.find((x) => x.n === i);
    if (stopped) tally.slips[stopped.cause] = (tally.slips[stopped.cause] ?? 0) + 1;
    if (gift >= limit) { tally.given++; signs.push({ n: i - 1, is: 'fehler' }); if (!stopped && !slipped && lost <= gift / 2) { tally.taken++; signs.push({ n: i, is: 'stark' }); } }
    if (slipped) signs.push({ n: i, is: 'fehler' }); else if (lost >= limit / 2) near.push({ n: i, w: lost });
    if (slipped) {
      const cause: Cause = gift >= limit && curve[i + 1]! >= curve[i - 1]! - SAME ? 'missed' : reproach(h[i]!, p.moves[i]!, v[i + 1] ?? null).cause ?? 'other';
      tally.slips[cause] = (tally.slips[cause] ?? 0) + 1;
    }
    run = slipped || stopped ? 0 : run + 1; tally.clean = Math.max(tally.clean, run);
  }
  // The last own move after which the player was never again near level, although before it he was.
  const turning = mine.findLast((i) => curve[i]! >= 40 && curve[i + 1]! < 40 && lossAt(i) >= limit && curve.slice(i + 1).every((x) => x < 45)) ?? -1;
  const candidates = mine.filter((i) => lossAt(i) >= limit).map((i) => ({ i, w: lossAt(i) * (curve[i]! < 12 ? 0.3 : 1) + (i === turning ? 25 : 0) })).sort((a, b) => b.w - a.w).slice(0, 7);
  const found: (Moment & { w: number })[] = [];
  for (const { i, w } of candidates) {
    const a = await suited(h.slice(0, i + 1), strength, e, v[i]!), why = reproach(h[i]!, p.moves[i]!, v[i + 1] ?? null), gain = merit(h[i]!, a.line);
    // The better move has to be clearly better after the closer look too.
    if (a.worth - curve[i + 1]! < limit * 0.6) continue;
    // Nobody at this level sees it, and nothing can be said about it: showing it teaches nothing.
    if (a.good.includes(p.moves[i]!) || (a.findable < 0.08 && !why.text) || (!why.text && !gain.text)) continue;
    const t = p.times[mine.indexOf(i)];
    found.push({ ply: i, played: p.moves[i]!, better: a.uci, good: a.good, loss: lossAt(i), from: curve[i]!, to: curve[i + 1]!, why: why.text, gain: gain.text, line: [...a.line.pv], reply: [...(v[i + 1]?.pv ?? [])], motif: gain.motif ?? why.motif, findable: a.findable, hasty: t !== undefined && t < 3 && usual > 5, turning: i === turning, w: w * (0.35 + Math.min(1, a.findable * 1.5)) });
  }
  const moments = found.sort((a, b) => b.w - a.w).slice(0, MOST).sort((a, b) => a.ply - b.ply).map(({ w: _, ...m }) => m);
  signs.push(...near.sort((a, b) => b.w - a.w).slice(0, MOST).map(({ n }) => ({ n, is: 'ungenau' as const })));
  return { curve, moments, tally, signs: signs.sort((a, b) => a.n - b.n), accuracy: { loss: open.length ? open.reduce((s, i) => s + Math.min(50, lossAt(i)), 0) / open.length : 0, moves: open.length } };
}
export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}
/** The number of a move as chess players count, such as `12.` or `12…` without the dots. */
export const number = (ply: number): number => Math.floor(ply / 2) + 1;
