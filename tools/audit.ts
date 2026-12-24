/**
 * A second opinion on everything the app calls a good move: native Stockfish looks deeper than the app does.
 * `node tools/audit.ts` prints every task whose solution gives something away or whose tempting move is harmless.
 */
import { readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { after, ending, fenOf, read, say, type Chess } from '../src/core/chess.ts';
import { unpack } from '../src/core/bank.ts';
import { win } from '../src/core/win.ts';
import { Stock } from './engines.ts';

const NODES = 'nodes 250000';
if (isMainThread) {
  const bad: string[] = []; let n = 0, moves = 0, sum = 0, worst = 0;
  await Promise.all([0, 1, 2, 3].map((w) => new Promise<void>((done) => {
    const t = new Worker(new URL(import.meta.url), { workerData: { w } });
    t.on('message', (m: { bad?: string; loss?: number }) => { if (m.bad) bad.push(m.bad); else if (m.loss !== undefined) { moves++; sum += m.loss; worst = Math.max(worst, m.loss); } else n++; }); t.on('exit', () => done());
  })));
  console.log(`${n} Aufgaben, ${moves} Lösungszüge, im Schnitt ${(sum / moves).toFixed(2)} von 100 Punkten schlechter als der beste Zug, höchstens ${worst.toFixed(1)}. Auffällig: ${bad.length}`);
  for (const b of bad.sort()) console.log(b);
} else {
  const sf = new Stock({ Hash: 32 }), tasks = readFileSync(new URL('../public/aufgaben.tsv', import.meta.url), 'utf8').trim().split('\n').map(unpack).filter((_, i) => i % 4 === workerData.w);
  const best = async (p: Chess): Promise<number> => { const e = ending(p); return e ? (e === 'mate' ? 0 : 50) : win((await sf.lines(fenOf(p), NODES))[0]!.cp); };
  for (const t of tasks) {
    let p = after(read(t.fen), t.line[0]!);
    if (t.kind === 'trap') {
      const top = await best(p), lure = top - (100 - (await best(after(p, t.line[1]!))));
      if (lure < 14) parentPort!.postMessage({ bad: `Falle ${t.id} (${t.level}): ${say(p, t.line[1]!)} kostet nur ${lure.toFixed(0)}` });
      let good = Infinity; for (const m of (t.safe ?? []).slice(0, 3)) good = Math.min(good, top - (100 - (await best(after(p, m)))));
      if (good > 8) parentPort!.postMessage({ bad: `Falle ${t.id} (${t.level}): sicherer Zug kostet ${good.toFixed(0)}` }); else parentPort!.postMessage({ loss: Math.max(0, good) });
    } else for (let i = 0; i < t.need; i++) {
      const m = t.line[1 + i * 2]!, loss = (await best(p)) - (100 - (await best(after(p, m))));
      parentPort!.postMessage({ loss: Math.max(0, loss) });
      if (loss > 6) parentPort!.postMessage({ bad: `Chance ${t.id} (${t.level}, ${t.motif ?? ''}): ${say(p, m)} kostet ${loss.toFixed(0)}` });
      p = after(p, m); const a = t.line[2 + i * 2]; if (a) p = after(p, a); else break;
    }
    parentPort!.postMessage({});
  }
  sf.quit(); process.exit(0);
}
