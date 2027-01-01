import { after, other, type Chess, type Color, type Role } from './chess.ts';
import { material, play, settle, VALUE } from './facts.ts';
import { marks, type Mark } from './marks.ts';
import { does } from './tell.ts';
import { balance, blame, explain, fails, glance, type Loot, type Motif } from './why.ts';

/** What is worth a sign at a move. Everything else goes without one. */
export const SIGNS = ['gut', 'fehler', 'stark', 'ungenau'] as const;
export type Sign = (typeof SIGNS)[number];
/** What stands beside the board at a move. `soon`: not yet, the moves after it lead there. */
export interface Hand { won: Role[]; lost: Role[]; soon: boolean }
/** One move with its own sentence. The sentence describes `to`, which is what stands on the board then. */
export interface Step { from: Chess; to: Chess; uci: string; own: boolean; sign?: Sign; text: string; marks: Mark[]; hand?: Hand; /** Not part of the line before, but another way from an earlier position. */ apart?: true }
export interface Walk { motif: Motif | null; loot: Loot | null; /** Whether something certain can be said about it. */ sure: boolean; steps: Step[] }

/** Longer than this nobody looks on. No task needs more until its win stands on the board. */
const MOST = 13;
/** A line up to where it is clear what it was good for. `least` half moves are always part of it. */
export const upTo = (pos: Chess, line: readonly string[], least = 1): string[] => { const r = play(pos, line); return r.line.slice(0, Math.min(MOST, Math.max(least, r.at.at(-1)!.isCheckmate() ? r.line.length : settle(r)))); };

/** The line as far as the idea goes: until its win stands, and without one until nothing hangs any more. */
const shown = (pos: Chess, line: readonly string[], least: number, loot: Loot | null): string[] => (loot ? line.slice(0, Math.max(least, loot.at)) : upTo(pos, line, least));
/** What to say about the win after `n` half moves. As soon as it is all there that is counted which really lies beside the board. */
function hands(pos: Chess, line: readonly string[], loot: Loot | null, paid: Role | null = null): (n: number) => { hand?: Hand } {
  if (!loot) return () => ({});
  const r = play(pos, line), sum = (x: readonly Role[]): number => x.reduce((s, y) => s + VALUE[y], 0), all = sum(loot.won) - sum(loot.lost), { won, lost } = loot;
  return (n) => {
    const has = material(r.at[n]!.board, pos.turn) - material(pos.board, pos.turn) - (paid ? VALUE[paid] : 0), now = n >= loot.at ? loot : n && has >= all ? balance(r, n, paid) : null;
    return { hand: now ? { won: now.won, lost: now.lost, soon: false } : { won, lost, soon: true } };
  };
}

/** A strong line move by move, seen by the one who plays it. */
export function solution(pos: Chess, line: readonly string[], least = 1, mate: number | null = null): Walk {
  const said = explain(pos, line, mate, least), all = shown(pos, line, least, said.loot), side = pos.turn, hand = hands(pos, line, said.loot);
  let p = pos;
  return { motif: said.motif, loot: said.loot, sure: said.text !== '', steps: all.map((uci, i) => {
    const from = p, to = after(p, uci), own = i % 2 === 0, see = own ? glance(from, line.slice(i)) : null, why = i ? see?.why : said.why;
    p = to;
    return { from, to, uci, own, text: why || does(from, uci, own), marks: see ? marks(see.about, to, side) : [], ...hand(i + 1) };
  }) };
}
/** A mistake and how the opponent uses it. `line` starts with the answer. */
export function refutation(pos: Chess, uci: string, line: readonly string[], mate: number | null = null): Walk {
  const next = after(pos, uci), said = blame(fails(pos, uci, line, mate)), foe = other(pos.turn), hand = hands(next, line, said.loot, play(pos, [uci]).takes[0]?.role ?? null);
  const slip: Step = { from: pos, to: next, uci, own: true, sign: 'fehler', text: does(pos, uci, true), marks: [], ...hand(0) };
  // Without a certain reason only the answer itself is shown, not what somebody might do with it.
  const all = said.text ? shown(next, line, 1, said.loot) : line.slice(0, 1);
  let p = next;
  return { motif: said.motif, loot: said.loot, sure: said.text !== '', steps: [slip, ...all.map((m, i): Step => {
    const from = p, to = after(p, m), own = i % 2 === 1, see = own ? null : i ? glance(from, line.slice(i), false) : said;
    p = to;
    return { from, to, uci: m, own, text: see?.why || does(from, m, own), marks: see ? marks(see.about, to, foe) : [], ...hand(i + 1) };
  })] };
}
/** The same steps, to be put behind others: they start again from an earlier position. */
export const apart = (steps: readonly Step[]): Step[] => steps.map((s, i) => (i ? s : { ...s, apart: true }));
/** A move on its own, such as another good one. */
export const single = (from: Chess, uci: string, side: Color, text: string, sign?: Sign, drawn: Mark[] = []): Step => ({ from, to: after(from, uci), uci, own: from.turn === side, text, marks: drawn, ...(sign ? { sign } : {}) });
