import { after, makeSquare, moveOf, other, uciOf, type Chess, type Color, type Role, type Square } from '../core/chess.ts';
import type { Mark } from '../core/marks.ts';
import type { Sign } from '../core/steps.ts';
import { h, still, svg } from './dom.ts';
import { pieceSvg } from './pieces.ts';
import { SIGN } from './signs.ts';
import { touch } from './sound.ts';

export type Light = 'hell' | 'rot' | 'gruen';
const NS = 'http://www.w3.org/2000/svg';
const NAMES: Record<Role, string> = { pawn: 'Bauer', knight: 'Springer', bishop: 'Läufer', rook: 'Turm', queen: 'Dame', king: 'König' };
export const SLIDE = 260;

/**
 * The board as part of the control panel: every square a tile, and the tiles of the last move are lit.
 * Tap the piece, then the square, or drag. Nothing else on it can be touched.
 */
export class Board {
  readonly el = h('div', { class: 'board', role: 'application', 'aria-label': 'Schachbrett' });
  private readonly tiles: HTMLElement[] = [];
  private readonly layer = document.createElementNS(NS, 'svg');
  private readonly men = new Map<Square, HTMLElement>();
  private badge: HTMLElement | null = null;
  private pos: Chess | null = null;
  private from: Square | null = null;
  private drag: { id: number; el: HTMLElement; x: number; y: number; moved: boolean; was: boolean } | null = null;
  /** Called with a legal move. Null: only to look at. */
  onMove: ((uci: string) => void) | null = null;

  readonly side: Color;

  constructor(side: Color) {
    this.side = side;
    for (let i = 0; i < 64; i++) {
      const sq = side === 'white' ? (7 - (i >> 3)) * 8 + (i & 7) : (i >> 3) * 8 + 7 - (i & 7), name = makeSquare(sq);
      const t = h('div', { class: `tile ${((sq >> 3) + sq) % 2 ? 'light' : 'dark'}`, 'data-sq': String(sq) }, i % 8 === 0 ? h('i', { class: 'rank' }, name[1]!) : null, i >= 56 ? h('i', { class: 'file' }, name[0]!) : null);
      this.tiles[sq] = t;
      this.el.append(t);
    }
    this.layer.setAttribute('viewBox', '0 0 800 800');
    this.layer.setAttribute('class', 'tracks');
    this.layer.setAttribute('aria-hidden', 'true');
    this.el.append(this.layer);
    this.el.addEventListener('pointerdown', (e) => this.down(e));
    this.el.addEventListener('pointermove', (e) => this.move(e));
    this.el.addEventListener('pointerup', (e) => this.up(e));
    this.el.addEventListener('pointercancel', () => { this.release(); this.choose(null); });
  }
  private at(sq: Square): { x: number; y: number } { const f = sq & 7, r = sq >> 3; return this.side === 'white' ? { x: f, y: 7 - r } : { x: 7 - f, y: r }; }
  private seat(el: HTMLElement, sq: Square): void { const { x, y } = this.at(sq); el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }

