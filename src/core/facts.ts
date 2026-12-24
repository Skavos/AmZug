import { attacks, between, ray } from 'chessops/attacks';
import type { Board } from 'chessops/board';
import type { Chess } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';
import type { Color, Role, Square } from 'chessops/types';
import { after, moveOf, other, uciOf } from './chess.ts';

/** What can be read off the board without any judgement. Everything the app says about a position comes from here. */
export const VALUE: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 100 };

export const material = (b: Board, c: Color): number =>
  (['pawn', 'knight', 'bishop', 'rook', 'queen'] as const).reduce((s, r) => s + VALUE[r] * (b[r].intersect(b[c]).size() - b[r].intersect(b[other(c)]).size()), 0);

/** Pieces of `by` that hit this square, lines through `occupied`. */
export function attackers(b: Board, sq: Square, by: Color, occupied = b.occupied): SquareSet {
  let s = SquareSet.empty();
  for (const from of b[by]) if (attacks(b.get(from)!, from, occupied).has(sq)) s = s.with(from);
  return s;
}

/** The same position with the other side to move, as if one had passed. Null if that is impossible because of a check. */
export function passed(pos: Chess): Chess | null {
  if (pos.isCheck()) return null;
  const p = pos.clone();
  p.turn = other(pos.turn);
  p.epSquare = undefined;
  return p;
}

/** All legal captures on this square, cheapest piece first. */
export function capturesOn(pos: Chess, sq: Square): string[] {
  if (!pos.board[other(pos.turn)].has(sq)) return [];
  const from = [...attackers(pos.board, sq, pos.turn)].filter((f) => pos.dests(f).has(sq));
  return from.sort((x, y) => VALUE[pos.board.getRole(x)!] - VALUE[pos.board.getRole(y)!]).map((f) =>
    uciOf(pos, { from: f, to: sq, ...(pos.board.getRole(f) === 'pawn' && (sq >= 56 || sq < 8) ? { promotion: 'queen' as const } : {}) }));
}
/** What the side to move wins by trading on this square, if both always take with the cheapest piece and stop when it no longer pays. Never below 0. */
export function exchange(pos: Chess, sq: Square): number {
  const m = capturesOn(pos, sq)[0];
  if (!m) return 0;
  const won = VALUE[pos.board.getRole(sq)!] + (m.length === 5 ? 8 : 0);
  return Math.max(0, won - exchange(after(pos, m), sq));
}
/** Own pieces the other side could win right now by simply taking. */
export function loose(pos: Chess, side: Color): Square[] {
  const p = pos.turn === side ? passed(pos) : pos;
  if (!p) return [];
  return [...p.board[side]].filter((s) => p.board.getRole(s) !== 'king' && exchange(p, s) > 0);
}
/** Whether this piece stands between an enemy line piece and something more valuable behind it. */
export function pinnedTo(b: Board, sq: Square): { by: Square; behind: Square } | null {
  const me = b.get(sq);
  if (!me) return null;
  const foe = other(me.color), sliders = b[foe].intersect(b.rooksAndQueens().union(b.bishopsAndQueens()));
  for (const by of sliders) {
    if (!attacks(b.get(by)!, by, b.occupied).has(sq)) continue;
    const through = attacks(b.get(by)!, by, b.occupied.without(sq)).diff(attacks(b.get(by)!, by, b.occupied));
    for (const behind of through.intersect(b[me.color])) if (ray(by, sq).has(behind) && VALUE[b.getRole(behind)!] > VALUE[me.role]) return { by, behind };
  }
  return null;
}
/** Whether a piece has no square, and no trade, where it does not get lost. */
export function trapped(pos: Chess, sq: Square): boolean {
  const role = pos.board.getRole(sq), side = pos.board.getColor(sq);
  if (!role || !side || role === 'king' || role === 'pawn' || pos.turn !== side) return false;
  for (const to of pos.dests(sq)) {
    const taken = pos.board.getRole(to), next = after(pos, uciOf(pos, { from: sq, to }));
    if (exchange(next, to) < VALUE[role] - 1 - (taken ? 1 : 0) || (taken && VALUE[taken] >= VALUE[role])) return false;
  }
  return true;
}

/** `at` is where the taken piece stood. When a pawn is taken in passing that is not where the taker lands. */
export interface Take { by: Color; role: Role; at: Square }
export interface Run {
  /** Positions after each half move, the first is the start. */
  at: Chess[];
  line: string[];
  takes: (Take | null)[];
  promotes: (Role | null)[];
}
/** Plays a line and writes down what is taken. */
export function play(pos: Chess, line: readonly string[]): Run {
  const at = [pos], takes: (Take | null)[] = [], promotes: (Role | null)[] = [], done: string[] = [];
  for (const uci of line) {
    const p = at.at(-1)!, m = moveOf(p, uci);
    if (!p.isLegal(m)) break;
    const ep = p.board.getRole(m.from) === 'pawn' && m.to === p.epSquare, target = p.board.get(m.to);
    takes.push(ep ? { by: p.turn, role: 'pawn', at: m.to + (p.turn === 'white' ? -8 : 8) } : target && target.color !== p.turn ? { by: p.turn, role: target.role, at: m.to } : null);
    promotes.push(m.promotion ?? null);
    at.push(after(p, uci));
    done.push(uci);
  }
  return { at, line: done, takes, promotes };
}
/** How far a line has to be followed until nothing is hanging in the air: the next move takes nothing, nobody is in check, nothing gets promoted. At least `min` half moves. */
export function settle(r: Run, min = 1): number {
  for (let i = min; i < r.line.length; i++) {
    if (r.takes[i] || r.promotes[i] || r.at[i]!.isCheck()) continue;
    // A pawn pushed forward to be taken starts something new, the first exchange is over by then.
    const m = moveOf(r.at[i]!, r.line[i]!), fresh = r.at[i]!.board.getRole(m.from) === 'pawn' && r.takes[i + 1]?.at === m.to;
    if (!r.takes[i + 1] || fresh) return i;
  }
  return r.line.length;
}
export { between, ray };
