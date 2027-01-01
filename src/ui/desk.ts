import type { Chess, Color, Role } from '../core/chess.ts';
import { makeSquare, moveOf } from '../core/chess.ts';
import { stands, taken } from '../core/scenes.ts';
import type { Hand, Sign, Step } from '../core/steps.ts';
import { DEN, NOUN, tell } from '../core/tell.ts';
import { several, type Motif } from '../core/why.ts';
import { alt, go, ICON, plain, Signal, type Aspect } from './bits.ts';
import { Board, type Light } from './board.ts';
import { h, still, svg } from './dom.ts';
import { drawn, pieceSvg } from './pieces.ts';
import { MOTIF, SAYS, SIGN } from './signs.ts';
import { sound } from './sound.ts';

export interface Key<T extends string> { is: T; label: string; kind: 'go' | 'alt' | 'plain' }
/** What stands beside the heading: a sign for how it went, a motif, or who is to move. */
export type Mark = Sign | Motif | Color | null;
/** The heading over one or more steps. `mine`: the player gains what changes hands there, otherwise it is lost. */
export interface Head { head: string; mark?: Mark; mine?: boolean }
export type Shown = Step & Head & { light?: Light; /** How the player stands then, for the bar at the edge. */ stand?: number };

/**
 * Every page with a board has the same places: above who or what, then the board, below one short message, under that
 * the moves to look at one by one, at the bottom under the thumb what can be done. The signal of the railway only
 * stands where somebody answers the moves, because there it can stop one.
 */
export class Desk {
  readonly el: HTMLElement;
  readonly top = h('div', { class: 'top' });
  readonly signal: Signal | null;
  board: Board;
  private head: HTMLElement = h('h2', {});
  private text: HTMLElement = h('p', {});
  private readonly mark = h('span', { class: 'mark' });
  private readonly trade = h('span', { class: 'trade' });
  private readonly strip = h('div', { class: 'walk', hidden: true });
  private readonly keys = h('div', { class: 'keys' });
  private readonly frame = h('div', { class: 'frame' });
  private readonly below = h('div', { class: 'below' });
  private readonly gauge: HTMLElement | null;
  /** Pieces that are off the board: what the opponent took above, what the player took below. */
  private readonly lost: [HTMLElement, HTMLElement] | null;
  /** What was said last, so it can come back after a look at earlier moves. */
  private said: [Head, string] = [{ head: '' }, ''];
  /** The moves of a running game. With it the player can look back while it is their turn. */
  past: { hist: readonly Chess[]; moves: readonly string[]; foe: string } | null = null;

