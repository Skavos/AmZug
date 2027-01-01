import { after, other, type Chess, type Color } from './chess.ts';
import { play, settle } from './facts.ts';
import { marks, type Mark } from './marks.ts';
import { does } from './tell.ts';
import { blame, explain, fails, glance, type Loot, type Motif } from './why.ts';

/** What is worth a sign at a move. Everything else goes without one. */
export const SIGNS = ['gut', 'fehler', 'stark', 'ungenau'] as const;
export type Sign = (typeof SIGNS)[number];
/** One move with its own sentence. The sentence describes `to`, which is what stands on the board then. */
export interface Step { from: Chess; to: Chess; uci: string; own: boolean; sign?: Sign; text: string; marks: Mark[]; /** Not part of the line before, but another way from an earlier position. */ apart?: true }
export interface Walk { motif: Motif | null; loot: Loot | null; /** Whether something certain can be said about it. */ sure: boolean; steps: Step[] }

/** Longer than this nobody looks on. No task needs more until its win stands on the board. */
const MOST = 13;
/** A line up to where it is clear what it was good for. `least` half moves are always part of it. */
export const upTo = (pos: Chess, line: readonly string[], least = 1): string[] => { const r = play(pos, line); return r.line.slice(0, Math.min(MOST, Math.max(least, r.at.at(-1)!.isCheckmate() ? r.line.length : settle(r)))); };

/** A strong line move by move, seen by the one who plays it. */
export function solution(pos: Chess, line: readonly string[], least = 1, mate: number | null = null): Walk {
  const said = explain(pos, line, mate), all = upTo(pos, line, least), side = pos.turn;
  let p = pos;
  return { motif: said.motif, loot: said.loot, sure: said.text !== '', steps: all.map((uci, i) => {
    const from = p, to = after(p, uci), own = i % 2 === 0, see = own ? glance(from, line.slice(i)) : null, why = i ? see?.why : said.why;
    p = to;
    return { from, to, uci, own, text: why || does(from, uci, own), marks: see ? marks(see.about, to, side) : [] };
  }) };
}
/** A mistake and how the opponent uses it. `line` starts with the answer. */
export function refutation(pos: Chess, uci: string, line: readonly string[], mate: number | null = null): Walk {
  const next = after(pos, uci), said = blame(fails(pos, uci, line, mate)), foe = other(pos.turn);
  const slip: Step = { from: pos, to: next, uci, own: true, sign: 'fehler', text: does(pos, uci, true), marks: [] };
  // Without a certain reason only the answer itself is shown, not what somebody might do with it.
  const all = said.text ? upTo(next, line) : line.slice(0, 1);
  let p = next;
  return { motif: said.motif, loot: said.loot, sure: said.text !== '', steps: [slip, ...all.map((m, i): Step => {
    const from = p, to = after(p, m), own = i % 2 === 1, see = own ? null : i ? glance(from, line.slice(i), false) : said;
    p = to;
    return { from, to, uci: m, own, text: see?.why || does(from, m, own), marks: see ? marks(see.about, to, foe) : [] };
  })] };
}
/** The same steps, to be put behind others: they start again from an earlier position. */
export const apart = (steps: readonly Step[]): Step[] => steps.map((s, i) => (i ? s : { ...s, apart: true }));
/** A move on its own, such as another good one. */
export const single = (from: Chess, uci: string, side: Color, text: string, sign?: Sign, drawn: Mark[] = []): Step => ({ from, to: after(from, uci), uci, own: from.turn === side, text, marks: drawn, ...(sign ? { sign } : {}) });
