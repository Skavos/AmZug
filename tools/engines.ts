/** Both engines for the tools and tests, outside the browser. */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { Engines, Line } from '../src/core/engines.ts';
import { Maia } from '../src/core/net.ts';

const root = new URL('..', import.meta.url);
export async function maia(...levels: number[]): Promise<Maia> {
  const m = await Maia.create(readFileSync(new URL('src/core/net.wasm', root)));
  for (const l of levels) m.load(l, new Uint8Array(gunzipSync(readFileSync(new URL(`public/maia/${l}.bin`, root)))));
  return m;
}

export type { Line } from '../src/core/engines.ts';
/** Stockfish as a program of its own. Values are always seen from the side to move. */
export class Stock {
  // Another version with STOCKFISH=/path. The app brings its own, newer one.
  private readonly p = spawn(process.env.STOCKFISH ?? '/usr/games/stockfish', [], { stdio: ['pipe', 'pipe', 'ignore'] });
  private buffer = '';
  private failure: Error | null = null;
  private reject: ((e: Error) => void) | null = null;
  private hear: ((line: string) => void) | null = null;
  constructor(options: Record<string, string | number> = {}) {
    const fail = (why: string): void => {
      this.failure ??= new Error(`Stockfish nicht verfügbar. Pfad mit STOCKFISH setzen. ${why}`);
      this.reject?.(this.failure);
      this.reject = this.hear = null;
    };
    this.p.on('error', (e) => fail(e.message));
    this.p.stdin.on('error', (e) => fail(e.message));
    this.p.on('close', (code) => fail(`Exit ${code}`));
    this.p.stdout.on('data', (d: Buffer) => {
      this.buffer += d.toString();
      const lines = this.buffer.split('\n'); this.buffer = lines.pop()!;
      for (const l of lines) this.hear?.(l);
    });
    for (const [k, v] of Object.entries({ Threads: 1, Hash: 32, ...options })) this.say(`setoption name ${k} value ${v}`);
  }
  private say(s: string): void { this.p.stdin.write(s + '\n'); }
  /** The best `n` moves. `limit` as Stockfish takes it, such as `depth 12` or `nodes 50000`. */
  lines(fen: string, limit: string, n = 1, only: string[] = []): Promise<Line[]> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((ok, no) => {
      this.reject = no;
      const found: Line[] = [];
      this.hear = (l) => {
        if (l.startsWith('info') && l.includes(' pv ')) {
          const t = l.split(' '), get = (k: string): string | undefined => (t.includes(k) ? t[t.indexOf(k) + 1] : undefined);
          if (t.includes('lowerbound') || t.includes('upperbound')) return;
          const mate = get('mate'), pv = t.slice(t.indexOf('pv') + 1);
          found[Number(get('multipv') ?? 1) - 1] = { uci: pv[0]!, mate: mate === undefined ? null : Number(mate), cp: mate === undefined ? Number(get('cp')) : Math.sign(Number(mate) || -1) * 10000, pv, depth: Number(get('depth')) };
        } else if (l.startsWith('bestmove')) { this.reject = this.hear = null; ok(found.filter(Boolean)); }
      };
      this.say('ucinewgame'); this.say(`setoption name MultiPV value ${n}`);
      this.say(`position fen ${fen}`);
      this.say(`go ${limit}${only.length ? ` searchmoves ${only.join(' ')}` : ''}`);
    });
  }
  quit(): void { if (!this.failure) this.say('quit'); }
}

/** Both together, as the app uses them. */
export const both = (net: Maia, sf: Stock): Engines => ({ lines: (f, l, n, o) => sf.lines(f, l, n, o), policy: async (l, h, heat) => net.policy(l, h, heat) });
