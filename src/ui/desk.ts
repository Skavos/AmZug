import type { Color } from '../core/chess.ts';
import { stands } from '../core/scenes.ts';
import { alt, go, plain, Signal, type Aspect } from './bits.ts';
import { Board } from './board.ts';
import { h } from './dom.ts';
import { drawn } from './pieces.ts';

export interface Key<T extends string> { is: T; label: string; kind: 'go' | 'alt' | 'plain'; /** Stays in its place, but there is nothing left to press. */ off?: boolean }
/**
 * Every page with a board has the same places: above who or what, then the board, below the signal with one short
 * message, at the bottom under the thumb what can be done.
 */
export class Desk {
  readonly el: HTMLElement;
  readonly top = h('div', { class: 'top' });
  readonly signal = new Signal();
  board: Board;
  private head: HTMLElement = h('h2', {});
  private text: HTMLElement = h('p', {});
  private readonly keys = h('div', { class: 'keys' });
  private readonly frame = h('div', { class: 'frame' });
  private readonly below = h('div', { class: 'below' });
  private readonly gauge: HTMLElement | null;

  /** `gauge` adds the bar at the edge of the board that shows how the player stands. */
  constructor(side: Color, gauge = false) {
    if (import.meta.env.DEV) Object.assign(window, { desk: this });
    this.board = new Board(side);
    this.gauge = gauge ? h('div', { class: `gauge ${side}`, role: 'img' }, h('i', {})) : null;
    this.frame.append(...(this.gauge ? [this.gauge] : []), this.board.el);
    if (gauge) this.frame.classList.add('gauged');
    this.el = h('main', { class: 'desk' }, this.top, this.frame, h('section', { class: 'say', 'aria-live': 'polite' }, this.signal.el, h('div', {}, this.head, this.text, this.below)), this.keys);
  }
  /** The own colour is always at the bottom. */
  turn(side: Color): void {
    if (side === this.board.side) return;
    this.board = new Board(side);
    this.frame.replaceChildren(this.board.el);
  }
  /** The own colour grows from below, as on the board. Never quite empty or full, the game is not over yet. */
  stand(points: number): void {
    this.gauge?.style.setProperty('--p', `${Math.max(3, Math.min(97, Math.round(points)))}%`);
    this.gauge?.setAttribute('aria-label', `Du stehst ${stands(points)}`);
  }
  say(head: string, text = '', a: Aspect = 'ruhe'): void {
    // New nodes only for new words, so nothing moves when the same thing is said again.
    const put = (el: HTMLElement, tag: 'h2' | 'p', t: string): HTMLElement => { if (el.dataset.t === t) return el; const x = h(tag, { 'data-t': t }, ...drawn(t)); el.replaceWith(x); return x; };
    this.head = put(this.head, 'h2', head); this.text = put(this.text, 'p', text); this.text.hidden = !text; this.below.replaceChildren(); this.signal.set(a); this.el.dataset.aspect = a; }
  add(...x: (Node | null)[]): void { this.below.append(...x.filter((y): y is Node => y !== null)); }

  /** Shows buttons and waits until one is pressed. */
  press<T extends string>(...keys: Key<T>[]): Promise<T> { return new Promise((ok) => this.put(keys, (k) => { this.keys.replaceChildren(); ok(k); })); }
  /** Waits for a move, or for one of these buttons. */
  move<T extends string>(...keys: Key<T>[]): Promise<{ uci: string } | { key: T }> {
    return new Promise((ok) => {
      const done = (x: { uci: string } | { key: T }): void => { this.board.onMove = null; this.keys.replaceChildren(); ok(x); };
      this.put(keys, (key) => done({ key }));
      this.board.onMove = (uci) => done({ uci });
    });
  }
  /** Buttons that stay while something else happens. */
  put<T extends string>(keys: Key<T>[], hear: (k: T) => void): void {
    this.keys.replaceChildren(...keys.map((k) => { const el = k.kind === 'go' ? go(k.label, () => hear(k.is)) : k.kind === 'alt' ? alt(k.label, () => hear(k.is)) : plain(k.label, () => hear(k.is)); el.dataset.is = k.is; el.disabled = k.off ?? false; return el; }));
  }
}
