import { Chess, castlingSide, normalizeMove } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import type { Color, NormalMove, Role, Square } from 'chessops/types';
import { kingCastlesTo, makeSquare, makeUci, parseUci } from 'chessops/util';

export type { Color, NormalMove, Role, Square };
export { Chess, makeSquare };

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');

export function read(fen: string): Chess {
  const setup = parseFen(fen);
  if (setup.isErr) throw new Error(`Keine Stellung: ${fen}`);
  const pos = Chess.fromSetup(setup.value);
  if (pos.isErr) throw new Error(`Unmögliche Stellung: ${fen}`);
  return pos.value;
}
export const fenOf = (pos: Chess): string => makeFen(pos.toSetup());
/** The position alone, without counters. Two positions with the same key are the same for a player. */
export const keyOf = (pos: Chess): string => fenOf(pos).split(' ').slice(0, 4).join(' ');

/** Castling is written as the king's two steps, as everywhere outside this library. */
export function uciOf(pos: Chess, move: NormalMove): string {
  const side = castlingSide(pos, move);
  return makeUci(side ? { from: move.from, to: kingCastlesTo(pos.turn, side) } : move);
}
export function moveOf(pos: Chess, uci: string): NormalMove {
  const m = parseUci(uci);
  if (!m || !('from' in m)) throw new Error(`Kein Zug: ${uci}`);
  return normalizeMove(pos, m) as NormalMove;
}
export function isLegal(pos: Chess, uci: string): boolean {
  try { return pos.isLegal(moveOf(pos, uci)); } catch { return false; }
}
/** A new position after the move. */
export function after(pos: Chess, uci: string): Chess {
  const m = moveOf(pos, uci);
  if (!pos.isLegal(m)) throw new Error(`Zug ${uci} geht nicht in ${fenOf(pos)}`);
  const next = pos.clone();
  next.play(m);
  return next;
}
const PROMOTE: Role[] = ['queen', 'knight', 'rook', 'bishop'];
/** All moves, promotions one by one. */
export function moves(pos: Chess): string[] {
  const out: string[] = [], ctx = pos.ctx();
  for (const from of pos.board[pos.turn]) {
    const pawn = pos.board.pawn.has(from);
    for (const to of pos.dests(from, ctx)) {
      if (pawn && (to >= 56 || to < 8)) for (const promotion of PROMOTE) out.push(makeUci({ from, to, promotion }));
      else out.push(uciOf(pos, { from, to }));
    }
  }
  return out;
}

const LETTER: Record<string, string> = { N: 'S', B: 'L', R: 'T', Q: 'D', K: 'K' };
/** The usual notation with German letters: S, L, T, D, K. */
export const say = (pos: Chess, uci: string): string => makeSan(pos, moveOf(pos, uci)).replace(/[NBRQ]/g, (c) => LETTER[c]!);
/** Reads the usual English notation, for the data that comes with the app. */
export { parseSan } from 'chessops/san';

export type End = 'mate' | 'stalemate' | 'material' | 'repetition' | 'fifty';
/** Whether the game is over. `seen` holds the keys of all positions so far, including this one. */
export function ending(pos: Chess, seen: readonly string[] = []): End | null {
  if (pos.isCheckmate()) return 'mate';
  if (pos.isStalemate()) return 'stalemate';
  if (pos.isInsufficientMaterial()) return 'material';
  if (pos.halfmoves >= 100) return 'fifty';
  const key = keyOf(pos);
  return seen.filter((k) => k === key).length >= 3 ? 'repetition' : null;
}
