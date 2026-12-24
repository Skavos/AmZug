import { readFileSync } from 'node:fs';
import { Bank } from '../src/core/bank.ts';
import type { Rng } from '../src/core/rng.ts';
import { START } from '../src/core/chess.ts';
import type { Task } from '../src/core/tasks.ts';
import type { Motif } from '../src/core/why.ts';

export const bank = (): Bank => Bank.read(readFileSync(new URL('../public/aufgaben.tsv', import.meta.url), 'utf8'));
export const DAY = 864e5, MON = new Date(2027, 0, 4, 18).getTime();
export const MOTIFS: Motif[] = ['free', 'fork', 'mate', 'pin', 'discovered', 'guardGone', 'trapped', 'skewer'];
/** A large bank of made-up tasks, for simulations that only need level and motif. */
export function paper(n: number, r: Rng): Bank {
  return new Bank(Array.from({ length: n }, (_, i): Task => ({ id: `p${i}`, ...(r() < 0.3 ? { kind: 'trap' } : { kind: 'chance', measured: true }), fen: START, line: ['e2e4', 'e7e5'], need: 1, level: 300 + r() * 2300, motif: MOTIFS[Math.floor(r() ** 1.6 * MOTIFS.length)]! })));
}
/** Somebody with a true strength and true differences between motifs. Nothing in the app may look in here. */
export interface Person { m: number; by: Partial<Record<Motif, number>>; /** How much better at avoiding traps than at finding chances. */ traps?: number }
export const solves = (p: Person, t: { level: number; motif: Motif | null; kind?: Task['kind'] }): number => 1 / (1 + 10 ** ((t.level - p.m - (t.kind === 'trap' ? p.traps ?? 0 : 0) - (t.motif ? p.by[t.motif] ?? 0 : 0)) / 400));
