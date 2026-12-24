/**
 * The same positions from real games: what did people of a rating give away there, and what would the opponent, for
 * every `heat` and `sight` of `player.ts`? The numbers there come from the lines where both agree.
 * `node tools/heat.ts <games.pgn.zst> <seconds> <part> <parts> <out.json>` looks at positions, `BANDS`, `EACH`, `SEED` choose which.
 * `node tools/heat.ts <out.json> …` adds the files up. Shown is the average loss and how many of 100 moves are serious mistakes.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { makeUci } from 'chessops';
import { parseSan } from 'chessops/san';
import { after, fenOf, moves, read, START } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { HAVE } from './matches.ts';
import { played } from './people.ts';

type Pair = [loss: number, bad: number];
interface Sum { n: number; people: Pair; heat: Pair[]; sight: Pair[] }
const HEATS = [0.6, 0.8, 1, 1.25, 1.6, 2, 2.6, 3.4], SIGHTS = [0.01, 0.03, 0.06, 0.12, 0.25], args = process.argv.slice(2);
if (args.every((x) => x.endsWith('.json'))) {
  const all = new Map<number, Sum>();
  for (const f of args) for (const [b, x] of JSON.parse(readFileSync(f, 'utf8')) as [number, Sum][]) {
    const y = all.get(b); if (!y) { all.set(b, x); continue; }
    const plus = (a: Pair, c: Pair): void => { a[0] += c[0]; a[1] += c[1]; };
    y.n += x.n; plus(y.people, x.people); y.heat.forEach((h, i) => plus(h, x.heat[i]!)); y.sight.forEach((h, i) => plus(h, x.sight[i]!));
  }
  for (const [b, x] of [...all].sort((a, c) => a[0] - c[0])) {
    const f = (p: Pair): string => `${(p[0] / x.n).toFixed(1)}/${(100 * p[1] / x.n).toFixed(0)}`;
    console.log(b, `${x.n} Stellungen, Leute ${f(x.people)}`, '| heat', ...x.heat.map((h, i) => `${HEATS[i]}: ${f(h)}`), '| sight', ...x.sight.map((h, i) => `${SIGHTS[i]}: ${f(h)}`));
  }
  process.exit(0);
}

const [file, secs, part, parts, out] = args as [string, string, string, string, string], stop = Date.now() + Number(secs) * 1000;
const bands = (process.env.BANDS ?? '550,700,850,1000,1150,1300,1450,1600,1750,1900,2050,2250').split(',').map(Number), each = Number(process.env.EACH ?? 5);
const net = await maia(...HAVE), sf = new Stock({ Hash: 16 }), r = rng(Number(process.env.SEED ?? 100) + Number(part)), none = (): Pair => [0, 0];
const sum = new Map<number, Sum>(bands.map((b) => [b, { n: 0, people: none(), heat: HEATS.map(none), sight: SIGHTS.map(none) }]));
/** People's games write castling as the king moving two squares, the engine as well, the board library as king takes rook. */
const castled: Record<string, string> = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' };
const inside = (v: number): boolean => v > 8 && v < 95;
let n = 0;
for (const { white, black, points: v, sans } of played(file)) {
  if (Date.now() > stop) break;
  const mid = (white + black) / 2, band = bands.reduce((a, c) => (Math.abs(c - mid) < Math.abs(a - mid) ? c : a)), x = sum.get(band)!;
  if (Math.abs(band - mid) > 75 || n++ % Number(parts) !== Number(part)) continue;
  // Common ratings wait for the rare ones.
  if (x.n > 60 + Math.min(...[...sum.values()].map((y) => y.n))) continue;
  const h = [read(START)], ucis: string[] = [];
  for (const s of sans) { const pos = h.at(-1)!, m = parseSan(pos, s); if (!m) break; ucis.push(makeUci(m)); h.push(after(pos, makeUci(m))); }
  const open = ucis.map((_, i) => i).filter((i) => i < v.length && inside(v[i]!) && inside(100 - v[i]!));
  for (let k = 0; k < each && open.length; k++) {
    const i = open.splice(Math.floor(r() * open.length), 1)[0]!, pos = h[i]!, all = moves(pos);
    const worth = new Map((await sf.lines(fenOf(pos), 'nodes 60000', all.length)).map((f) => [f.uci, win(f.cp)])), best = Math.max(...worth.values());
    const cost = (u: string): number | null => (worth.has(u) ? Math.min(50, best - worth.get(u)!) : null), mine = cost(ucis[i]!) ?? cost(castled[ucis[i]!] ?? '');
    if (mine === null || !inside(best)) continue;
    const p = net.policy(Math.round(Math.max(1100, Math.min(1900, band)) / 100) * 100, h.slice(Math.max(0, i - 7), i + 1));
    const add = (q: { uci: string; p: number }[], to: Pair): void => { const s = q.reduce((a, c) => a + c.p, 0); for (const c of q) { const d = cost(c.uci); if (d !== null) { to[0] += c.p / s * d; to[1] += c.p / s * +(d >= 22); } } };
    x.n++; x.people[0] += mine; x.people[1] += +(mine >= 22);
    HEATS.forEach((t, j) => add(p.map((c) => ({ uci: c.uci, p: c.p ** (1 / t) })), x.heat[j]!));
    const cand = p.filter((c, j) => j < 8 && c.p > 0.004 && worth.has(c.uci)), top = Math.max(...cand.map((c) => worth.get(c.uci)!));
    SIGHTS.forEach((t, j) => add(cand.map((c) => ({ uci: c.uci, p: c.p * Math.exp((worth.get(c.uci)! - top) * t) })), x.sight[j]!));
  }
}
sf.quit(); writeFileSync(out, JSON.stringify([...sum])); process.exit(0);
