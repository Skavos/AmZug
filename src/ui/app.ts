import { Bank } from '../core/bank.ts';
import { readPlaces, type Place } from '../core/basics.ts';
import { gameNext, TARGET, tidy, type Step } from '../core/plan.ts';
import { rng, type Rng } from '../core/rng.ts';
import { readScenes, type Scene } from '../core/scenes.ts';
import { fresh, KEY, read, trim, type Ease, type Kind, type Save } from '../core/save.ts';
import { wanted } from '../core/stock.ts';
import type { Motif } from '../core/why.ts';
import { awake, watchScreen } from './awake.ts';
import { ICON, TAB } from './bits.ts';
import { h, still, svg } from './dom.ts';
import { again, begin, choose, play } from './game.ts';
import { basic, classic, drill, endgame, mixed, opening } from './learn.ts';
import * as pages from './pages.ts';
import { rest, round, welcome } from './round.ts';
import { setSound, sleep, wake } from './sound.ts';

export type Name = 'start' | 'ueben' | 'brett' | 'partie' | 'ergebnis' | 'strecke' | 'eroeffnungen' | 'grundlagen' | 'motive' | 'endspiele' | 'meister' | 'stand' | 'einstellungen' | 'studien' | 'quellen';

/** How deep a page lies. Going deeper it comes in from the right, going back it leaves to the right. The four of the bar lie side by side. */
const LEVEL: Record<Name, number> = { start: 0, ueben: 0, partie: 0, stand: 0, strecke: 1, eroeffnungen: 1, grundlagen: 1, motive: 1, meister: 1, einstellungen: 1, endspiele: 2, studien: 2, quellen: 2, brett: 8, ergebnis: 9 };
/** Where further tasks are kept. The other apps on this address have their own. */
const SUPPLY = 'amzug-nachschub';

/** Holds what is stored and whatever is on screen. */
export class App {
  save: Save;
  readonly rng: Rng = rng(Math.floor(Math.random() * 2 ** 31));
  private readonly host: HTMLElement;
  private now: Name = 'start';
  private level = 0;
  /** How far each page had been scrolled when it was left. */
  private readonly spots = new Map<string, number>();
  private readonly tabs: HTMLElement;
  private up: (() => void) | null = null;
  private tasks: Promise<Bank> | null = null;
  private starts: Promise<Scene[]> | null = null;
  private lessons: Promise<Place[]> | null = null;
  /** Files of the supply that are here, and the fetching that is going on. */
  private readonly have = new Set<string>();
  private fetching: Promise<void> | null = null;
  /** Counts pages, so something still running on an old one notices that it is gone. */
  private turn = 0;
  /** Set when a new version waits. Taken on the start page only. */
  update: (() => void) | null = null;
  full = false;