  /** `gauge` adds the bar at the edge of the board that shows how the player stands, `play` is for pages with an opponent. */
  constructor(side: Color, { gauge = false, play = false, count = false } = {}) {
    if (import.meta.env.DEV) Object.assign(window, { desk: this });
    this.board = new Board(side);
    this.signal = play ? new Signal() : null;
    this.gauge = gauge ? h('div', { class: `gauge ${side}`, role: 'img' }, h('i', {})) : null;
    this.lost = count ? [h('div', { class: 'taken' }), h('div', { class: 'taken' })] : null;
    this.frame.append(...(this.gauge ? [this.gauge] : []), this.board.el);
    if (gauge) this.frame.classList.add('gauged');
    this.el = h('main', { class: `desk${play ? ' play' : ''}${count ? ' count' : ''}` }, this.top, this.lost?.[0], this.frame, this.lost?.[1],
      h('section', { class: 'say', 'aria-live': 'polite' }, this.signal?.el ?? this.mark, h('div', {}, h('div', { class: 'title' }, this.head, this.trade), this.text, this.below)), this.strip, this.keys);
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
  /** Which pieces are gone in this position, and who has more. */
  count(pos: Chess): void {
    if (!this.lost) return;
    const me = this.board.side, foe = me === 'white' ? 'black' : 'white', t = taken(pos, me);
    for (const [el, roles, colour, more, who] of [[this.lost[0], t.mine, me, -t.more, 'Dir fehlen'], [this.lost[1], t.theirs, foe, t.more, 'Dem Gegner fehlen']] as const) {
      const key = `${roles.join()}|${more > 0 ? more : ''}`;
      if (el.dataset.k === key) continue;
      const was = (el.dataset.k ?? key).split('|')[0]!.split(',').filter(Boolean);
      el.dataset.k = key;
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${roles.length ? `${who}: ${several(roles, NOUN)}.` : ''}${more > 0 ? ` ${more} Punkte mehr.` : ''}`.trim());
      // The one that has just been taken pops in, the others stay as they are.
      const fresh = [...roles]; for (const r of was) { const k = fresh.indexOf(r as Role); if (k >= 0) fresh.splice(k, 1); }
      el.replaceChildren(...roles.map((r, i) => { const neu = fresh.length === 1 && fresh[0] === r && roles.lastIndexOf(r) === i; return h('i', { class: `${i && roles[i - 1] === r ? 'same' : ''}${neu ? ' neu' : ''}` }, piece(r, colour)); }), ...(more > 0 ? [h('b', {}, `+${more}`)] : []));
    }
  }

  private paint({ head, mark = null, mine = false, hand }: Head & { hand?: Hand }, text: string): void {
    // New nodes only for new words, so nothing moves when the same thing is said again.
    const put = (el: HTMLElement, tag: 'h2' | 'p', t: string): HTMLElement => { if (el.dataset.t === t) return el; const x = h(tag, { 'data-t': t }, ...drawn(t)); el.replaceWith(x); return x; };
    this.head = put(this.head, 'h2', head); this.text = put(this.text, 'p', text); this.text.hidden = !text; this.below.replaceChildren();
    if (!this.signal) {
      const key = mark ?? '';
      if (this.mark.dataset.is !== key) { this.mark.dataset.is = key; this.mark.replaceChildren(...(mark ? [mark === 'white' || mark === 'black' ? piece('king', mark) : mark in SIGN ? svg(SIGN[mark as Sign], `badge ${mark}`) : svg(MOTIF[mark as Motif], 'motif')] : [])); }
    }
    // Shown as the pieces themselves, and never as won before they lie beside the board.
    this.trade.hidden = !hand;
    if (hand) {
      const me = this.board.side, foe = me === 'white' ? 'black' : 'white', { won, lost, soon } = hand, word = `${mine ? 'gewinnt' : 'kostet'}${soon ? ' am Ende' : ''}`, [a, b] = mine ? [foe, me] as const : [me, foe] as const, pics = (r: Role[], c: Color): HTMLElement[] => r.map((x) => piece(x, c));
      this.trade.className = `trade ${mine ? 'gruen' : 'rot'}`;
      this.trade.setAttribute('role', 'img'); this.trade.setAttribute('aria-label', `${word} ${several(won, DEN)}${lost.length ? ` gegen ${several(lost, DEN)}` : ''}`);
      this.trade.replaceChildren(word, ...pics(won, a), ...(lost.length ? ['für', ...pics(lost, b)] : []));
    }
  }
  say(head: string, text = '', a: Aspect = 'ruhe', mark: Mark = null): void {
    this.strip.hidden = true; this.strip.replaceChildren();
    this.said = [{ head, mark }, text]; this.paint({ head, mark }, text); this.signal?.set(a); this.el.dataset.aspect = a;
  }
  /** An empty board of everything that was drawn on it. */
  clear(): void { this.board.trace(null); this.board.glow([]); this.strip.hidden = true; }
  add(...x: (Node | null)[]): void { this.below.append(...x.filter((y): y is Node => y !== null)); }

  /**
   * Moves to look at one by one, each with its own sentence. `at` is the one that stands on the board already or comes
   * next. Whoever wants to see where something leads taps on, nothing runs by itself.
   */
  walk(steps: readonly Shown[], at: number, a: Aspect = 'ruhe'): void {
    let now = at;
    const arrow = (d: 1 | -1): HTMLButtonElement => step(d, () => show(now + d));
    const prev = arrow(-1), next = arrow(1), row = h('div', { class: 'chips' }), chips = steps.map((s, i) => chip(s, () => show(i)));
    row.append(...chips);
    const show = (i: number, first = false): void => {
      const s = steps[i];
      if (!s) return;
      now = i;
      const b = this.board;
      if (!first || b.position !== s.to) { if (b.position === s.from) { b.set(s.to, s.uci); sound(s.from.board.occupied.has(moveOf(s.from, s.uci).to) ? 'schlag' : 'zug'); } else if (b.position !== s.to) { b.back(s.to); sound('zug'); } }
      b.trace(s.uci, s.light ?? (s.sign === 'gut' || s.sign === 'stark' ? 'gruen' : s.sign === 'fehler' ? 'rot' : 'hell'));
      if (s.sign) b.sign(s.uci, s.sign);
      b.mark(s.marks, s.light === 'rot' ? 'rot' : 'gruen');
      if (s.stand !== undefined) this.stand(s.stand);
      this.count(s.to);
      this.paint(s, s.text);
      prev.disabled = i === 0; next.disabled = i === steps.length - 1;
      chips.forEach((c, k) => { if (k === i) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
      const c = chips[i]!; row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2, behavior: first || still.matches ? 'auto' : 'smooth' });
    };
    this.signal?.set(a); this.el.dataset.aspect = a;
    this.strip.replaceChildren(prev, row, next); this.strip.hidden = steps.length < 2;
    show(at, true);
  }

  /** Shows buttons and waits until one is pressed. */
  press<T extends string>(...keys: Key<T>[]): Promise<T> { return new Promise((ok) => this.put(keys, (k) => { this.keys.replaceChildren(); ok(k); })); }
  /** Waits for a move, or for one of these buttons. */
  move<T extends string>(...keys: Key<T>[]): Promise<{ uci: string } | { key: T }> {
    return new Promise((ok) => {
      const done = (x: { uci: string } | { key: T }): void => { this.board.onMove = null; this.keys.replaceChildren(); ok(x); };
      this.put(keys, (key) => done({ key }));
      const hear = (uci: string): void => done({ uci });
      this.board.onMove = hear;
      if (this.past?.moves.length) this.flick(hear);
    });
  }
  /** Two arrows beside the button: earlier moves of the game and back again. The board can be played on only at the end. */
  private flick(hear: (uci: string) => void): void {
    const { hist, moves, foe } = this.past!, last = moves.length, b = this.board, out = [...this.keys.children], aspect = this.el.dataset.aspect as Aspect;
    let n = last;
    const back = plain('Weiterspielen', () => show(last)), home = (): void => show(last), show = (to: number): void => {
      if (to < 0 || to > last || to === n) return;
      const was = n, s = moves[to - 1];
      n = to;
      b.el.removeEventListener('pointerdown', home);
      if (to === was + 1) b.set(hist[to]!, s!); else b.back(hist[to]!);
      b.trace(s ?? null); this.count(hist[to]!); sound('zug');
      this.gauge?.classList.toggle('past', to < last);
      // „Nimm dir Zeit“ belongs to the position on the move, not to the ones before.
      const a = to < last ? 'ruhe' : aspect; this.signal?.set(a); this.el.dataset.aspect = a;
      prev.disabled = to === 0; next.disabled = to === last;
      this.keys.replaceChildren(prev, next, ...(to < last ? [back] : out));
      if (to === last) { b.onMove = hear; this.paint(...this.said); return; }
      // A tap on the board means: on with the game. The move itself needs another one.
      b.onMove = null; b.el.addEventListener('pointerdown', home);
      this.paint({ head: to ? `Zug ${Math.ceil(to / 2)}` : 'Der Anfang' }, to ? `${hist[to - 1]!.turn === b.side ? 'Du' : foe}: ${tell(hist[to - 1]!, s!)}.` : '');
    };
    const prev = step(-1, () => show(n - 1)), next = step(1, () => show(n + 1));
    next.disabled = true;
    this.keys.replaceChildren(prev, next, ...out);
  }
  /** Buttons that stay while something else happens. */
  put<T extends string>(keys: Key<T>[], hear: (k: T) => void): void {
    this.keys.replaceChildren(...keys.map((k) => { const el = k.kind === 'go' ? go(k.label, () => hear(k.is)) : k.kind === 'alt' ? alt(k.label, () => hear(k.is)) : plain(k.label, () => hear(k.is)); el.dataset.is = k.is; return el; }));
  }
}
const step = (d: 1 | -1, onclick: () => void): HTMLButtonElement => h('button', { class: 'icon', 'aria-label': d > 0 ? 'Nächster Zug' : 'Voriger Zug', onclick }, svg(d > 0 ? ICON.more : ICON.back));
const piece = (r: Role, c: Color): HTMLElement => svg(pieceSvg(r, c === 'white'), 'pc');
/** A move as it looks: the piece and where it goes. Read aloud it is the whole move. */
function chip(s: Shown, onclick: () => void): HTMLButtonElement {
  const m = moveOf(s.from, s.uci), role = s.from.board.getRole(m.from)!;
  return h('button', { class: `chip${s.apart ? ' apart' : ''}`, 'aria-label': `${tell(s.from, s.uci)}${s.sign ? `, ${SAYS[s.sign]}` : ''}`, onclick }, piece(role, s.from.turn), h('span', {}, s.uci.length === 5 ? makeSquare(m.to) : s.uci.slice(2, 4)), s.sign ? svg(SIGN[s.sign], `badge ${s.sign}`) : null);
}
