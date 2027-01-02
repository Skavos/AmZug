import type { Station } from '../core/foes.ts';
import { h, still, svg } from './dom.ts';

const i = (d: string): string => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
export const ICON = {
  back: i('M14.5 5l-7 7 7 7'), close: i('M6 6l12 12M18 6L6 18'), gear: i('M9.45 4.73L10.17 1.97L13.83 1.97L14.55 4.73L15.33 5.06L17.80 3.61L20.39 6.20L18.94 8.67L19.27 9.45L22.03 10.17L22.03 13.83L19.27 14.55L18.94 15.33L20.39 17.80L17.80 20.39L15.33 18.94L14.55 19.27L13.83 22.03L10.17 22.03L9.45 19.27L8.67 18.94L6.20 20.39L3.61 17.80L5.06 15.33L4.73 14.55L1.97 13.83L1.97 10.17L4.73 9.45L5.06 8.67L3.61 6.20L6.20 3.61L8.67 5.06zM12 8.7a3.300 3.300 0 1 0 0 6.600a3.300 3.300 0 1 0 0-6.600z'),
  ok: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM9 13.500l2 2 4-4.200'), sync: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM12 16v-5M9.800 13l2.200-2.200 2.200 2.200'), off: i('M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500zM4 4l16 16'),
  more: i('M9 5l7 7-7 7'), check: i('M5 13l4.500 4.500L19 7'),
};

/** Drawings for the bar at the bottom and for the rows of a list. */
export const TAB = {
  heute: i('M6 4.500h12a2.500 2.500 0 0 1 2.500 2.500v11a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 18V7A2.500 2.500 0 0 1 6 4.500zM8 2.500v4M16 2.500v4M3.500 10h17M8.700 15.200l2.300 2.300 4.300-4.500'),
  ueben: i('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 11.900v.2'),
  partie: i('M7 20.500h10M8.500 17h7M9 17c.900-1.800 1.300-3.800 1.400-6h3.200c.100 2.200.500 4.200 1.400 6M8.800 11h6.400M12 3.500a3.750 3.750 0 1 0 0 7.500 3.750 3.750 0 0 0 0-7.500z'),
  stand: i('M5 20v-6M12 20V9.500M19 20V4'),
};

/** The one main action of a page. What it is about stands above it, so the key itself stays short. */
export function go(label: string, onclick: () => void, sub = ''): HTMLElement {
  const key = h('button', { class: 'go', onclick }, label);
  return sub ? h('div', { class: 'main' }, h('p', {}, sub), key) : key;
}
/** An equal choice beside it. */
export const alt = (label: string, onclick: () => void): HTMLButtonElement => h('button', { class: 'alt', onclick }, label);
/** A way out. */
export const plain = (label: string, onclick: () => void): HTMLButtonElement => h('button', { class: 'plain', onclick }, label);

/** The title is big until it has scrolled away, then it stands small at the top. */
function titled(el: HTMLElement, line: HTMLElement): HTMLElement {
  new IntersectionObserver(([x]) => line.classList.toggle('low', !x!.isIntersecting && x!.boundingClientRect.top < 60), { rootMargin: '-50px 0px 0px' }).observe(el);
  return el;
}
/** The top of a page one went into: the way back, then the title. */
export function bar(title: string, back: () => void, ...more: (HTMLElement | null)[]): HTMLElement {
  const line = h('div', { class: 'over' }, h('button', { class: 'icon', 'aria-label': 'Zurück', onclick: back }, svg(ICON.back)), h('span', { class: 'small', 'aria-hidden': 'true' }, title), ...more);
  return h('header', { class: 'bar' }, line, titled(h('h1', {}, title), line));
}
/** The top of one of the four main pages. */
export function head(title: string, ...more: (HTMLElement | null)[]): HTMLElement {
  const line = h('div', { class: 'over slim', 'aria-hidden': 'true' }, h('span', { class: 'small' }, title));
  return h('header', { class: 'head' }, line, h('div', {}, titled(h('h1', {}, title), line), ...more));
}