  constructor(host: HTMLElement) {
    this.host = host;
    const tab = (name: Name, label: string, pic: string, to: () => void): HTMLElement => h('button', { 'data-tab': name, onclick: () => { if (this.now === name) scrollTo({ top: 0, behavior: 'smooth' }); else to(); } }, svg(pic), label);
    this.tabs = h('nav', { class: 'tabs', hidden: true, 'aria-label': 'Seiten' }, tab('start', 'Heute', TAB.heute, () => this.home()), tab('ueben', 'Üben', TAB.ueben, () => this.practice()), tab('partie', 'Partie', TAB.partie, () => this.games()), tab('stand', 'Fortschritt', TAB.stand, () => this.standing()));
    host.after(this.tabs);
    let text: string | null = null;
    try { text = localStorage.getItem(KEY); } catch { this.full = true; }
    this.save = read(text) ?? fresh();
    setSound(this.save.sound, this.save.buzz);
    // The pages remember for themselves where they were. The browser only knows one place for all of them.
    history.scrollRestoration = 'manual';
    addEventListener('popstate', () => this.back());
    document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else wake(); });
    for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, wake, { capture: true });
    watchScreen();
  }
  store(next: Save): void {
    this.save = trim(next, Date.now());
    try { localStorage.setItem(KEY, JSON.stringify(this.save)); this.full = false; } catch { this.full = true; }
    setSound(next.sound, next.buzz);
  }
  bank(): Promise<Bank> {
    this.tasks ??= fetch(`${import.meta.env.BASE_URL}aufgaben.tsv`).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const bank = Bank.read(await r.text());
      // What was fetched earlier is on the phone. Should the browser have cleared it, it is fetched again.
      try { const c = await caches.open(SUPPLY); for (const k of await c.keys()) { const f = /([^/]+)\.tsv$/.exec(k.url)?.[1], t = f && await c.match(k); if (t) { bank.add(await t.text()); this.have.add(f); } } } catch { /* Then with the tasks that come with the app. */ }
      const s = tidy(this.save, bank, Date.now()); if (s !== this.save) this.store(s);
      return bank;
    });
    this.tasks.catch(() => { this.tasks = null; });
    return this.tasks;
  }

  /**
   * Fetches further tasks before they run out: those that fit the player's level and weak points, a few small files at a
   * time, from the app's own address. Without a connection everything goes on with what is there.
   */
  supply(only?: readonly Motif[], ease: Ease = this.save.ease): Promise<void> {
    // For chosen motifs the general supply is not enough, so they wait for their turn.
    if (only && this.fetching) return this.fetching.then(() => this.supply(only, ease));
    return this.fetching ??= (async () => {
      const bank = await this.bank();
      for (const f of wanted(this.save.skill, TARGET[ease], this.save.seen, bank, this.have, only).slice(0, 3)) {
        const url = `${import.meta.env.BASE_URL}nachschub/${f}.tsv`, r = await fetch(url);
        if (!r.ok) return;
        const copy = r.clone(); bank.add(await r.text()); this.have.add(f);
        await caches.open(SUPPLY).then((c) => c.put(url, copy), () => undefined);
      }
    })().catch(() => undefined).finally(() => { this.fetching = null; });
  }
  places(): Promise<Place[]> {
    this.lessons ??= fetch(`${import.meta.env.BASE_URL}grundlagen.tsv`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return readPlaces(await r.text()); });
    this.lessons.catch(() => { this.lessons = null; });
    return this.lessons;
  }
  scenes(): Promise<Scene[]> {
    this.starts ??= fetch(`${import.meta.env.BASE_URL}stellungen.tsv`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return readScenes(await r.text()); });
    this.starts.catch(() => { this.starts = null; });
    return this.starts;
  }

  /** The address stays, only the back gesture gets something to go back from. `extra`: a page inside one of the same name. */
  show(name: Name, el: HTMLElement, up: (() => void) | null = null, extra = 0): void {
    const deeper = this.now === 'start' && name !== 'start', home = this.now !== 'start' && name === 'start', same = this.now === name, level = LEVEL[name] + extra, was = this.level, root = level === 0 && !el.classList.contains('welcome');
    const spot = (n: Name, l: number): string => `${n}${l}`, y = scrollY;
    if (was < 8) this.spots.set(spot(this.now, was), y);
    this.now = name; this.up = up; this.turn++; this.level = level;
    document.body.dataset.page = name;
    awake(name === 'brett');
    const small = name === 'brett' ? this.host.querySelector('.mini')?.getBoundingClientRect() : undefined;
    change(this.host, el, name === 'brett' ? 'brett' : same && level === was ? 'gleich' : level === was ? 'neben' : level > was ? 'vor' : was >= 8 ? 'zu' : 'zurueck');
    this.tabs.hidden = !root;
    for (const t of this.tabs.children) if ((t as HTMLElement).dataset.tab === name) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    if (small) grow(el.querySelector('.frame'), small);
    // A choice on the same page leaves it where it is. Going back, or to another of the four, one finds it as it was left.
    scrollTo(0, level >= 8 || level > was ? 0 : same && level === was ? y : this.spots.get(spot(name, level)) ?? 0);
    if (deeper) history.pushState({ deep: true }, '');
    // The browser reports this step back a moment later. By then another page may be open, and that one stays.
    else if (home && (history.state as { deep?: boolean } | null)?.deep) { this.own++; history.back(); }
  }
  /** A delayed download must not take over a page the player has since left. */
  current(): () => boolean {
    const mine = this.turn;
    return () => this.turn === mine;
  }
  /** Shows a page with a board. Returns whether it is still there. */
  board(el: HTMLElement, title: string, top: HTMLElement, up: () => void = () => this.home()): () => boolean {
    top.replaceChildren(h('button', { class: 'icon', 'aria-label': 'Schließen', onclick: up }, svg(ICON.close)), h('h1', {}, title), h('div', { class: 'info' }));
    this.show('brett', el, up);
    return this.current();
  }
  /** Steps back that the app made itself. */
  private own = 0;
  private back(): void {
    if (this.own) { this.own--; if (this.now !== 'start' && !(history.state as { deep?: boolean } | null)?.deep) history.pushState({ deep: true }, ''); return; }
    if (this.now === 'start') return;
    if (this.up) { const up = this.up; history.pushState({ deep: true }, ''); up(); return; }
    this.home();
  }

  home(): void {
    if (this.update) { this.update(); this.update = null; }
    if (this.save.placed === null) { welcome(this); return; }
    this.show('start', pages.home(this));
    void this.supply();
  }
  do(x: Step): void {
    const go = (p: Promise<void>): void => { void this.run(p); };
    switch (x.do) {
      case 'place': welcome(this); break;
      case 'resume': go(play(this)); break;
      case 'look': go(again(this)); break;
      case 'rest': go(rest(this)); break;
      case 'round': go(round(this, undefined, x.ease)); break;
      case 'focus': go(round(this, x.motifs, x.ease)); break;
      case 'game': begin(this, x.foe, x.kind); break;
      case 'opening': go(opening(this, x.id, x.line)); break;
      case 'drill': go(drill(this, x.id)); break;
      case 'basic': go(basic(this, x.id, x.more)); break;
      case 'ending': go(endgame(this, x.id)); break;
      case 'classic': go(classic(this, x.id)); break;
    }
  }
  private run(p: Promise<void>): Promise<void> { return p.catch((e: unknown) => { console.error(e); this.stuck(); }); }
  stuck(): void { this.show('ergebnis', pages.trouble(this)); }
  practice(): void { this.show('ueben', pages.practice(this)); }
  /** A running game, or who is next. */
  games(): void { const x = gameNext(this.save, Date.now()); choose(this, x.foe, x.kind); }
  against(foe: string, kind?: Kind): void { choose(this, foe, kind); }
  line(): void { this.show('strecke', pages.line(this), () => this.games()); }
  openings(): void { this.show('eroeffnungen', pages.openings(this), () => this.practice()); }
  opening(id: string): void { this.show('eroeffnungen', pages.opening(this, id), () => this.openings(), 1); }
  basics(): void { this.show('grundlagen', pages.basics(this), () => this.practice()); }
  chapter(id: string): void { this.show('grundlagen', pages.chapter(this, id), () => this.basics(), 1); }
  mixed(id: string): void { this.run(mixed(this, id)); }
  endings(): void { this.show('endspiele', pages.endings(this), () => this.basics()); }
  classics(): void { this.show('meister', pages.classics(this), () => this.practice()); }
  motifs(): void { this.show('motive', pages.motifs(this), () => this.practice()); }
  standing(): void { this.show('stand', pages.standing(this)); }
  /** The long texts behind it are fetched already, so they are there at the first tap. */
  settings(): void { this.show('einstellungen', pages.settings(this)); import('./papers.ts').catch(() => undefined); }
  studies(): Promise<void> { return this.paper('studien', 'studies'); }
  sources(): Promise<void> { return this.paper('quellen', 'sources'); }
  private paper(name: Name, page: 'studies' | 'sources'): Promise<void> {
    const open = this.current();
    return this.run(import('./papers.ts').then((p) => { if (open()) this.show(name, p[page](this), () => this.settings()); }));
  }
}
/**
 * The old page leaves while the new one comes, as sheets on a table. The new one can be used at once, the old one is
 * only a picture by then. Two pages of the same depth just change places.
 */
