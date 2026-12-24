/** Points given away per move at each strength, counted exactly as the look back does. For `LOSS` and `SCATTER` in `rating.ts`. `node tools/loss.ts <part> <parts> <games>` */
import { fenOf, START, uciOf } from '../src/core/chess.ts';
import { review } from '../src/core/review.ts';
import { rng } from '../src/core/rng.ts';
import type { Engines, Line } from '../src/core/engines.ts';
import { mindOf } from '../src/core/player.ts';
import { maia, Stock } from './engines.ts';
import { game, HAVE } from './matches.ts';

const [part = 0, parts = 1, games = 10] = process.argv.slice(2).map(Number);
const net = await maia(...HAVE), sf = new Stock({ Hash: 16 }), none: Engines = { lines: async () => [], policy: async () => [] };
for (let s = 400, i = 0; s <= 2400; s += 200, i++) {
  if (i % parts !== part) continue;
  const r = rng(i + 70), losses: number[] = [], n: number[] = [];
  for (let g = 0; g < games; g++) {
    const k = { name: '', ...mindOf(s) }, { history: h } = await game(k, k, net, sf, r), v: (Line | null)[] = [], moves: string[] = [];
    for (const p of h) v.push(p.isEnd() ? null : (await sf.lines(fenOf(p), 'depth 10'))[0] ?? null);
    for (let m = 0; m + 1 < h.length; m++) moves.push(moveBetween(h[m]!, h[m + 1]!));
    for (const side of ['white', 'black'] as const) { const x = await review({ start: START, moves, side, times: [] }, 0, { ...none, policy: async () => [], lines: async () => [v[0]!] }, v).catch(() => null); if (x && x.accuracy.moves >= 8) { losses.push(x.accuracy.loss); n.push(x.accuracy.moves); } }
  }
  const m = losses.reduce((a, b) => a + b, 0) / losses.length, sd = Math.sqrt(losses.reduce((a, b) => a + (b - m) ** 2, 0) / losses.length), avg = n.reduce((a, b) => a + b, 0) / n.length;
  console.log(s, 'Verlust', m.toFixed(2), 'Streuung je Partie', sd.toFixed(2), 'Züge', avg.toFixed(0), 'je Zug', (sd * Math.sqrt(avg)).toFixed(1));
}
sf.quit();
process.exit(0);
function moveBetween(a: Parameters<typeof uciOf>[0], b: Parameters<typeof uciOf>[0]): string {
  const goal = fenOf(b);
  for (const m of moves_(a)) if (fenOf(after(a, m)) === goal) return m;
  throw new Error('kein Zug');
}
import { after, moves as moves_ } from '../src/core/chess.ts';
