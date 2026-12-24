/** Collects all raw tasks (`data/raw/*.jsonl`) into the file that comes with the app. `node tools/pack.ts` */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, keyOf, read } from '../src/core/chess.ts';
import { pack } from '../src/core/bank.ts';
import type { Task } from '../src/core/tasks.ts';
import { achieves, blame, fails, praise } from '../src/core/why.ts';

const dir = new URL('../data/raw/', import.meta.url), seen = new Set<string>(), out: Task[] = [], drop: Record<string, number> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) for (const l of readFileSync(new URL(f, dir), 'utf8').split('\n')) {
  if (!l.startsWith('{')) continue;
  const t = JSON.parse(l) as Task, pos = after(read(t.fen), t.line[0]!), key = keyOf(pos), no = (why: string): void => { drop[why] = (drop[why] ?? 0) + 1; };
  if (seen.has(key)) { no('doppelt'); continue; }
  seen.add(key);
  // Without a sentence to explain it, a task teaches nothing.
  const said = t.kind === 'chance' ? praise(achieves(pos, t.line.slice(1))) : blame(fails(pos, t.line[1]!, t.line.slice(2)), 'x');
  if (!said.text) { no('ohne Satz'); continue; }
  out.push({ ...t, motif: said.motif });
}
out.sort((a, b) => a.level - b.level || (a.fen < b.fen ? -1 : 1));
const ids = new Map<string, number>();
writeFileSync(new URL('../public/aufgaben.tsv', import.meta.url), out.map((t) => {
  // Ids come from the position, so they stay the same when tasks are added later.
  let h = 5381; for (const c of t.fen + t.line[0]) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  const id = h.toString(36), n = ids.get(id) ?? 0; ids.set(id, n + 1);
  return pack({ ...t, id: n ? `${id}-${n}` : id });
}).join('\n') + '\n');
const by = (k: (t: Task) => string): Record<string, number> => out.reduce<Record<string, number>>((o, t) => ({ ...o, [k(t)]: (o[k(t)] ?? 0) + 1 }), {});
console.log(out.length, drop, by((t) => t.kind), by((t) => String(Math.floor(t.level / 200) * 200)), by((t) => t.motif ?? '-'));
