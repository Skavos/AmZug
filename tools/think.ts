/**
 * Where does thinking pay? In real games: how many serious mistakes did people make in positions that `care.ts` calls
 * risky, and how long did they think there? The table is in docs/PRUEFUNG.md.
 * `node tools/think.ts <games.pgn.zst> <seconds> <part> <parts> <out.json>` looks at positions.
 * `node tools/think.ts <out.json> …` adds the files up. Names in the games are never read.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { makeUci } from 'chessops';
import { parseSan } from 'chessops/san';
import { HARD, risk } from '../src/core/care.ts';
import { after, fenOf, read, START } from '../src/core/chess.ts';
import { LOOK, slip } from '../src/core/judge.ts';
import { rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { both, maia, Stock } from './engines.ts';
import { HAVE } from './matches.ts';
import { rows } from './people.ts';

type Row = [rating: number, risk: number, seconds: number, bad: 0 | 1];
const args = process.argv.slice(2);
if (args.length && args.every((x) => x.endsWith('.json'))) {
  const all = args.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Row[]);
  const show = (name: string, x: Row[]): void => {
    const p = x.filter((r) => r[3]).length / x.length, t = x.map((r) => r[2]).sort((a, b) => a - b)[x.length >> 1];
    console.log(name.padEnd(28), `${x.length} Stellungen (${Math.round((100 * x.length) / all.length)} %), grob ${(100 * p).toFixed(1)} +- ${(100 * Math.sqrt((p * (1 - p)) / x.length)).toFixed(1)} %, Mitte ${t} Sek.`);
  };
  for (const [a, b] of [[0, 5], [5, 15], [15, 25], [25, 35], [35, 50], [50, 101], [0, HARD], [HARD, 101]] as const) show(`Risiko ${a} bis ${b}`, all.filter((r) => r[1] >= a && r[1] < b));
  for (const [name, f] of [['heikel', (r: Row) => r[1] >= HARD], ['ruhig', (r: Row) => r[1] < 5]] as const) for (const [a, b] of [[0, 10], [10, 40], [40, 1e4]] as const) show(`${name}, ${a} bis ${b} Sek.`, all.filter((r) => f(r) && r[2] >= a && r[2] < b));
} else {
  const [file, secs, part, parts, out] = args as [string, string, string, string, string], stop = Date.now() + Number(secs) * 1000;
  const sf = new Stock({ Hash: 16 }), e = both(await maia(...HAVE), sf), r = rng(7 + Number(part)), tag = new Map<string, string>(), found: Row[] = []; let g = 0;
  const clock = (c: string): number => c.split(':').reduce((a, x) => a * 60 + Number(x), 0);
  for (const l of rows(file)) {
    if (l[0] === '[') { const i = l.indexOf(' '); tag.set(l.slice(1, i), l.slice(i + 2, -2)); continue; }
    if (!l.startsWith('1.')) continue;
    const [base = 0, plus = 0] = (tag.get('TimeControl') ?? '').split('+').map(Number), W = Number(tag.get('WhiteElo')), B = Number(tag.get('BlackElo')), long = base + 40 * plus; tag.clear();
    // Ten to thirty minutes, checked by the server, both about as strong.
    if (!l.includes('%eval') || !l.includes('%clk') || !(long >= 600 && long <= 1800) || Math.abs(W - B) > 150 || Math.min(W, B) < 700 || Math.max(W, B) > 1700) continue;
    if (g++ % Number(parts) !== Number(part)) continue;
    if (Date.now() > stop) break;
    const pts = [win(20), ...[...l.matchAll(/\[%eval ([^\]]+)\]/g)].map(([, x]) => (x![0] === '#' ? (x![1] === '-' ? 0 : 100) : win(100 * Number(x))))], left = [...l.matchAll(/\[%clk ([^\]]+)\]/g)].map(([, x]) => clock(x!));
    const sans = l.replace(/\{[^}]*\}/g, '').split(/\s+/).filter((x) => /^[a-hKQRBNO]/.test(x)).map((x) => x.replace(/[?!]+$/, '')), h = [read(START)], pick = new Set(Array.from({ length: 4 }, () => 10 + Math.floor(r() * Math.max(1, sans.length - 12))));
    for (const [i, san] of sans.entries()) {
      const pos = h.at(-1)!, m = parseSan(pos, san); if (!m) break;
      const before = left[i - 2], now = left[i], a = pts[i], b = pts[i + 1];
      // Not in time trouble and not decided.
      if (pick.has(i) && a !== undefined && b !== undefined && before !== undefined && now !== undefined && before > 90) {
        const white = i % 2 === 0, me = white ? W : B, was = white ? a : 100 - a, then = white ? b : 100 - b;
        if (was > 12 && was < 95) { const best = (await sf.lines(fenOf(pos), LOOK))[0]; if (best) found.push([me, Math.round(10 * await risk(h.slice(-8), me, e, best)) / 10, before - now + plus, then <= 88 && was - then >= slip(me) ? 1 : 0]); }
      }
      h.push(after(pos, makeUci(m)));
    }
  }
  sf.quit(); writeFileSync(out, JSON.stringify(found)); console.log(found.length); process.exit(0);
}
