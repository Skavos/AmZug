/**
 * Finds positions for short games: from games between human-like players, calm, clearly judged and with a real choice.
 * `node tools/scenes.ts <seconds> <first seed> [lowest level] [highest]` adds to `data/scenes.tsv`, `node tools/scenes.ts pack` picks the ones for the app.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { after, ending, fenOf, keyOf, moves, read, START } from '../src/core/chess.ts';
import { mindOf } from '../src/core/player.ts';
import { rng } from '../src/core/rng.ts';
import { extra, readScenes, writeScene, type Mood, type Scene } from '../src/core/scenes.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { HAVE, think } from './matches.ts';

const RAW = new URL('../data/scenes.tsv', import.meta.url), OUT = new URL('../public/stellungen.tsv', import.meta.url);
const moodOf = (p: number): Mood | null => (p >= 44 && p <= 58 ? 'gleich' : p >= 72 && p <= 88 ? 'vorn' : p >= 18 && p <= 34 ? 'hinten' : null);
if (isMainThread && import.meta.main) {
  if (process.argv[2] === 'pack') {
    const all = readScenes(readFileSync(RAW, 'utf8')), out: Scene[] = [], seen = new Set<string>();
    // The same number for every mood and level, so there is always something new nearby.
    for (const mood of ['gleich', 'vorn', 'hinten'] as const) for (let b = 400; b < 2200; b += 200) {
      let n = 0;
      for (const x of all) { const k = keyOf(read(x.fen)); if (n >= 14 || x.mood !== mood || x.level < b || x.level >= b + 200 || seen.has(k)) continue; seen.add(k); n++; out.push(x); }
      console.log(mood, b, n);
    }
    writeFileSync(OUT, out.map(writeScene).join('\n') + '\n'); console.log(out.length);
  } else {
    const secs = Number(process.argv[2] ?? 60), seed = Number(process.argv[3] ?? 1), [low, high] = [Number(process.argv[4] ?? 450), Number(process.argv[5] ?? 2150)], stop = Date.now() + secs * 1000;
    let n = 0;
    await Promise.all([0, 1, 2, 3].map((w) => new Promise<void>((done) => {
      const t = new Worker(new URL(import.meta.url), { workerData: { scenes: true, w, seed, stop, low, high } });
      t.on('message', (m: string) => { appendFileSync(RAW, m + '\n'); n++; }); t.on('exit', () => done());
    })));
    console.log(n);
  }
} else if (!isMainThread && workerData?.scenes) {
  const { w, seed, stop, low, high } = workerData as Record<'w' | 'seed' | 'stop' | 'low' | 'high', number>, net = await maia(...HAVE), sf = new Stock({ Hash: 32 });
  for (let g = 0; Date.now() < stop; g++) {
    const id = seed + g * 4 + w, r = rng(id), level = Math.round(low + r() * (high - low)), a = mindOf(level), h = [read(START)], at = 14 + Math.floor(r() * 34), seen = [keyOf(h[0]!)];
    let got = 0;
    while (h.length < at + 44 && got < 4 && Date.now() < stop) {
      const pos = h.at(-1)!;
      if (ending(pos, seen)) break;
      if (h.length > at && !pos.isCheck() && moves(pos).length > 12) {
        const fen = fenOf(pos), quick = (await sf.lines(fen, 'depth 6'))[0], [x, y, z] = quick && moodOf(win(quick.cp)) ? await sf.lines(fen, 'depth 12', 3) : [], p = x ? win(x.cp) : 0, mood = moodOf(p), took = h.at(-2)!.board.occupied.size() !== pos.board.occupied.size();
        // Calm: nothing was just taken, several moves are fine, and a deeper look says the same.
        if (x && y && z && mood && !took && x.mate === null && p - win(z.cp) < 9) {
          const { mine, theirs } = extra(pos, pos.turn), deep = win((await sf.lines(fen, 'depth 16'))[0]!.cp), fits = mood === 'gleich' ? !mine.length && !theirs.length : mood === 'vorn' ? mine.length > 0 && !theirs.length : theirs.length > 0 && !mine.length;
          if (fits && moodOf(deep) === mood && Math.abs(deep - p) < 7) { parentPort!.postMessage(writeScene({ id: id.toString(36) + (got || ''), mood, level, from: Math.round(deep), fen })); got++; for (let k = 0; k < 7 && !ending(h.at(-1)!); k++) h.push(after(h.at(-1)!, await think({ name: '', ...a, sight: 0 }, h, net, sf, r))); continue; }
        }
      }
      h.push(after(pos, await think({ name: '', ...a, sight: 0 }, h, net, sf, r))); seen.push(keyOf(h.at(-1)!));
    }
  }
  sf.quit(); process.exit(0);
}
