/**
 * Makes tasks from games between human-like players: where somebody slips, there is a trap, and right after it a chance.
 * `node tools/tasks.ts <seconds> <first seed> <file> [traps]`. Every line is one task as JSON. With `traps` only those: chances now come from Lichess.
 */
import { appendFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import type { Chess } from 'chessops/chess';
import { after, ending, fenOf, keyOf, moves, read, START } from '../src/core/chess.ts';
import { achieves, fails, motif } from '../src/core/why.ts';
import type { Maia } from '../src/core/net.ts';
import { mindOf } from '../src/core/player.ts';
import { rng } from '../src/core/rng.ts';
import type { Task } from '../src/core/tasks.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock, type Line } from './engines.ts';
import { HAVE, think } from './matches.ts';

export const NETS = [1100, 1300, 1500, 1700, 1900]; const W = (l: Line | undefined): number => (l ? win(l.cp) : 0);
/** The strength at which the chance is one half, from how likely each network finds it. */
export function levelOf(p: readonly number[], guess = 0): number {
  let best = 0, err = Infinity;
  for (let b = 300; b <= 2900; b += 10) {
    const e = p.reduce((s, x, i) => s + (x - guess - (1 - guess) / (1 + 10 ** ((b - NETS[i]!) / 400))) ** 2, 0);
    if (e < err) { err = e; best = b; }
  }
  return best;
}
const chanceOf = (net: Maia, l: number, h: readonly Chess[], ok: (uci: string) => boolean): number => net.policy(l, h).reduce((s, c) => s + (ok(c.uci) ? c.p : 0), 0);

/** `h` ends with the player to move, right after the opponent's slip. */
export async function chance(h: readonly Chess[], last: string, net: Maia, sf: Stock): Promise<Omit<Task, 'id'> | null> {
  const hist = [...h], line: string[] = [], p = NETS.map(() => 1);
  let need = 0, tail: string[] = [];
  for (; need < 4;) {
    const pos = hist.at(-1)!, all = moves(pos);
    if (all.length < 3 && !need) return null;
    const [a, b] = await sf.lines(fenOf(pos), 'depth 14', 2);
    if (!a) break;
    const one = a.mate === 1, only = one || !b || (W(a) - W(b) >= 20 && (a.mate === null || a.mate > 0));
    if (!only || (!need && (W(a) < 45 || (one && b && b.mate === 1 && all.filter((m) => after(pos, m).isCheckmate()).length > 2)))) break;
    const mates = one ? all.filter((m) => after(pos, m).isCheckmate()) : [a.uci];
    NETS.forEach((l, i) => { p[i]! *= chanceOf(net, l, hist, (m) => mates.includes(m)); });
    line.push(a.uci); need++;
    hist.push(after(pos, a.uci)); tail = a.pv.slice(1);
    const now = hist.at(-1)!;
    if (ending(now)) break;
    const reply = (await sf.lines(fenOf(now), 'depth 13'))[0]!;
    line.push(reply.uci); tail = reply.pv.slice(1);
    hist.push(after(now, reply.uci));
    if (ending(hist.at(-1)!)) break;
  }
  if (!need) return null;
  // An answer that no further task follows belongs to the tail.
  const full = line.length === need * 2 ? [...line, ...tail] : line;
  const claims = achieves(h.at(-1)!, full.slice(0, 13));
  if (!claims.length) return null;
  return { kind: 'chance', fen: fenOf(h.at(-2)!), line: [last, ...full.slice(0, Math.max(need * 2 - 1, Math.min(13, need * 2 + 5)))], need, level: levelOf(p), motif: motif(claims) };
}
/** `h` ends with a position in which somebody slipped. */
export async function trap(h: readonly Chess[], last: string, net: Maia, sf: Stock): Promise<Omit<Task, 'id'> | null> {
  const pos = h.at(-1)!, all = moves(pos), pol = NETS.map((l) => net.policy(l, h));
  if (all.length < 6) return null;
  const avg = new Map<string, number>();
  for (const c of pol) for (const { uci, p } of c) avg.set(uci, (avg.get(uci) ?? 0) + p / NETS.length);
  // First a cheap look at what people really consider. Most positions are out after that.
  const likely = [...avg].filter(([, p]) => p > 0.05).map(([m]) => m), top = W((await sf.lines(fenOf(pos), 'depth 11'))[0]);
  if (top < 30 || top > 96) return null;
  const peek = await sf.lines(fenOf(pos), 'depth 10', likely.length, likely);
  if (peek.reduce((s, x) => s + (top - W(x) >= 14 ? avg.get(x.uci)! : 0), 0) < 0.18) return null;
  const v = await sf.lines(fenOf(pos), 'depth 12', all.length), best = W(v[0]);
  if (best < 30 || best > 96 || v.length < all.length) return null;
  const loss = new Map(v.map((x) => [x.uci, best - W(x)]));
  // Nothing in between: every move people really consider is clearly fine or clearly bad.
  if ([...avg].some(([m, p]) => p > 0.05 && loss.get(m)! > 8 && loss.get(m)! < 16)) return null;
  const bad = [...avg].filter(([m]) => loss.get(m)! >= 16).sort((a, b) => b[1] - a[1]), safe = all.filter((m) => loss.get(m)! < 10);
  if (!bad[0] || bad[0][1] < 0.18 || safe.length < 2) return null;
  const lure = bad[0][0], hit = v.find((x) => x.uci === lure)!, answer = (await sf.lines(fenOf(after(pos, lure)), 'depth 15'))[0]!;
  if (best - (100 - win(answer.cp)) < 15) return null;
  const claims = fails(pos, lure, answer.pv, answer.mate);
  if (!claims.some((c) => c.k === 'wins' || c.k === 'mate') || !hit) return null;
  const p = pol.map((c) => c.reduce((s, x) => s + (loss.get(x.uci)! < 10 ? x.p : 0), 0));
  return { kind: 'trap', fen: fenOf(h.at(-2)!), line: [last, lure, ...answer.pv.slice(0, 9)], need: 1, safe, level: levelOf(p), motif: motif(claims) };
}

if (isMainThread && import.meta.main) {
  const [secs = 60, seed = 1] = process.argv.slice(2, 4).map(Number), file = process.argv[4]!, stop = Date.now() + secs * 1000;
  let n = 0;
  await Promise.all([0, 1, 2, 3].map((w) => new Promise<void>((done) => {
    const t = new Worker(new URL(import.meta.url), { workerData: { tasks: true, w, seed, stop, only: process.argv[5] === 'traps' } });
    t.on('message', (m: string) => { appendFileSync(file, m + '\n'); n++; });
    t.on('exit', () => done());
  })));
  console.log(n);
} else if (!isMainThread && workerData?.tasks) {
  const { w, seed, stop, only } = workerData as { w: number; seed: number; stop: number; only: boolean }, net = await maia(...HAVE), sf = new Stock({ Hash: 32 }), known = new Set<string>();
  for (let g = 0; Date.now() < stop; g++) {
    const id = seed + g * 4 + w, r = rng(id), mid = 700 + r() * 1300, a = mindOf(mid + r() * 300), b = mindOf(mid + r() * 300);
    const h = [read(START)], played: string[] = [], seen = [keyOf(h[0]!)];
    let before = 50, k = 0;
    while (h.length < 150) {
      const pos = h.at(-1)!;
      if (ending(pos, seen)) break;
      const uci = await think({ name: '', ...(pos.turn === 'white' ? a : b), sight: 0 }, h, net, sf, r);
      h.push(after(pos, uci)); played.push(uci); seen.push(keyOf(h.at(-1)!));
      const now = h.at(-1)!, v = now.isCheckmate() ? 0 : W((await sf.lines(fenOf(now), 'depth 7'))[0]);
      // `before` was the mover's view, `v` is the other side's.
      const slip = before - (100 - v) >= 14;
      before = v;
      if (!slip || h.length < 7) continue;
      const found: (Omit<Task, 'id'> | null)[] = [await trap(h.slice(0, -1), played.at(-2)!, net, sf)];
      if (!only && !ending(now)) found.push(await chance(h, played.at(-1)!, net, sf));
      for (const t of found) if (t) {
        const key = keyOf(after(read(t.fen), t.line[0]!));
        if (known.has(key)) continue;
        known.add(key);
        parentPort!.postMessage(JSON.stringify({ id: `${id}.${k++}`, ...t }));
      }
      // Games that are lost for good only make the same easy tasks over and over.
      if (v < 3 || v > 97) break;
    }
  }
  sf.quit();
  process.exit(0);
}
