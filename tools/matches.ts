/**
 * Lets opponents play each other and derives their strength. `node tools/matches.ts <games per pair> <seconds>`
 * Every kind plays its neighbours, the strengths are then fitted together (Bradley-Terry).
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { after, ending, fenOf, keyOf, read, START } from '../src/core/chess.ts';
import type { Maia } from '../src/core/net.ts';
import { candidates, choose, mindOf, type Mind } from '../src/core/player.ts';
import { rng, type Rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import type { Chess } from 'chessops/chess';

export type Kind = Mind & { name: string; elo?: number };
export async function think(k: Kind, h: readonly Chess[], net: Maia, sf: Stock, r: Rng): Promise<string> {
  if (k.elo) return (await sf.lines(fenOf(h.at(-1)!), 'nodes 5000'))[0]!.uci;
  const c = net.policy(k.level, h, k.heat);
  if (!k.sight) return choose(c, k, r);
  const cand = candidates(c), found = await sf.lines(fenOf(h.at(-1)!), 'nodes 4000', cand.length, cand);
  return choose(c, k, r, new Map(found.map((x) => [x.uci, win(x.cp)])));
}
export async function game(a: Kind, b: Kind, net: Maia, sf: Stock, r: Rng, from = START): Promise<{ score: number; plies: number; history: Chess[] }> {
  const h = [read(from)], seen = [keyOf(h[0]!)];
  for (let ply = 0; ply < 160; ply++) {
    const pos = h.at(-1)!, end = ending(pos, seen);
    if (end) return { score: end === 'mate' ? (pos.turn === 'white' ? 0 : 1) : 0.5, plies: ply, history: h };
    h.push(after(pos, await think(pos.turn === 'white' ? a : b, h, net, sf, r)));
    seen.push(keyOf(h.at(-1)!));
  }
  const pos = h.at(-1)!, v = win((await sf.lines(fenOf(pos), 'depth 12'))[0]?.cp ?? 0), white = pos.turn === 'white' ? v : 100 - v;
  return { score: white > 80 ? 1 : white < 20 ? 0 : 0.5, plies: 160, history: h };
}

/** Strengths that explain all results best. `anchor` keeps its value. */
export function fit(names: string[], res: { a: string; b: string; score: number; n: number }[], anchor: [string, number]): Map<string, number> {
  const e = new Map(names.map((n) => [n, anchor[1]]));
  for (let it = 0; it < 4000; it++) for (const n of names) {
    let g = 0, k = 1e-9;
    for (const x of res) {
      const s = x.a === n ? x.score : x.b === n ? x.n - x.score : null;
      if (s === null) continue;
      const p = 1 / (1 + 10 ** ((e.get(x.a === n ? x.b : x.a)! - e.get(n)!) / 400));
      g += s - x.n * p; k += x.n * p * (1 - p);
    }
    e.set(n, e.get(n)! + Math.max(-40, Math.min(40, 0.5 * g / k * 173.7)));
  }
  const off = anchor[1] - e.get(anchor[0])!;
  return new Map([...e].map(([n, v]) => [n, v + off]));
}

export const HAVE = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
export const GRID = [400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400];
export const KINDS: Kind[] = GRID.map((s) => ({ name: String(s), ...mindOf(s) }));

if (isMainThread && import.meta.main) {
  const n = Number(process.argv[2] ?? 40), jobs: [number, number][] = [];
  KINDS.forEach((_, i) => [1, 2].forEach((d) => { if (KINDS[i + d]) jobs.push([i, i + d]); }));
  const res: { a: string; b: string; score: number; n: number }[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, (_, w) => new Promise<void>((done) => {
    const t = new Worker(new URL(import.meta.url), { workerData: { matches: w } });
    const give = (): void => { const j = jobs[next++]; if (j) t.postMessage([...j, n]); else { t.postMessage(null); done(); } };
    t.on('message', (m: { a: string; b: string; score: number; n: number } | 'ready') => { if (m !== 'ready') { res.push(m); console.log(m.a.padEnd(6), m.b.padEnd(6), (100 * m.score / m.n).toFixed(0) + ' %'); } give(); });
  })));
  for (const [k, v] of fit(KINDS.map((k) => k.name), res, ['1400', 1400])) console.log(k.padEnd(12), Math.round(v));
} else if (!isMainThread && workerData?.matches !== undefined) {
  const net = await maia(...HAVE), sf = new Stock({ Hash: 16 });
  parentPort!.on('message', async (j: [number, number, number] | null) => {
    if (!j) { sf.quit(); process.exit(0); }
    const [i, k, n] = j, a = KINDS[i]!, b = KINDS[k]!, r = rng(i * 1000 + k);
    let score = 0;
    for (let g = 0; g < n; g++) score += g % 2 ? 1 - (await game(b, a, net, sf, r)).score : (await game(a, b, net, sf, r)).score;
    parentPort!.postMessage({ a: a.name, b: b.name, score, n });
  });
  parentPort!.postMessage('ready');
}
