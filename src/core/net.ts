import { castlingSide, type Chess } from 'chessops/chess';
import type { SquareSet } from 'chessops/squareSet';
import { keyOf, makeSquare, moveOf, moves } from './chess.ts';

/**
 * Maia: networks that learned from millions of games which move people of one strength play.
 * McIlroy-Young u. a. 2020, https://arxiv.org/abs/2006.01855. The calculation itself is `native/net.c`.
 */
export const LEVELS = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900] as const;
export type Level = (typeof LEVELS)[number];
export interface Choice { uci: string; p: number }

const C = 64, SE = 8, IN = 112, OUT = 80;
const CONVS: [number, number][] = [[IN, C], ...Array.from({ length: 12 }, (): [number, number] => [C, C]), [C, C], [C, OUT]];
const SE_SIZE = SE * C + SE + 2 * C * SE + 2 * C;
export const FLOATS = CONVS.reduce((s, [i, o]) => s + 9 * i * o + o, 0) + 6 * SE_SIZE;

interface Engine { memory: WebAssembly.Memory; input(): number; output(): number; heap(): number; forward(w: number): void }

export class Maia {
  private readonly at = new Map<number, number>();
  private readonly e: Engine;
  private next: number;
  private constructor(e: Engine) { this.e = e; this.next = (e.heap() + 15) & ~15; }
  static async create(wasm: BufferSource): Promise<Maia> {
    const { instance } = await WebAssembly.instantiate(wasm);
    return new Maia(instance.exports as unknown as Engine);
  }
  has(level: number): boolean { return this.at.has(level); }

  /** Takes a file from `tools/nets.ts`, already unzipped, and spreads it out as the calculation wants it. */
  load(level: number, file: Uint8Array): void {
    if (this.has(level)) return;
    const need = this.next + FLOATS * 4 + 64, have = this.e.memory.buffer.byteLength;
    if (need > have) this.e.memory.grow(Math.ceil((need - have) / 65536));
    const w = new Float32Array(this.e.memory.buffer, this.next, FLOATS);
    const weights = CONVS.reduce((s, [i, o]) => s + 9 * i * o, 0), head = (file.length - weights) / 4;
    const f = new Float32Array(file.slice(0, head * 4).buffer), q = new Int8Array(file.buffer, file.byteOffset + head * 4, weights);
    let fi = 0, qi = 0, wi = 0;
    CONVS.forEach(([i, o], k) => {
      const n = 9 * i * o;
      for (let x = 0; x < n; x++) w[wi + x] = q[qi + x]! * f[fi + x % o]!;
      w.set(f.subarray(fi + o, fi + 2 * o), wi + n);
      fi += 2 * o; qi += n; wi += n + o;
      if (k > 0 && k <= 12 && k % 2 === 0) { w.set(f.subarray(fi, fi + SE_SIZE), wi); fi += SE_SIZE; wi += SE_SIZE; }
    });
    this.at.set(level, this.next);
    this.next += FLOATS * 4;
  }

  /** How likely people of this strength play each move. `history` runs from the oldest to the present position. */
  policy(level: number, history: readonly Chess[], heat = 1): Choice[] {
    const pos = history.at(-1)!, at = this.at.get(level);
    if (at === undefined) throw new Error(`Netz ${level} fehlt`);
    encode(history, new Float32Array(this.e.memory.buffer, this.e.input(), IN * 64));
    this.e.forward(at);
    const out = new Float32Array(this.e.memory.buffer, this.e.output(), OUT * 64), black = pos.turn === 'black';
    const all = moves(pos), raw = all.map((m) => out[slot(castle(pos, m), black)]! / heat), top = Math.max(...raw);
    const e = raw.map((x) => Math.exp(x - top)), sum = e.reduce((s, x) => s + x, 0);
    return all.map((uci, i) => ({ uci, p: e[i]! / sum })).sort((x, y) => y.p - x.p);
  }
}

/** The networks know castling as the king taking its own rook. */
function castle(pos: Chess, uci: string): string {
  const m = moveOf(pos, uci);
  return castlingSide(pos, m) ? makeSquare(m.from) + makeSquare(m.to) : uci;
}

const ROLES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const;
/** The 112 planes of Leela Chess Zero: eight positions, castling, colour, 50 moves. Always seen by the side to move. */
export function encode(history: readonly Chess[], x: Float32Array): void {
  x.fill(0);
  const pos = history.at(-1)!, us = pos.turn, them = us === 'white' ? 'black' : 'white', flip = us === 'black' ? 56 : 0;
  const put = (set: SquareSet, plane: number): void => { for (const s of set) x[(s ^ flip) * IN + plane] = 1; };
  const fill = (plane: number, v: number): void => { if (v) for (let s = 0; s < 64; s++) x[s * IN + plane] = v; };
  const keys = history.map(keyOf), started = keys[0]!.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w');
  for (let t = 0; t < 8; t++) {
    let i = history.length - 1 - t;
    if (i < 0) { if (started) break; i = 0; }
    const b = history[i]!.board;
    ROLES.forEach((role, r) => { put(b[role].intersect(b[us]), t * 13 + r); put(b[role].intersect(b[them]), t * 13 + 6 + r); });
    if (keys.indexOf(keys[i]!) < i) fill(t * 13 + 12, 1);
  }
  const can = (c: 'white' | 'black', side: 'a' | 'h'): number => (pos.castles.rook[c][side] !== undefined ? 1 : 0);
  fill(104, can(us, 'a')); fill(105, can(us, 'h')); fill(106, can(them, 'a')); fill(107, can(them, 'h'));
  fill(108, flip ? 1 : 0); fill(109, pos.halfmoves); fill(111, 1);
}

const DIR = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
const JUMP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const sq = (s: string, i: number, flip: boolean): [number, number] => [s.charCodeAt(i) - 97, flip ? 8 - Number(s[i + 1]) : Number(s[i + 1]) - 1];
/** Where the network puts a move. Order as in lczero-training, `lc0_az_policy_map.py`. Turning into a knight is the plain move. */
export function slot(uci: string, black: boolean): number {
  const [f, r] = sq(uci, 0, black), [g, s] = sq(uci, 2, black), dx = g - f, dy = s - r, from = r * 8 + f, p = uci[4];
  let plane: number;
  const jump = JUMP.findIndex(([x, y]) => x === dx && y === dy);
  if (p && p !== 'n') plane = 64 + (dx + 1) * 3 + 'rbq'.indexOf(p);
  else if (jump >= 0) plane = 56 + jump;
  else { const n = Math.max(Math.abs(dx), Math.abs(dy)); plane = DIR.findIndex(([x, y]) => x === Math.sign(dx) && y === Math.sign(dy)) * 7 + n - 1; }
  return from * OUT + plane;
}
