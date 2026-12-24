import type { Chess } from 'chessops/chess';
import type { Choice } from './net.ts';

/** One line of the engine. Values are always seen from the side to move. */
export interface Line { uci: string; cp: number; mate: number | null; pv: string[]; depth: number }
/** What the logic needs from outside. The app has workers for it (`ui/engines.ts`), tests and tools run it directly (`tools/engines.ts`). */
export interface Engines {
  lines(fen: string, limit: string, n?: number, only?: string[]): Promise<Line[]>;
  policy(level: number, history: readonly Chess[], heat?: number): Promise<Choice[]>;
}
