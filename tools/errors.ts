/** How many errors each kind of opponent makes, to set the strengths beside those of people. `node tools/errors.ts <part> <parts>` */
import { fenOf } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { game, HAVE, KINDS } from './matches.ts';

const [part = 0, parts = 1, games = 8] = process.argv.slice(2).map(Number);
const net = await maia(...HAVE), sf = new Stock({ Hash: 16 }), cap = (x: number): number => Math.max(-1000, Math.min(1000, x));
for (const [i, k] of KINDS.entries()) {
  if (i % parts !== part) continue;
  const r = rng(i + 7);
  let loss = 0, blunders = 0, n = 0;
  for (let g = 0; g < games; g++) {
    const { history } = await game(k, k, net, sf, r);
    const v: number[] = [];
    for (const p of history) v.push(cap((await sf.lines(fenOf(p), 'nodes 12000'))[0]?.cp ?? (p.isCheck() ? -1000 : 0)));
    for (let m = 0; m + 1 < v.length; m++) { const a = v[m]!, b = -v[m + 1]!; loss += Math.max(0, a - b); blunders += +(win(a) - win(b) >= 15); n++; }
  }
  console.log(k.name.padEnd(12), 'cp', (loss / n).toFixed(0).padStart(4), ' grobe Fehler je 100:', (100 * blunders / n).toFixed(1), ' Züge', n);
}
sf.quit();