/** A number or a few words in big. Only what has changed rolls in. */
export function flaps(text: string, from = text, cls = ''): HTMLElement {
  const was = from.padStart(text.length);
  return h('span', { class: `figure ${cls}`, role: 'img', 'aria-label': text }, [...text].map((c, k) => h('i', { 'aria-hidden': 'true', class: c === was[k] ? '' : 'neu', style: `--d:${120 + k * 40}ms` }, c)));
}

/** How things stand in a game: go on, stop, or take a moment. `zeit` must not say which way it goes, so it has the colour of neither. */
export type Aspect = 'halt' | 'frei' | 'ruhe' | 'zeit';
const ASPECT: Record<Aspect, string> = { ruhe: '', frei: i('M7 12.500l3.400 3.400L17 9'), halt: i('M12 6.500v6.700M12 17.100v.1'), zeit: i('M12 7v5.300l3.400 2') };
export class Signal {
  readonly el = h('span', { class: 'signal', 'aria-hidden': 'true' });
  constructor() { this.set('ruhe'); }
  set(a: Aspect): void { if (this.el.dataset.aspect === a) return; this.el.dataset.aspect = a; this.el.replaceChildren(...(a === 'ruhe' ? [] : [svg(ASPECT[a])])); }
}

/** Progress of a round: one dot for each task. */
export type Wagon = 'offen' | 'jetzt' | 'gut' | 'fehler';
/** `fresh` is the one that has just been decided. */
export function wagons(list: readonly Wagon[], label?: string, fresh = -1): HTMLElement {
  const good = list.filter((x) => x === 'gut').length, now = list.indexOf('jetzt');
  return h('div', { class: 'wagons', role: 'img', 'aria-label': label ?? (now >= 0 ? `Aufgabe ${now + 1} von ${list.length}` : `${good} von ${list.length} richtig`) }, list.map((x, i) => h('i', { class: i === fresh ? `${x} neu` : x })));
}

/** The own moves of an opening line, one piece of the bar for each. New ones fill one after the other. */
export type Stop = 'da' | 'neu' | 'offen';
export const track = (list: readonly Stop[]): HTMLElement => h('i', { class: 'track', 'aria-hidden': 'true' }, list.map((x, i) => h('i', { class: x, style: x === 'neu' ? `--d:${list.slice(0, i).filter((y) => y === 'neu').length * 160 + 350}ms` : '' })));
/** How much of something is done. */
export const ring = (a: number, b: number): HTMLElement => { const q = b ? a / b : 0; return svg(`<svg viewBox="0 0 30 30"><circle class="all" cx="15" cy="15" r="11.500"/>${q ? `<circle class="part" cx="15" cy="15" r="11.500" pathLength="100" stroke-dasharray="${Math.round(q * 100)} 100"/>` : ''}</svg>`, 'ring'); };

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

export type Place = 'hinter' | 'naechste' | 'vor';
export const stop = (x: Station, p: Place): HTMLElement => h('span', { class: `halt ${p}` }, h('i', {}), h('b', {}, x.name), h('small', {}, String(x.strength)));
export const wait = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, still.matches ? Math.min(ms, 120) : ms));
/** Where a long word may break in a narrow field. */
export const breaks = (t: string): string => t.replace('Doppelschach', 'Doppel\u00ADschach').replace('Umwandlung', 'Um\u00ADwand\u00ADlung').replace('Verteidiger', 'Vertei\u00ADdiger').replace('Grundreihe', 'Grund\u00ADreihe').replace('Ersticktes', 'Er\u00ADsticktes').replace('Ungedeckt', 'Unge\u00ADdeckt').replace('Fesselung', 'Fesse\u00ADlung').replace('Gefangen', 'Gefan\u00ADgen').replace('Eröffnung', 'Eröff\u00ADnung');
