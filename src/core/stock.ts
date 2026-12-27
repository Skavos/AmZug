import { type Bank, near, WIDE } from './bank.ts';
import { PARTS } from './parts.ts';
import type { Skill } from './skill.ts';
import type { Task } from './tasks.ts';
import type { Motif } from './why.ts';

/**
 * Further tasks lie in small files on the app's own address, sorted by motif and level (`tools/more.ts`). The app fetches
 * the ones that fit the player before the tasks run out, and keeps them for later without a connection.
 */
export const BAND = 200, PART = 400;
/** The shelf a task belongs to. Traps have their own, they are needed in every mixed set. */
export const shelfOf = (t: Pick<Task, 'kind' | 'motif' | 'level'>): string => `${t.kind === 'trap' ? 'trap' : t.motif ?? 'none'}-${Math.floor(t.level / BAND) * BAND}`;
const familyOf = (t: Pick<Task, 'kind' | 'motif'>): string => (t.kind === 'trap' ? 'trap' : t.motif ?? 'none');
/** Fewer unseen ones than this within reach, and more are fetched. About two weeks of practice with one motif alone. */
export const LOW = 60;

/**
 * The files worth fetching now, the most needed first. `have` are those that are already here. With `only` it is about
 * these motifs alone.
 */
export function wanted(s: Skill, target: number, seen: Readonly<Record<string, number>>, bank: Bank, have: ReadonlySet<string>, only?: readonly Motif[]): string[] {
  const shelves = Object.keys(PARTS), families = [...new Set(shelves.map((x) => x.split('-')[0]!))].filter((f) => !only || only.includes(f as Motif));
  const reach = new Map(families.map((f) => [f, { ...near(s, f === 'trap' || f === 'none' ? null : f as Motif, target, f === 'trap' ? 'trap' : 'chance', f === 'trap' ? WIDE : undefined), n: 0 }]));
  for (const t of bank.all) { const x = reach.get(familyOf(t)); if (x && t.level >= x.low && t.level <= x.high && seen[t.id] === undefined) x.n++; }
  return [...reach].filter(([, x]) => x.n < LOW).sort((a, b) => a[1].n - b[1].n).flatMap(([f, x]) => {
    const mid = (x.low + x.high) / 2, bands = shelves.filter((y) => y.split('-')[0] === f).map((y) => ({ y, low: Number(y.split('-')[1]) })).filter((y) => y.low < x.high && y.low + BAND > x.low).sort((a, b) => Math.abs(a.low + BAND / 2 - mid) - Math.abs(b.low + BAND / 2 - mid));
    for (const { y } of bands) for (let i = 0; i < PARTS[y]!; i++) if (!have.has(`${y}-${i}`)) return [`${y}-${i}`];
    return [];
  });
}
