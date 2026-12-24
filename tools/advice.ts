/**
 * Is the move the app recommends really good, and is a "Halt" really deserved? The app itself runs in a browser with its
 * own engines, on positions from games of people of all strengths. Then native Stockfish looks much deeper.
 * `node tools/advice.ts <positions> <seed>`
 */
import { after, ending, fenOf, keyOf, read, say, type Chess } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import { slip } from '../src/core/judge.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { game, HAVE, KINDS } from './matches.ts';
import { open } from '../tests/browser.ts';

const n = Number(process.argv[2] ?? 200), r = rng(Number(process.argv[3] ?? 1)), net = await maia(...HAVE), sf = new Stock({ Hash: 32 });
interface Case { fens: string[]; level: number; uci: string }
const cases: Case[] = [];
while (cases.length < n) {
  const k = KINDS[Math.floor(r() * 9)]!, g = await game({ ...k, sight: 0 }, { ...k, sight: 0 }, net, sf, r);
  for (let i = 6 + Math.floor(r() * 8); i < g.history.length - 1 && cases.length < n; i += 7 + Math.floor(r() * 6)) {
    const pos = g.history[i]!, next = g.history[i + 1]!; let uci = '';
    for (const c of net.policy(k.level, g.history.slice(Math.max(0, i - 7), i + 1), 1)) if (keyOf(after(pos, c.uci)) === keyOf(next)) uci = c.uci;
    if (uci) cases.push({ fens: g.history.slice(Math.max(0, i - 7), i + 1).map((x) => fenOf(x)), level: Number(k.name), uci });
  }
}
const s = await open(), said = await Promise.all([0, 1, 2].map(async (w) => {
  const p = await s.page(), mine = cases.filter((_, i) => i % 3 === w);
  const out = await p.evaluate(async (list) => {
    const at = (window as any).part, { engines } = await at('src/ui/engines.ts'), { read } = await at('src/core/chess.ts'), { judge, suited } = await at('src/core/judge.ts'), e = engines, res: { advice: string; good: string[]; loss: number }[] = [];
    for (const c of list) { const h = c.fens.map((f: string) => read(f)), v = await judge(h.at(-1), c.uci, e), a = await suited(h, c.level, e, v.best); res.push({ advice: a.uci, good: a.good, loss: v.loss }); }
    return res;
  }, mine);
  return mine.map((c, i) => ({ ...c, ...out[i]! }));
}));
await s.close();
const all = said.flat(), value = async (sf: Stock, p: Chess, uci: string): Promise<number> => { const q = after(p, uci), e = ending(q); return e ? (e === 'mate' ? 100 : 50) : 100 - win((await sf.lines(fenOf(q), 'nodes 600000'))[0]!.cp); };
let sum = 0, worst = 0; const over: string[] = [], wrong: string[] = [], missed: string[] = []; let halts = 0;
await Promise.all([sf, new Stock({ Hash: 32 }), new Stock({ Hash: 32 })].map(async (sf, w) => { for (const c of all.filter((_, i) => i % 3 === w)) {
  const p = read(c.fens.at(-1)!), top = win((await sf.lines(fenOf(p), 'nodes 600000'))[0]!.cp), l = Math.max(0, top - (await value(sf, p, c.advice))), own = Math.max(0, top - (await value(sf, p, c.uci))), bar = slip(c.level);
  sum += l; worst = Math.max(worst, l); if (l > 10) over.push(`${fenOf(p)}  Rat ${say(p, c.advice)} kostet ${l.toFixed(0)}`);
  if (c.loss >= bar) { halts++; if (own < bar / 2) wrong.push(`${fenOf(p)}  Halt bei ${say(p, c.uci)}, App ${c.loss.toFixed(0)}, tief ${own.toFixed(0)}`); } else if (own > bar * 1.6) missed.push(`${fenOf(p)}  kein Halt bei ${say(p, c.uci)}, App ${c.loss.toFixed(0)}, tief ${own.toFixed(0)}`);
} sf.quit(); }));
console.log(`${all.length} Stellungen. Der empfohlene Zug kostet im Schnitt ${(sum / all.length).toFixed(2)} von 100 Punkten, höchstens ${worst.toFixed(0)}. Mehr als 10: ${over.length}. Halt: ${halts}, davon zu Unrecht ${wrong.length}. Grobe Fehler ohne Halt: ${missed.length}.`);
for (const x of [...over, ...wrong, ...missed]) console.log(x);
process.exit(0);
