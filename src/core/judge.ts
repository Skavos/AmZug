import type { Chess } from 'chessops/chess';
import { after, ending, fenOf, say } from './chess.ts';
import type { Engines, Line } from './engines.ts';
import { achieves, blame, fails, praise, type Said } from './why.ts';
import { cpOf, win } from './win.ts';

/** How deep the app looks. Enough to be right about everything a club player can see, quick enough for a phone. */
export const LOOK = 'depth 13';
export const points = (l: Pick<Line, 'cp'>): number => win(l.cp);

/** Points for the side that just moved, after its move. */
export async function kept(next: Chess, e: Engines): Promise<{ points: number; reply: Line | null }> {
  const end = ending(next);
  if (end) return { points: end === 'mate' ? 100 : 50, reply: null };
  const reply = (await e.lines(fenOf(next), LOOK))[0]!;
  return { points: 100 - points(reply), reply };
}
/** Two searches of the same position differ by a few points. More than that means that one of them missed something. */
export const DOUBT = 10;
/** What a move gave away, in points of a hundred. Both sides of the comparison come from searches of the same depth. */
export interface Verdict { loss: number; best: Line; reply: Line | null; before: number; after: number }
export async function judge(pos: Chess, uci: string, e: Engines, best?: Line): Promise<Verdict> {
  const b = best ?? (await e.lines(fenOf(pos), LOOK))[0]!, k = await kept(after(pos, uci), e);
  let before = points(b);
  // Before anybody is stopped, the better move has to prove itself from the other side as well.
  if (uci !== b.uci && before - k.points > DOUBT) before = Math.min(before, (await kept(after(pos, b.uci), e)).points);
  return { loss: uci === b.uci ? 0 : Math.max(0, before - k.points), best: b, reply: k.reply, before, after: k.points };
}

/**
 * How much a move may cost and still count as good. Less than that nobody notices over the board, and the engine's
 * favourite is often not the move one should learn.
 */
export const GOOD = 6;
/** From here on it is a serious mistake. Stronger players are measured by smaller ones. */
export const slip = (strength: number): number => (strength < 1200 ? 22 : strength < 1600 ? 18 : 14);

export interface Advice { uci: string; /** How many people a bit above the player's level find a good move here. */ findable: number; /** How many of them avoid a serious mistake here. */ safe: number; good: string[]; line: Line; /** What it is worth after both searches. */ worth: number }
/**
 * The move worth learning here: of all good ones the one that people slightly above the player's level find most often.
 * If the engine's first choice is far better than what they see, that is said by a low `findable`.
 */
export async function suited(h: readonly Chess[], strength: number, e: Engines, best?: Line): Promise<Advice> {
  const pos = h.at(-1)!, level = Math.round(Math.max(1100, Math.min(1900, strength + 200)) / 100) * 100, c = await e.policy(level, h);
  const look = [...new Set([...(best ? [best.uci] : []), ...c.slice(0, 6).filter((x) => x.p > 0.03).map((x) => x.uci)])];
  const all = await e.lines(fenOf(pos), LOOK, look.length + 1), seen = new Map(all.map((l) => [l.uci, l]));
  const missing = look.filter((u) => !seen.has(u));
  if (missing.length) for (const l of await e.lines(fenOf(pos), LOOK, missing.length, missing)) seen.set(l.uci, l);
  const p = (u: string): number => c.find((x) => x.uci === u)?.p ?? 0;
  let top = 0, good: Line[] = [];
  const sure = new Set<string>();
  // The move is only recommended once a search from the other side agrees. Otherwise the next one is looked at.
  for (;;) {
    top = Math.max(...[...seen.values()].map(points)); good = [...seen.values()].filter((l) => top - points(l) < GOOD).sort((a, b) => p(b.uci) - p(a.uci));
    const l = good[0]!; if (sure.has(l.uci)) break;
    const k = await kept(after(pos, l.uci), e); sure.add(l.uci);
    if (points(l) > k.points) seen.set(l.uci, { ...l, mate: points(l) - k.points > DOUBT ? null : l.mate, cp: cpOf(k.points) });
  }
  const known = [...seen.values()].reduce((s, l) => s + p(l.uci), 0), safe = [...seen.values()].filter((l) => top - points(l) < slip(strength)).reduce((s, l) => s + p(l.uci), 0);
  return { uci: good[0]!.uci, safe: known > 0 ? safe / known : 1, findable: good.reduce((s, l) => s + p(l.uci), 0), good: good.map((l) => l.uci), line: good[0]!, worth: points(good[0]!) };
}

/** Why this move was a mistake, in one or two sentences. Empty when nothing certain can be said. */
export function reproach(pos: Chess, uci: string, reply: Line | null): Said {
  if (!reply) return { motif: null, text: '', cause: 'other', costs: null };
  const next = after(pos, uci);
  return blame(fails(pos, uci, reply.pv, reply.mate), say(next, reply.uci));
}
/** What a strong move achieves. */
export const merit = (pos: Chess, l: Pick<Line, 'pv' | 'mate'>): Said => praise(achieves(pos, l.pv, l.mate));
