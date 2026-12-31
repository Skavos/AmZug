import type { Rng } from './rng.ts';
import { levelFor, part, type Skill } from './skill.ts';
import type { Task } from './tasks.ts';
import type { Motif } from './why.ts';

/** Tasks as they come with the app: one per line, fields split by tabs. Small, and readable without a program. */
export function pack(t: Task): string {
  return [t.id, t.measured ? 'm' : t.kind[0], t.fen, t.line.join(' '), t.need, t.level, t.motif ?? '', t.safe?.join(' ') ?? ''].join('\t');
}
export function unpack(line: string): Task {
  const [id, kind, fen, moves, need, level, motif, safe] = line.split('\t') as [string, string, string, string, string, string, string, string];
  return { id, kind: kind === 't' ? 'trap' : 'chance', ...(kind === 'm' ? { measured: true } : {}), fen, line: moves.split(' '), need: Number(need), level: Number(level), motif: (motif || null) as Motif | null, ...(safe ? { safe: safe.split(' ') } : {}) };
}

export interface Want { /** Share of people like this player that should get it right. */ target: number; /** For transfer: no relaxation of the kind or wide difficulty fallback. */ strict?: boolean; kind?: 'chance' | 'trap'; /** Preferably one whose level was measured with people. */ measured?: boolean; /** Motifs that should not come right now. */ not?: readonly (Motif | null)[]; /** Nothing but these. Null when there is none left that fits. */ only?: readonly Motif[]; /** Today. With it solved tasks may come again after `FORGOTTEN` days. */ day?: number }
/** After this many days a solved task may come again, but only when no new one is hard enough and not too hard. */
export const FORGOTTEN = 45;
export const TRANSFER_WIDTH = 0.16;
/** All tasks, sorted by level. */
export class Bank {
  readonly all: Task[];
  private readonly by: Map<string, Task>;
  private readonly groups: number[][] = [];
  constructor(tasks: readonly Task[]) {
    this.all = [...tasks].sort((a, b) => a.level - b.level);
    this.by = new Map(this.all.map((t) => [t.id, t]));
    const groups = new Map<string, number[]>();
    this.all.forEach((t, i) => {
      const key = `${t.motif}${t.kind}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(i);
    });
    this.groups = [...groups.values()];
  }
  static read(text: string): Bank { return new Bank(text.trim().split('\n').map(unpack)); }
  get(id: string): Task | undefined { return this.by.get(id); }

  /**
   * A new task of the wanted difficulty. Common motifs come more often than rare ones (`COMMON`), and so do those the
   * player is weaker at and those the app knows little about, so weaknesses are found.
   */
  pick(s: Skill, seen: Readonly<Record<string, number>>, w: Want, r: Rng): Task | null {
    const range = new Map<string, { low: number; high: number; weight: number; n: number }>();
    // Never more than this off the wish. When nothing new is left there, an old one fits better than one that is far too hard.
    const windows: [number, true?][] = w.strict ? [[0.08], [TRANSFER_WIDTH]]
      : w.only ? [[0.08], [0.16], [0.16, true], [0.24]] : [[0.06], [0.12], [0.12, true], [0.25, true], [1, true]];
    for (const [width, old] of windows) {
      range.clear();
      const of = (t: Task): { low: number; high: number; weight: number; n: number } => {
        const key = `${t.motif}${t.kind}`; let x = range.get(key);
        if (!x) range.set(key, x = { low: levelFor(s, t.motif, Math.min(0.995, w.target + width), t.kind), high: levelFor(s, t.motif, Math.max(0.005, w.target - width), t.kind), weight: need(s, t.motif) * COMMON[t.motif ?? 'none'], n: 0 });
        return x;
      };
      // Each motif and kind has its own level window. Search only that slice, in the same order as the full scan.
      const indices: number[] = [];
      for (const group of this.groups) {
        const first = this.all[group[0]!]!;
        if (w.only && !w.only.includes(first.motif!)) continue;
        const { low, high } = of(first);
        let l = 0, h = group.length;
        while (l < h) {
          const mid = (l + h) >>> 1;
          if (this.all[group[mid]!]!.level < low) l = mid + 1; else h = mid;
        }
        for (let i = l; i < group.length; i++) {
          const index = group[i]!, t = this.all[index]!;
          if (t.level > high) break;
          if (seen[t.id] === undefined || (old && w.day !== undefined && w.day - seen[t.id]! >= FORGOTTEN)) indices.push(index);
        }
      }
      const fit = indices.sort((a, b) => a - b).map((i) => this.all[i]!);
      for (const strict of w.strict ? [true] : [true, false]) {
        const list = strict ? fit.filter((t) => !(w.kind && t.kind !== w.kind) && !w.not?.includes(t.motif) && !(w.measured && !t.measured)) : fit;
        for (const x of range.values()) x.n = 0;
        for (const t of list) of(t).n++;
        // First the motif, then one of its tasks. How many there are of it does not matter.
        let sum = 0, best: Task | null = null;
        for (const t of list) { const x = of(t), p = x.weight / x.n; sum += p; if (r() * sum < p) best = t; }
        if (best) return best;
      }
    }
    return null;
  }
}
/**
 * How often a motif decides something in games of club players and below, counted in the app's own games and softened
 * by the square root: what is common comes more often, what is rare still comes.
 */
export const COMMON: Record<Motif | 'none', number> = { free: 7.2, none: 3.6, mate: 3.0, fork: 3.1, guardGone: 1.9, offer: 1.7, promotes: 1.3, pin: 1.3, discovered: 1.4, skewer: 1.2, backRank: 1.2, trapped: 1.1, double: 0.5, smothered: 0.4 };
/** How much this motif deserves practice: between 0.4 and about 3. */
export function need(s: Skill, k: Motif | null): number {
  if (!k) return 0.6;
  const p = part(s, k);
  return 0.6 + Math.max(-0.4, Math.min(1.8, -p.m / 60)) + 0.6 * (Math.sqrt(p.v) / 110);
}
