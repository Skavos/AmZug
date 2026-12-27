/**
 * Do the opponents play like people of their strength? Both sides are counted in the same way: how many points a move
 * gives away, and how often it is a serious mistake, as long as the game is not decided.
 * `node tools/people.ts real <lichess_db_standard_rated_….pgn.zst>` counts rapid games of people with Lichess' own analysis.
 * An unfinished download is enough. Only the counts leave this script, no names and no games.
 * `node tools/people.ts app <seconds> <seed>` lets the opponents play among themselves. Run several seeds and add them up (`RAW=1`).
 */
import { closeSync, openSync, readSync } from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';
import { after, ending, fenOf, keyOf, read, START } from '../src/core/chess.ts';
import { answer } from '../src/core/foes.ts';
import { rng } from '../src/core/rng.ts';
import { win } from '../src/core/win.ts';
import { both, maia, Stock } from './engines.ts';
import { HAVE } from './matches.ts';

/** `games`: what one side did in one game, for the scatter. */
interface Sum { moves: number; loss: number; bad: [number, number, number]; games: [loss: number, moves: number][] }
const sums = new Map<number, Sum>(), at = (r: number): Sum => { let x = sums.get(r); if (!x) sums.set(r, x = { moves: 0, loss: 0, bad: [0, 0, 0], games: [] }); return x; };
/** `v`: points for White in every position. */
function count(v: readonly number[], rate: (white: boolean) => number): void {
  for (const white of [true, false]) {
    const x = at(rate(white)); let loss = 0, n = 0;
    for (let i = white ? 0 : 1; i + 1 < v.length; i += 2) {
      const me = white ? v[i]! : 100 - v[i]!, then = white ? v[i + 1]! : 100 - v[i + 1]!, lost = Math.max(0, me - then);
      if (me <= 8 || me >= 95) continue;
      n++; loss += Math.min(50, lost); [22, 18, 14].forEach((l, k) => { x.bad[k]! += +(lost >= l); });
    }
    x.moves += n; x.loss += loss; if (n >= 8) x.games.push([loss / n, n]);
  }
}
/** The games of people with an analysis: strength of both and the points for White in every position. */
export interface Played { white: number; black: number; points: number[]; sans: string[] }
export function* played(file: string): Generator<Played> {
  const tag = new Map<string, string>();
  for (const l of rows(file)) {
    if (l[0] === '[') { const i = l.indexOf(' '); tag.set(l.slice(1, i), l.slice(i + 2, -2)); continue; }
    if (!l.startsWith('1.')) continue;
    const [base, inc] = (tag.get('TimeControl') ?? '').split('+').map(Number), white = Number(tag.get('WhiteElo')), black = Number(tag.get('BlackElo')), long = base! + 40 * inc!;
    tag.clear();
    if (!l.includes('%eval') || !(long >= 480 && long < 1500) || Math.abs(white - black) > 120) continue;
    const points = [win(20), ...[...l.matchAll(/\[%eval ([^\]]+)\]/g)].map(([, e]) => (e![0] === '#' ? (e![1] === '-' ? 0 : 100) : win(100 * Number(e))))];
    yield { white, black, points, sans: l.replace(/\{[^}]*\}/g, '').split(/\s+/).filter((x) => /^[a-hKQRBNO]/.test(x)).map((x) => x.replace(/[?!]+$/, '')) };
  }
}
/** The file is a row of packed pieces, each led by twelve bytes that say how long it is. */
export function* rows(path: string): Generator<string> {
  const f = openSync(path, 'r'), head = Buffer.alloc(12); let pos = 0, rest = '';
  while (readSync(f, head, 0, 12, pos) === 12 && head.readUInt32LE(0) === 0x184d2a50) {
    const size = head.readUInt32LE(8), b = Buffer.alloc(size); if (readSync(f, b, 0, size, pos + 12) < size) break;
    const l = (rest + zstdDecompressSync(b).toString('latin1')).split('\n'); rest = l.pop()!; yield* l; pos += 12 + size;
  }
  closeSync(f);
}

if (import.meta.main) {
  const [what, file = '60', seed = '1'] = process.argv.slice(2);
  if (what === 'real') {
    const band = (r: number): number => Math.floor(r / 100) * 100 + 50;
    for (const g of played(file)) count(g.points, (white) => band(white ? g.white : g.black));
  } else {
    const stop = Date.now() + Number(file) * 1000, sf = new Stock({ Hash: 16 }), e = both(await maia(...HAVE), sf), r = rng(Number(seed)), list = (process.env.LEVELS ?? '650,800,950,1100,1250,1400,1550,1700,1850,2000').split(',').map(Number);
    for (let g = Number(seed); Date.now() < stop; g++) {
      const s = list[g % list.length]!, h = [read(START)], seen = [keyOf(h[0]!)], v: number[] = [];
      for (let ply = 0; ply < 160; ply++) {
        const pos = h.at(-1)!, p = win((await sf.lines(fenOf(pos), 'nodes 25000'))[0]!.cp); v.push(pos.turn === 'white' ? p : 100 - p);
        h.push(after(pos, await answer({ strength: s, habit: 'plain', steer: false }, h.slice(-8), e, r, ply))); seen.push(keyOf(h.at(-1)!));
        const end = ending(h.at(-1)!, seen); if (end) { v.push(end === 'mate' ? (pos.turn === 'white' ? 100 : 0) : 50); break; }
        // People resign, so what comes long after the decision is left out here too.
        if (v.length > 16 && v.slice(-12).every((x) => x < 3 || x > 97)) break;
      }
      count(v, () => s);
    }
    sf.quit();
  }
  if (process.env.RAW) console.log(JSON.stringify([...sums]));
  else for (const [r, x] of [...sums].sort((a, b) => a[0] - b[0])) if (x.moves > 300) {
    const l = x.games.map(([v]) => Math.log(v + 0.5)), m = l.reduce((a, b) => a + b, 0) / l.length, sd = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length), n = x.games.reduce((a, [, b]) => a + b, 0) / l.length;
    console.log(r, `${x.games.length} Seiten, ${x.moves} Züge`, `Verlust ${(x.loss / x.moves).toFixed(2)}, typische Partie ${(Math.exp(m) - 0.5).toFixed(2)}, Streuung ${(sd * Math.sqrt(n)).toFixed(1)} bei ${n.toFixed(0)} Zügen`, `ab 22: ${(100 * x.bad[0] / x.moves).toFixed(1)} %`, `ab 18: ${(100 * x.bad[1] / x.moves).toFixed(1)} %`, `ab 14: ${(100 * x.bad[2] / x.moves).toFixed(1)} %`);
  }
  process.exit(0);
}
