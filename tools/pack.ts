/**
 * Collects all raw tasks (`data/raw/*.jsonl`) into the file that comes with the app. `node tools/pack.ts`
 *
 * The level of a task is the strength in games of those who solve it half of the time.
 * - Tasks from Lichess carry a rating measured with people who solved them. Puzzle ratings run higher than game ratings,
 *   on average by about 260 points and more at the bottom (2,763 players, https://chessanalysis.co/research/puzzle-rating-vs-game-rating-rapid-correlation).
 * - The app's own chances were only judged by the nets, which say how often people find a move in a hurry during a game.
 *   Compared with the ratings of people that is off by about 430 points, so they are left out.
 * - For traps there is nothing to compare with. They get a rough shift, and the app learns the rest per player (`Skill.traps`).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, keyOf, read } from '../src/core/chess.ts';
import { pack } from '../src/core/bank.ts';
import type { Task } from '../src/core/tasks.ts';
import type { Motif } from '../src/core/why.ts';
import { blame, explain, fails } from '../src/core/why.ts';

type Raw = Task & { rating?: number; no?: string };
export const inGames = (rating: number): number => Math.round((rating - 250 - Math.max(0, Math.min(150, (1700 - rating) / 5))) / 10) * 10;
const TRAP = 400, BAND = 200;
/** Of one motif, length and level. More where most of the practice happens, enough for a year without seeing one twice too soon. */
const each = (level: number): number => (level >= 600 && level < 1600 ? 150 : 45);
const dir = new URL('../data/raw/', import.meta.url), seen = new Set<string>(), out: Task[] = [], all: Raw[] = [], drop: Record<string, number> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) for (const l of readFileSync(new URL(f, dir), 'utf8').split('\n')) {
  if (!l.startsWith('{')) continue;
  const t = JSON.parse(l) as Raw; if (t.no) { drop['verworfen'] = (drop['verworfen'] ?? 0) + 1; continue; }
  if (t.kind === 'chance' && !t.rating) continue;
  all.push(t);
}
const full = new Map<string, number>(), none = (m: Motif | null): string => m ?? 'none';
for (const t of all) {
  const pos = after(read(t.fen), t.line[0]!), key = keyOf(pos), no = (why: string): void => { drop[why] = (drop[why] ?? 0) + 1; };
  if (seen.has(key)) { no('doppelt'); continue; }
  seen.add(key);
  // Without a sentence to explain it, a task teaches nothing.
  const said = t.kind === 'chance' ? explain(pos, t.line.slice(1)) : blame(fails(pos, t.line[1]!, t.line.slice(2)), 'x');
  if (!said.text) { no('ohne Satz'); continue; }
  const level = Math.max(300, t.kind === 'trap' ? t.level - TRAP : inGames(t.rating!)), shelf = `${none(said.motif)}:${t.need}:${Math.floor(level / BAND)}`, n = full.get(shelf) ?? 0;
  if (t.rating && n >= each(level)) { no('genug davon'); continue; }
  if (t.rating) full.set(shelf, n + 1);
  out.push({ id: '', kind: t.kind, fen: t.fen, line: t.line, need: t.need, ...(t.safe ? { safe: t.safe } : {}), level, motif: said.motif, ...(t.rating ? { measured: true } : {}) });
}
out.sort((a, b) => a.level - b.level || (a.fen < b.fen ? -1 : 1));
const ids = new Map<string, number>();
/** Found doubtful by `tools/audit.ts`. */
const doubtful = new Set(readFileSync(new URL('aussortiert.txt', dir), 'utf8').trim().split('\n'));
const lines = out.map((t) => {
  // Ids come from the position, so they stay the same when tasks are added later.
  let h = 5381; for (const c of t.fen + t.line[0]) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  const id = h.toString(36), n = ids.get(id) ?? 0; ids.set(id, n + 1);
  const name = n ? `${id}-${n}` : id;
  return doubtful.has(name) ? '' : pack({ ...t, id: name });
}).filter(Boolean);
writeFileSync(new URL('../public/aufgaben.tsv', import.meta.url), lines.join('\n') + '\n');
const by = (k: (t: Task) => string): Record<string, number> => out.reduce<Record<string, number>>((o, t) => ({ ...o, [k(t)]: (o[k(t)] ?? 0) + 1 }), {});
console.log(lines.length, 'geschrieben,', out.length, 'vor dem Aussortieren', drop, by((t) => t.kind), by((t) => String(Math.floor(t.level / 200) * 200)), by((t) => t.motif ?? '-'));