  get position(): Chess | null { return this.pos; }
  /** Shows a position. With `via` the moved piece slides there, everything else changes at once. */
  set(pos: Chess, via: string | null = null): void {
    this.choose(null);
    if (via && this.pos && !still.matches) {
      const m = moveOf(this.pos, via), el = this.men.get(m.from), b = this.pos.board;
      if (el) {
        const king = b.getRole(m.from) === 'king' && b.getColor(m.to) === this.pos.turn;
        const to = king ? (m.to > m.from ? m.from + 2 : m.from - 2) : m.to;
        this.men.delete(m.from);
        const taken = this.men.get(to);
        if (taken && taken !== el) { this.men.delete(to); taken.classList.add('gone'); setTimeout(() => taken.remove(), SLIDE); }
        this.men.set(to, el);
        this.seat(el, to);
        el.classList.remove('land'); void el.offsetWidth; el.classList.add('land');
      }
    }
    this.pos = pos;
    const want = new Map([...pos.board].map(([sq, p]) => [sq, p]));
    for (const [sq, el] of [...this.men]) { const p = want.get(sq); if (!p || el.dataset.p !== `${p.color}-${p.role}`) { el.remove(); this.men.delete(sq); } }
    for (const [sq, p] of want) if (!this.men.has(sq)) {
      const el = h('div', { class: 'man', 'data-p': `${p.color}-${p.role}` });
      el.innerHTML = pieceSvg(p.role, p.color === 'white');
      this.seat(el, sq);
      this.men.set(sq, el);
      this.el.append(el);
    }
    this.tiles.forEach((t, sq) => t.classList.toggle('check', pos.isCheck() && sq === pos.board.kingOf(pos.turn)));
    this.label();
  }
  /** Back to an earlier position of the same game: every piece slides to where it came from, taken ones come back. */
  back(pos: Chess): void {
    const want = new Map([...pos.board].map(([sq, p]) => [sq, `${p.color}-${p.role}`])), free = [...this.men].filter(([sq, el]) => want.get(sq) !== el.dataset.p);
    for (const [sq] of free) this.men.delete(sq);
    for (const [sq, p] of want) {
      if (this.men.has(sq)) continue;
      const i = free.findIndex(([, el]) => el.dataset.p === p);
      if (i >= 0) { const [[, el]] = free.splice(i, 1) as [[Square, HTMLElement]]; this.men.set(sq, el); this.seat(el, sq); }
    }
    for (const [, el] of free) el.remove();
    this.set(pos);
  }
  /** For screen readers: where everything stands. */
  private label(): void {
    if (!this.pos) return;
    const list = (c: Color): string => [...this.pos!.board[c]].map((sq) => `${NAMES[this.pos!.board.getRole(sq)!]} ${makeSquare(sq)}`).join(', ');
    this.el.setAttribute('aria-label', `Schachbrett. Weiß: ${list('white')}. Schwarz: ${list('black')}.`);
  }
  /** Lights the two tiles of a move, where it came from and where it stands. Everything drawn for an earlier one goes. */
  trace(uci: string | null, light: Light = 'hell'): void {
    this.layer.replaceChildren(); this.badge?.remove(); this.badge = null;
    const two = uci ? [sqOf(uci.slice(0, 2)), sqOf(uci.slice(2, 4))] : [];
    this.tiles.forEach((t, sq) => { if (two.includes(sq)) t.dataset.lit = sq === two[1] ? `${light} to` : light; else delete t.dataset.lit; });
  }
  /** A small sign at the corner of the square a move ends on: found, a serious mistake, strong, inaccurate. */
  sign(uci: string, is: Sign): void {
    const { x, y } = this.at(sqOf(uci.slice(2, 4))), el = svg(SIGN[is], `badge ${is}`);
    el.style.left = `${(x + 1) * 12.5}%`; el.style.top = `${y * 12.5}%`;
    // At the edge of the screen it stays inside.
    if (x === 7) el.classList.add('edge');
    this.badge?.remove(); this.badge = el; this.el.append(el);
    // A good move spreads from its square once, then it is quiet again.
    if (still.matches || (is !== 'gut' && is !== 'stark')) return;
    const wave = h('i', { class: 'wave', 'aria-hidden': 'true' });
    wave.style.left = `${x * 12.5}%`; wave.style.top = `${y * 12.5}%`;
    wave.addEventListener('animationend', () => wave.remove()); this.el.append(wave);
  }
  /** The found move. */
  good(uci: string): void { this.trace(uci, 'gruen'); this.sign(uci, 'gut'); }
  /** Shows what a sentence is about: thin lines to what is hit, a ring around it. */
  mark(list: readonly Mark[], light: Light = 'gruen'): void {
    const seen = new Set<Square>();
    list.forEach(({ from, at }, i) => {
      const b = this.at(at), x = b.x * 100 + 50, y = b.y * 100 + 50, late = `--d:${i * 110 + 160}ms`;
      if (from !== undefined) {
        // From the edge of the piece to the ring, so neither is painted over.
        const a = this.at(from), u = a.x * 100 + 50, v = a.y * 100 + 50, len = Math.hypot(x - u, y - v), k = (t: number): string => `${u + ((x - u) * t) / len} ${v + ((y - v) * t) / len}`;
        for (const c of ['ray under', `ray ${light}`]) { const l = document.createElementNS(NS, 'path'); l.setAttribute('d', `M${k(34)}L${k(Math.max(35, len - 46))}`); l.setAttribute('pathLength', '1'); l.setAttribute('class', c); l.setAttribute('style', late); this.layer.append(l); }
      }
      if (seen.has(at)) return;
      seen.add(at);
      for (const c of ['aim under', `aim ${light}`]) { const o = document.createElementNS(NS, 'circle'); for (const [n, w] of Object.entries({ cx: x, cy: y, r: 44, class: c, style: late })) o.setAttribute(n, String(w)); this.layer.append(o); }
    });
  }
  /** Lights single tiles, for hints. */
  glow(squares: readonly Square[], light: Light = 'hell'): void { this.tiles.forEach((t, sq) => { if (squares.includes(sq)) t.dataset.glow = light; else delete t.dataset.glow; }); }
  shake(sq: Square): void { const el = this.men.get(sq); if (el && !still.matches) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); } }

  // ---- Fingers ----
  private targets(from: Square): Square[] { return this.pos ? [...this.pos.dests(from)].map((to) => { const b = this.pos!.board; return b.getColor(to) === this.pos!.turn ? (to > from ? from + 2 : from - 2) : to; }) : []; }
  private choose(sq: Square | null): void {
    if (this.from !== null) this.men.get(this.from)?.classList.remove('up');
    this.from = sq;
    if (sq !== null) this.men.get(sq)?.classList.add('up');
    const to = sq === null ? [] : this.targets(sq), foe = this.pos && this.pos.board[other(this.pos.turn)];
    this.tiles.forEach((t, i) => { t.classList.toggle('from', i === sq); t.classList.toggle('to', to.includes(i) && !foe?.has(i)); t.classList.toggle('hit', to.includes(i) && Boolean(foe?.has(i))); });
  }
  private under(e: PointerEvent): Square | null {
    const r = this.el.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    if (x < 0 || y < 0 || x > 7 || y > 7) return null;
    return this.side === 'white' ? (7 - y) * 8 + x : y * 8 + 7 - x;
  }
  private down(e: PointerEvent): void {
    if (!this.onMove || !this.pos || this.drag || (e.target as HTMLElement).closest('.promote')) return;
    const sq = this.under(e);
    if (sq === null) return;
    if (this.from !== null && this.targets(this.from).includes(sq)) return;
    if (this.pos.board.getColor(sq) !== this.pos.turn) { this.choose(null); return; }
    const was = this.from === sq;
    this.choose(sq); if (!was) touch();
    const el = this.men.get(sq)!;
    this.drag = { id: e.pointerId, el, x: e.clientX, y: e.clientY, moved: false, was };
    this.el.setPointerCapture(e.pointerId);
  }
  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    d.moved = true;
    const r = this.el.getBoundingClientRect(), c = r.width / 8;
    d.el.classList.add('held');
    // Lifted a little above the finger, so it can be seen.
    d.el.style.transform = `translate(${e.clientX - r.left - c / 2}px, ${e.clientY - r.top - c * (e.pointerType === 'mouse' ? 0.5 : 0.95)}px) scale(${e.pointerType === 'mouse' ? 1.05 : 1.45})`;
    const over = this.under(e);
    this.tiles.forEach((t, i) => t.classList.toggle('over', i === over && this.from !== null && this.targets(this.from).includes(i)));
  }
  private release(): boolean {
    const d = this.drag;
    this.drag = null;
    this.tiles.forEach((t) => t.classList.remove('over'));
    if (d) { d.el.classList.remove('held'); for (const [sq, el] of this.men) if (el === d.el) this.seat(el, sq); }
    return Boolean(d?.moved);
  }
  private up(e: PointerEvent): void {
    if (!this.onMove || !this.pos) return;
    const d = this.drag, moved = d?.moved ?? false, sq = this.under(e), from = this.from;
    this.release();
    if (from === null || sq === null) return;
    if (this.targets(from).includes(sq)) { this.play(from, sq); return; }
    if (moved || (d?.was && sq === from)) this.choose(null);
  }
  private play(from: Square, to: Square): void {
    const pos = this.pos!, pawn = pos.board.getRole(from) === 'pawn' && (to >= 56 || to < 8), hear = this.onMove!;
    this.choose(null); touch();
    if (!pawn) { hear(uciOf(pos, moveOf(pos, makeSquare(from) + makeSquare(to)))); return; }
    const { x, y } = this.at(to), box = h('div', { class: 'promote', role: 'dialog', 'aria-label': 'Umwandeln in' });
    // The tap that opened this also ends as a click right where the first piece now is. Only a new touch counts.
    let armed = false;
    box.addEventListener('pointerdown', () => { armed = true; });
    const roles = [['queen', 'q'], ['knight', 'n'], ['rook', 'r'], ['bishop', 'b']] as const;
    for (const [role, l] of y === 0 ? roles : [...roles].reverse()) {
      const b = h('button', { 'aria-label': NAMES[role], onclick: (e: MouseEvent) => { e.stopPropagation(); if (!armed && e.detail) return; box.remove(); hear(makeSquare(from) + makeSquare(to) + l); } });
      b.innerHTML = pieceSvg(role, pos.turn === 'white');
      box.append(b);
    }
    box.style.left = `${x * 12.5}%`;
    box.style[y === 0 ? 'top' : 'bottom'] = '0';
    this.el.querySelector('.promote')?.remove();
    this.el.append(box);
    setTimeout(() => addEventListener('pointerdown', function off(e) { if (!box.contains(e.target as Node)) { box.remove(); removeEventListener('pointerdown', off, true); } }, true));
  }
  /** Plays a move from the shown position and lights it. */
  go(uci: string, light: Light = 'hell'): Chess { const next = after(this.pos!, uci); this.set(next, uci); this.trace(uci, light); return next; }
}
/** A small board to look at, for what comes next or what has just been solved. `uci`: the move that led to it. */
export function mini(pos: Chess, side: Color, uci = ''): HTMLElement {
  const el = h('span', { class: 'mini', 'aria-hidden': 'true' });
  const put = (sq: Square, m: HTMLElement): void => { const f = sq & 7, r = sq >> 3; m.style.left = `${(side === 'white' ? f : 7 - f) * 12.5}%`; m.style.top = `${(side === 'white' ? 7 - r : r) * 12.5}%`; el.append(m); };
  if (uci) for (const [cls, name] of [['von', uci.slice(0, 2)], ['nach', uci.slice(2, 4)]] as const) put(sqOf(name), h('i', { class: cls }));
  for (const [sq, p] of pos.board) {
    const m = h('i', {});
    m.innerHTML = pieceSvg(p.role, p.color === 'white');
    put(sq, m);
  }
  return el;
}
export const sqOf = (name: string): Square => (name.charCodeAt(1) - 49) * 8 + name.charCodeAt(0) - 97;
