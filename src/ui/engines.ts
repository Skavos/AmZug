import type { Chess } from 'chessops/chess';
import { fenOf } from '../core/chess.ts';
import type { Engines, Line } from '../core/engines.ts';
import type { Choice } from '../core/net.ts';

/** Both engines, each in its own thread, asked one thing at a time. */
const base = import.meta.env.BASE_URL;
interface Job { fen: string; limit: string; n: number; only: string[]; ok: (l: Line[]) => void; no: (e: Error) => void }

class Fish {
  private w: Worker | null = null;
  private readonly jobs: Job[] = [];
  private now: Job | null = null;
  private found: Line[] = [];
  private ready = false;
  private start(): void {
    const w = this.w = new Worker(`${base}stockfish/stockfish-19-lite-single.js`);
    w.onmessage = (e: MessageEvent<string>) => this.hear(e.data);
    w.onerror = () => { this.w = null; this.ready = false; const lost = [...(this.now ? [this.now] : []), ...this.jobs.splice(0)]; this.now = null; for (const j of lost) j.no(new Error('Stockfish startet nicht.')); };
    w.postMessage('uci');
  }
  ask(fen: string, limit: string, n: number, only: string[], soon: boolean): Promise<Line[]> {
    return new Promise((ok, no) => {
      const j = { fen, limit, n, only, ok, no };
      if (soon) this.jobs.unshift(j); else this.jobs.push(j);
      if (!this.w) this.start(); else this.go();
    });
  }
  private go(): void {
    if (this.now || !this.ready) return;
    const j = this.now = this.jobs.shift() ?? null;
    if (!j) return;
    this.found = [];
    // Forgets what it saw before. Leftovers from other positions once made it praise a move that loses the queen.
    for (const m of ['ucinewgame', `setoption name MultiPV value ${j.n}`, `position fen ${j.fen}`, `go ${j.limit}${j.only.length ? ` searchmoves ${j.only.join(' ')}` : ''}`]) this.w!.postMessage(m);
  }
  private hear(l: string): void {
    if (l === 'uciok') { this.ready = true; this.go(); return; }
    if (l.startsWith('info') && l.includes(' pv ')) {
      const t = l.split(' '), get = (k: string): string | undefined => (t.includes(k) ? t[t.indexOf(k) + 1] : undefined);
      if (t.includes('lowerbound') || t.includes('upperbound')) return;
      const mate = get('mate'), pv = t.slice(t.indexOf('pv') + 1), at = pv.indexOf('bmc');
      const line = at < 0 ? pv : pv.slice(0, at);
      this.found[Number(get('multipv') ?? 1) - 1] = { uci: line[0]!, mate: mate === undefined ? null : Number(mate), cp: mate === undefined ? Number(get('cp')) : Math.sign(Number(mate) || -1) * 10000, pv: line, depth: Number(get('depth')) };
    } else if (l.startsWith('bestmove')) { const j = this.now; this.now = null; j?.ok(this.found.filter(Boolean)); this.go(); }
  }
}
const fish = new Fish();

let maia: Worker | null = null, count = 0;
const waiting = new Map<number, { ok: (c: Choice[]) => void; no: (e: Error) => void }>();
function policy(level: number, h: readonly Chess[], heat = 1): Promise<Choice[]> {
  if (!maia) {
    maia = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' });
    maia.onmessage = (e: MessageEvent<{ id: number; choices?: Choice[]; error?: string }>) => {
      const w = waiting.get(e.data.id); waiting.delete(e.data.id);
      if (e.data.choices) w?.ok(e.data.choices); else w?.no(new Error(e.data.error));
    };
    maia.onerror = () => { maia = null; for (const w of waiting.values()) w.no(new Error('Der Gegner startet nicht.')); waiting.clear(); };
  }
  return new Promise((ok, no) => { const id = ++count; waiting.set(id, { ok, no }); maia!.postMessage({ id, level, fens: h.slice(-8).map(fenOf), heat, base: new URL(base, location.href).href }); });
}
/** What the player waits for goes first. */
export const engines: Engines = { lines: (f, l, n = 1, o = []) => fish.ask(f, l, n, o, true), policy };
/** Work ahead in the background. */
export const later: Engines = { lines: (f, l, n = 1, o = []) => fish.ask(f, l, n, o, false), policy };
