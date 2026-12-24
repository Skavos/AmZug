import type { Rng } from './rng.ts';
import { levelFor, part, type Skill } from './skill.ts';
import type { Task } from './tasks.ts';
import type { Motif } from './why.ts';

/** Tasks as they come with the app: one per line, fields split by tabs. Small, and readable without a program. */
export function pack(t: Task): string {
  return [t.id, t.kind[0], t.fen, t.line.join(' '), t.need, t.level, t.motif ?? '', t.safe?.join(' ') ?? ''].join('\t');
}
export function unpack(line: string): Task {
  const [id, kind, fen, moves, need, level, motif, safe] = line.split('\t') as [string, string, string, string, string, string, string, string];
  return { id, kind: kind === 'c' ? 'chance' : 'trap', fen, line: moves.split(' '), need: Number(need), level: Number(level), motif: (motif || null) as Motif | null, ...(safe ? { safe: safe.split(' ') } : {}) };
}

export interface Want { /** Share of people like this player that should get it right. */ target: number; kind?: 'chance' | 'trap'; /** Motifs that should not come right now. */ not?: readonly (Motif | null)[]; /** Nothing but these. Null when there is none left that fits. */ only?: readonly Motif[] }
/** All tasks, sorted by level. */
export class Bank {
  readonly all: Task[];
  private readonly by: Map<string, Task>;
  constructor(tasks: readonly Task[]) { this.all = [...tasks].sort((a, b) => a.level - b.level); this.by = new Map(this.all.map((t) => [t.id, t])); }
  static read(text: string): Bank { return new Bank(text.trim().split('\n').map(unpack)); }
  get(id: string): Task | undefined { return this.by.get(id); }

  /**
   * A new task of the wanted difficulty. Among those, motifs the player is weaker at come more often, and those the app
   * knows little about, so weaknesses are found. How common a motif is in real games is already in the bank.
   */
  pick(s: Skill, seen: Readonly<Record<string, number>>, w: Want, r: Rng): Task | null {
    let best: Task | null = null;
    const range = new Map<Motif | null, { low: number; high: number; weight: number }>();
    // Never more than this off the wish. Only when nothing is left it opens further.
    for (const width of w.only ? [0.08, 0.16, 0.24] : [0.06, 0.12, 0.25, 1]) {
      range.clear();
      const of = (k: Motif | null): { low: number; high: number; weight: number } => {
        let x = range.get(k);
        if (!x) range.set(k, x = { low: levelFor(s, k, Math.min(0.995, w.target + width)), high: levelFor(s, k, Math.max(0.005, w.target - width)), weight: need(s, k) });
        return x;
      };
      for (const strict of [true, false]) {
        let sum = 0;
        for (const t of this.all) {
          const x = of(t.motif);
          if (t.level < x.low || t.level > x.high || seen[t.id] !== undefined || (w.only && !w.only.includes(t.motif!)) || (strict && ((w.kind && t.kind !== w.kind) || w.not?.includes(t.motif)))) continue;
          sum += x.weight;
          if (r() * sum < x.weight) best = t;
        }
        if (best) return best;
      }
    }
    return null;
  }
}
/** How much this motif deserves practice: between 0.4 and about 3. */
export function need(s: Skill, k: Motif | null): number {
  if (!k) return 0.6;
  const p = part(s, k);
  return 0.6 + Math.max(-0.4, Math.min(1.8, -p.m / 60)) + 0.6 * (Math.sqrt(p.v) / 110);
}