type Way = 'vor' | 'zurueck' | 'zu' | 'brett' | 'neben' | 'gleich';
const EASY = 'cubic-bezier(.32, .72, 0, 1)';
function change(host: HTMLElement, el: HTMLElement, way: Way): void {
  const old = host.firstElementChild, y = scrollY;
  document.querySelector('.ghost')?.remove();
  host.replaceChildren(el);
  if (!old || still.matches || way === 'gleich') return;
  if (way === 'neben') { el.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' }); return; }
  const ghost = h('div', { class: `ghost ${way}`, inert: true, 'aria-hidden': 'true' }, old), time = { duration: way === 'brett' ? 260 : 400, easing: EASY };
  host.after(ghost); ghost.scrollTop = y;
  const gone = (way === 'vor' ? ghost.animate([{ transform: 'none', filter: 'none' }, { transform: 'translateX(-28%)', filter: 'brightness(.92)' }], time)
    : way === 'zurueck' ? ghost.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], time)
    : way === 'zu' ? ghost.animate([{ transform: 'none', borderRadius: '0' }, { transform: 'translateY(100%)', borderRadius: '34px' }], time)
    : ghost.animate([{ opacity: 1 }, { opacity: 0 }], time));
  if (way === 'vor') el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], time);
  else if (way === 'zurueck') el.animate([{ transform: 'translateX(-28%)' }, { transform: 'none' }], time);
  else if (way === 'zu') el.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], time);
  gone.onfinish = gone.oncancel = (): void => ghost.remove();
}
/** The small board on the start page becomes the big one, so it is plain that this is the same position. */
function grow(el: HTMLElement | null, from: DOMRect): void {
  if (!el || still.matches) return;
  const to = el.getBoundingClientRect();
  if (to.width) el.animate([{ transformOrigin: '0 0', transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 400, easing: EASY });
}
