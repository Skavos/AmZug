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
}
