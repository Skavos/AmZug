/**
 * Does a habit make somebody stronger or weaker? Every opponent plays against the same strength without a habit.
 * `node tools/habits.ts <seconds> <first seed> [names]`. About half the points means the strength on the line is true.
 */
import { appendFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { after, ending, fenOf, keyOf, read, START } from '../src/core/chess.ts';
import { answer, STATIONS } from '../src/core/foes.ts';
import { rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { both, maia, Stock } from './engines.ts';
import { HAVE } from './matches.ts';

const RAW = new URL('../data/raw/habits.tsv', import.meta.url);
if (isMainThread) {
  const stop = Date.now() + Number(process.argv[2] ?? 60) * 1000, seed = Number(process.argv[3] ?? 1), only = process.argv[4], sum = new Map<string, { n: number; s: number; q: number }>();
  await Promise.all([0, 1, 2, 3].map((w) => new Promise<void>((done) => {
    const t = new Worker(new URL(import.meta.url), { workerData: { w, stop, seed, only } });
    t.on('message', ([id, s]: [string, number]) => { const x = sum.get(id) ?? { n: 0, s: 0, q: 0 }; x.n++; x.s += s; x.q += s * s; sum.set(id, x); appendFileSync(RAW, `${id}\t${s}\n`); });
    t.on('exit', () => done());
  })));
  for (const [id, x] of sum) console.log(id.padEnd(8), `${x.n} Partien`, `${((100 * x.s) / x.n).toFixed(0)} %`);
} else if (workerData?.w !== undefined) {
  const { w, stop, seed, only } = workerData as { w: number; stop: number; seed: number; only?: string }, sf = new Stock({ Hash: 16 }), e = both(await maia(...HAVE), sf), list = STATIONS.filter((x) => (only ? only.split(',').includes(x.id) : x.habit !== 'plain'));
  for (let g = 0; Date.now() < stop; g++) {
    const x = list[(g * 4 + w) % list.length]!, r = rng(seed * 10_000 + g * 4 + w), white = (g + w) % 2 === 0, h = [read(START)], seen = [keyOf(h[0]!)];
    let score: number | null = null;
    for (let ply = 0; ply < 160 && score === null; ply++) {
      const pos = h.at(-1)!, mine = (pos.turn === 'white') === white;
      h.push(after(pos, await answer({ strength: x.strength, habit: mine ? x.habit : 'plain', steer: false }, h.slice(-8), e, r, ply))); seen.push(keyOf(h.at(-1)!));
      const end = ending(h.at(-1)!, seen); if (end) score = end === 'mate' ? (mine ? 1 : 0) : 0.5;
      if (Date.now() > stop + 8000) break;
    }
    if (score === null) { const pos = h.at(-1)!; if (h.length < 160) break; const v = win((await sf.lines(fenOf(pos), 'depth 12'))[0]?.cp ?? 0), me = (pos.turn === 'white') === white ? v : 100 - v; score = me > 80 ? 1 : me < 20 ? 0 : 0.5; }
    parentPort!.postMessage([x.id, score]);
  }
  sf.quit(); process.exit(0);
}
