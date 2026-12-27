import type { Role } from './chess.ts';
import type { Motif } from './why.ts';

/**
 * A position to solve. `chance`: the opponent just slipped, only one move uses it. `trap`: what many play here loses,
 * every safe move counts. The player never sees which of the two it is.
 */
export interface Task {
  id: string;
  kind: 'chance' | 'trap';
  /** Before the opponent's last move, so it can be shown coming. */
  fen: string;
  /** The opponent's move, then the solution with answers, then how it would go on. For traps the tempting move and its punishment. */
  line: string[];
  /** How many own moves have to be found. */
  need: number;
  /** For traps: all moves that keep the position. */
  safe?: string[];
  /** The strength in games of those who get it right half of the time. */
  level: number;
  /** Real people solved it, so the level is measured and not calculated. */
  measured?: boolean;
  motif: Motif | null;
  /** From the supply, so it is not certain to be there again. */
  extra?: true;
}

const PIECE: Record<string, Role> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** The piece on a square, read straight from the text: the same is asked for hundreds of tasks at once. */
function pieceOn(fen: string, sq: string): Role | null {
  let f = 0; const want = sq.charCodeAt(0) - 97;
  for (const c of fen.split('/')[8 - Number(sq[1])]!.split(' ')[0]!) { if (c >= '1' && c <= '8') f += Number(c); else if (f++ === want) return PIECE[c.toLowerCase()]!; if (f > want) return null; }
  return null;
}
/**
 * What makes two tasks alike: the same motif carried out by the same piece. For traps it is the motif of the punishment.
 * The key of what a missed task leaves behind, see `solved` in `plan.ts`.
 */
export const trickOf = (t: Pick<Task, 'kind' | 'motif' | 'fen' | 'line'>): string => `${t.kind}-${t.motif ?? 'none'}${t.kind === 'chance' ? `-${pieceOn(t.fen, t.line[1]!.slice(0, 2)) ?? 'none'}` : ''}`;
