import { STATIONS, type Station } from '../core/foes.ts';
import { reached } from '../core/plan.ts';
import type { Save } from '../core/save.ts';
import { h, still, svg } from './dom.ts';

const i = (d: string): string => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
export const ICON = {
  back: i('M15 5l-7 7 7 7'), close: i('M6 6l12 12M18 6L6 18'), gear: i('M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1'),
  ok: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM9 13.500l2 2 4-4.200'), sync: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM12 16v-5M9.800 13l2.200-2.200 2.200 2.200'), off: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM4 4l16 16'),
  more: i('M9 5l7 7-7 7'), check: i('M5 13l4.500 4.500L19 7'),
};

/** The one main action of a page. */
export const go = (label: string, onclick: () => void, sub = ''): HTMLButtonElement => h('button', { class: 'go', onclick }, h('b', {}, label), sub ? h('span', {}, sub) : null);
/** An equal choice beside it. */
export const alt = (label: string, onclick: () => void): HTMLButtonElement => h('button', { class: 'alt', onclick }, label);
/** A way out. */
export const plain = (label: string, onclick: () => void): HTMLButtonElement => h('button', { class: 'plain', onclick }, label);
export const bar = (title: string, back: () => void, ...more: (HTMLElement | null)[]): HTMLElement => h('header', { class: 'bar' }, h('button', { class: 'icon', 'aria-label': 'Zurück', onclick: back }, svg(ICON.back)), h('h1', {}, title), ...more);

/** Letters on flaps, as on an old departure board. They only turn when something has changed. */
const WHEEL = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789';
export function flaps(text: string, from = text, cls = ''): HTMLElement {
  const n = Math.max(text.length, from.length), a = from.toUpperCase().padStart(n), b = text.toUpperCase().padStart(n), el = h('span', { class: `flaps ${cls}`, role: 'img', 'aria-label': text });
  [...b].forEach((c, k) => {
    const cell = h('i', { 'aria-hidden': 'true' }, still.matches ? c : a[k]!);
    el.append(cell);
    let at = WHEEL.indexOf(a[k]!), left = 0;
    const goal = WHEEL.indexOf(c);
    if (still.matches || at === goal || at < 0 || goal < 0) { cell.textContent = c; return; }
    // Digits turn within digits, so a small change is a small movement.
    const digits = /\d/.test(a[k]!) && /\d/.test(c), low = digits ? 30 : 0, size = digits ? 10 : WHEEL.length, up = !digits || Number(b) >= Number(a), step = up ? 1 : -1;
    left = (((goal - at) * step) % size + size) % size;
    const skip = Math.max(1, Math.ceil(left / 12));
    const tick = (): void => {
      const s = Math.min(skip, left); left -= s;
      at = low + (((at - low + step * s) % size) + size) % size;
      cell.textContent = WHEEL[at]!;
      cell.classList.remove('turn'); void cell.offsetWidth; cell.classList.add('turn');
      if (left > 0) setTimeout(tick, 70);
    };
    setTimeout(tick, 500 + k * 60);
  });
  return el;
}

/** The arm of an old signal. Flat: stop. Raised: go. `zeit` leaves the arm alone: before a move it must not say which way it goes. */
export type Aspect = 'halt' | 'frei' | 'ruhe' | 'zeit';
export class Signal {
  readonly el = svg('<svg viewBox="0 -9 64 97"><path class="mast" d="M20 88V8"/><path class="mast foot" d="M10 86h20"/><g class="arm"><path class="plate" d="M14 14h30v12H14z"/><circle class="plate" cx="50" cy="20" r="10"/><path class="edge" d="M20 20h22"/><circle class="edge" cx="50" cy="20" r="3"/></g><circle class="lamp" cx="20" cy="52" r="9"/></svg>', 'signal');
  constructor() { this.set('ruhe'); }
  set(a: Aspect): void { this.el.dataset.aspect = a; }
}

/** Progress of a round: one wagon for each task. */
export type Wagon = 'offen' | 'jetzt' | 'gut' | 'fehler';
/** `fresh` is the one that has just been coupled on. */
export function wagons(list: readonly Wagon[], label?: string, fresh = -1): HTMLElement {
  const good = list.filter((x) => x === 'gut').length, now = list.indexOf('jetzt');
  return h('div', { class: 'wagons', role: 'img', 'aria-label': label ?? (now >= 0 ? `Aufgabe ${now + 1} von ${list.length}` : `${good} von ${list.length} richtig`) }, list.map((x, i) => h('i', { class: i === fresh ? `${x} neu` : x })));
}

/** The own moves of an opening line as stops: filled are known, rings are still to come. New ones light up one after the other. */
export type Stop = 'da' | 'neu' | 'offen';
export const track = (list: readonly Stop[]): HTMLElement => h('i', { class: 'track', 'aria-hidden': 'true' }, list.map((x, i) => h('i', { class: x, style: x === 'neu' ? `--d:${list.slice(0, i).filter((y) => y === 'neu').length * 220 + 350}ms` : '' })));

/** Portraits as on a sign: a head and the one thing one knows this person by. */
const HEAD = '<circle class="skin" cx="50" cy="44" r="19"/>', BODY = (c: string): string => `<path class="${c}" d="M14 100c0-22 14-33 36-33s36 11 36 33z"/>`;
const LOOK: Record<string, string> = {
  jonas: `${BODY('ink')}${HEAD}<path class="ink" d="M31 40c0-14 8-20 19-20 8 0 14 3 17 9l13 2v6H56z"/>`,
  ida: `${BODY('red')}<path class="ink" d="M29 62c-6-28 2-42 21-42s27 14 21 42l-9-2V42c-12 0-18-3-22-9-1 6-2 9-2 13v14z"/><circle class="skin" cx="50" cy="45" r="15"/><path class="ink" d="M34 40c4-1 9-5 11-10 4 6 11 9 21 10-2-13-8-17-16-17s-14 5-16 17z"/>`,
  bruno: `${BODY('ink')}${HEAD}<path class="ink" d="M31 34h38v-7c-3-6-10-9-19-9s-16 3-19 9zM30 34h40v5H30zM39 51c4-4 7-3 11-1 4-2 7-3 11 1-3 5-8 5-11 2-3 3-8 3-11-2z"/>`,
  karin: `${BODY('green')}<circle class="ink" cx="50" cy="17" r="9"/>${HEAD}<path class="ink" d="M30 44c0-15 8-21 20-21s20 6 20 21c-5-3-8-8-9-12-8 4-20 4-22 0-1 5-4 9-9 12z"/>`,
  emil: `${BODY('yellow')}${HEAD}<path class="yellow" d="M29 38c0-13 9-20 21-20s21 7 21 20zM25 36h50v5H25z"/>`,
  selma: `${BODY('red')}<path class="ink" d="M64 30c12 2 16 12 13 27-6-3-9-8-9-14z"/>${HEAD}<path class="ink" d="M30 43c-1-15 7-22 20-22s21 7 20 22c-4-9-10-12-20-12s-16 3-20 12z"/>`,
  otto: `${BODY('ink')}${HEAD}<path class="line" d="M35 45a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM53 45a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM47 45h6"/><path class="ink" d="M31 38c2-10 9-14 19-14-6 5-12 8-19 14z"/>`,
  greta: `${BODY('green')}<path class="ink" d="M27 60V42c0-15 9-23 23-23s23 8 23 23v18H63V40c-12 1-20-2-24-7l-2 27z"/><circle class="skin" cx="50" cy="46" r="15"/><path class="ink" d="M34 44c4-2 6-6 7-10 6 5 14 7 25 7-2-12-8-17-16-17s-15 6-16 20z"/>`,
  anton: `${BODY('ink')}${HEAD}<path class="red" d="M30 36h40l2-13c-6-4-14-6-22-6s-16 2-22 6z"/><path class="ink" d="M29 36h42v5H29z"/>`,
  vera: `${BODY('yellow')}${HEAD}<path class="ink" d="M29 52c-3-20 5-32 21-32s24 12 21 32c-4-5-5-10-5-16-8 0-14-2-18-6-4 5-9 7-14 8 0 6-1 10-5 14z"/><path class="line" d="M36 47h11v6H36zM53 47h11v6H53zM47 49h6"/>`,
  konrad: `${BODY('ink')}${HEAD}<path class="ink" d="M36 50c2 12 6 20 14 20s12-8 14-20c-4 5-8 6-14 6s-10-1-14-6zM32 34h36l-3-19H35zM26 33h48v5H26z"/>`,
  adele: `${BODY('red')}${HEAD}<path class="ink" d="M24 36c8-4 16-6 26-6s18 2 26 6c-2 4-14 6-26 6s-24-2-26-6zM36 32c0-11 6-16 14-16s14 5 14 16z"/><path class="yellow" d="M36 31h28v-4H36z"/>`,
  viktor: `${BODY('ink')}${HEAD}<path class="ink" d="M31 42c-1-14 7-21 19-21s20 7 19 21c-3-8-6-11-9-12-6 3-15 3-20 0-4 2-6 5-9 12z"/><path class="skin" d="M43 67l7 12 7-12z"/><path class="red" d="M47 76h6l3 24H44z"/>`,
};
export const face = (id: string): HTMLElement => svg(`<svg viewBox="0 0 100 100">${LOOK[id] ?? BODY('ink') + HEAD}</svg>`, 'face');

/** Part of the line around the player: what lies behind, who is next. */
export function lineStrip(s: Save, open: () => void): HTMLElement {
  const n = reached(s), at = Math.max(0, Math.min(STATIONS.length - 4, n - 2));
  return h('button', { class: 'strip', onclick: open, 'aria-label': `Strecke: ${n} von ${STATIONS.length} Stationen` }, STATIONS.slice(at, at + 4).map((x, k) => stop(x, at + k < n ? 'hinter' : at + k === n ? 'naechste' : 'vor')));
}
export type Place = 'hinter' | 'naechste' | 'vor';
export const stop = (x: Station, p: Place): HTMLElement => h('span', { class: `halt ${p}` }, h('i', {}), h('b', {}, x.name), h('small', {}, String(x.strength)));
export const wait = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, still.matches ? Math.min(ms, 120) : ms));
