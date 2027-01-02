import { STATIONS } from '../core/foes.ts';
import { dayOf } from '../core/memory.ts';
import { shown } from '../core/rating.ts';
import { did, example, itemsOf, leadOf, leftOf, quizOf, LEVELS, makeFocus, makeRound, next, place, placing, PLACING, solved, stated, waiting, type Item } from '../core/plan.ts';
import type { Ease, Paused } from '../core/save.ts';
import { increased } from '../core/skill.ts';
import { NAME, type Motif } from '../core/why.ts';
import type { App } from './app.ts';
import { ask, demo } from './ask.ts';
import { flaps, go, plain, wagons, wait, type Wagon } from './bits.ts';
import { Desk } from './desk.ts';
import { h, svg } from './dom.ts';
import { SHORT } from '../core/scenes.ts';
import { playable, playOn } from './game.ts';
import { MOTIF } from './signs.ts';
import { solvedBoards } from './solved.ts';
import { addNote, newTune, playTune } from './sound.ts';
import { because, foeName, offer } from './words.ts';

/** Eight tasks that are already chosen, so its first position can be shown on the start page. */
export interface Ready { key: string; show: (Item & { k: 'task' }) | null; items: Item[] }
let ready: Promise<Ready> | null = null, readyKey = '', readyCards: App['save']['cards'] | null = null;
export function prepare(app: App, motifs?: readonly Motif[], ease: Ease = app.save.ease): Promise<Ready> {
  const s = { ...app.save, ease }, key = JSON.stringify([motifs ?? null, dayOf(Date.now()), s.ease, s.done, s.skill.all, Object.keys(s.cards).length, Object.keys(s.seen).length]);
  // Two backups can have equally many cards, but different pending transfers.
  if (!ready || key !== readyKey || readyCards !== s.cards) {
    readyKey = key;
    readyCards = s.cards;
    ready = app.bank().then((bank) => {
      const now = Date.now(), show = motifs ? example(s, bank, motifs, app.rng) : null;
      const afterDemo = show ? { ...s, seen: { ...s.seen, [show.task.id]: dayOf(now) } } : s;
      return { key, show, items: motifs ? makeFocus(afterDemo, bank, motifs, now, app.rng) : makeRound(s, bank, now, app.rng) };
    });
    ready.catch(() => { ready = null; });
  }
  return ready;
}
/** Eight tasks, then the missed ones once more. With motifs it is about those, `ease` holds for these eight only. */
export async function round(app: App, motifs?: readonly Motif[], ease: Ease = app.save.ease): Promise<void> {
  // For chosen motifs the tasks run out first, so this is worth a moment.
  const current = app.current();
  if (motifs) await Promise.race([app.supply(motifs, ease), wait(2500)]);
  const prepared = await prepare(app, motifs, ease).catch((error: unknown) => { if (current()) throw error; return null; });
  if (!prepared || !current()) return;
  const { show, items } = prepared;
  ready = null;
  if (show) app.store({ ...app.save, seen: { ...app.save.seen, [show.task.id]: dayOf(Date.now()) } });
  if (!items.length) { app.home(); return; }
  await solve(app, items, { at: 0, ease, motifs: motifs ? [...motifs] : null, items: leftOf(items), marks: [], other: [], before: app.save.skill }, show);
}
/** Goes on with tasks that were left before the end, at the one that had no answer yet. */
export async function rest(app: App): Promise<void> {
  const current = app.current(), bank = await app.bank(), run = waiting(app.save, Date.now()), items = run && itemsOf(app.save, bank, run);
  if (!current()) return;
  if (run && items) { await solve(app, items, run, null); return; }
  const { paused: _, ...s } = app.save; app.store(s); app.home();
}
async function solve(app: App, items: Item[], run: Paused, show: (Item & { k: 'task' }) | null): Promise<void> {
  const { motifs, before } = run, from = run.marks.length, d = new Desk(quizOf(show ?? items[from]!).side), marks: Wagon[] = items.map((_, i) => (run.marks[i] === undefined ? 'offen' : run.marks[i] ? 'gut' : 'fehler'));
  const missed: Item[] = items.filter((_, i) => run.marks[i] === false), alternatives = new Set<Item>(run.other.flatMap((i) => items[i] ?? []));
  const open = app.board(d.el, motifs ? 'Motive' : 'Aufgaben', d.top);
  newTune(); for (const good of run.marks) if (good) addNote();
  if (show) { d.top.lastElementChild!.replaceChildren(h('b', {}, 'Beispiel')); await demo(d, show, open); if (!open()) return; }
  for (const [i, it] of items.entries()) {
    if (i < from) continue;
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    const t = await ask(d, it, (attempt) => {
      if (!open()) return;
      const good = attempt.right && !attempt.helped, now = Date.now(), { paused: _, ...s } = solved(app.save, it, attempt, now);
      run = { ...run, at: now, marks: [...run.marks, good], other: attempt.alternative ? [...run.other, i] : run.other };
      // With the last answer the round is done, whatever happens to the page after that.
      app.store(i === items.length - 1 ? did(s, motifs ? 'focus' : 'round', now) : { ...s, paused: run });
      marks[i] = good ? 'gut' : 'fehler';
      if (good) addNote();
      d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i));
    });
    if (!open()) return;
    if (t.alternative) alternatives.add(it);
    if (!(t.right && !t.helped)) missed.push(it);
  }
  // Once more after some others came in between: finding it now is worth more than having read it.
  for (const it of missed) {
    d.top.lastElementChild!.replaceChildren(h('b', {}, 'Noch einmal von vorhin'));
    await ask(d, it);
    if (!open()) return;
  }
  playTune();
  roundEnd(app, marks, items, before, motifs !== null, alternatives);
}

/** `seen`: the page comes back after a look at one of the tasks. */
export function roundEnd(app: App, marks: Wagon[], items: Item[], before: App['save']['skill'], focus: boolean, alternatives: Set<Item>, seen = false): void {
  const s = app.save, good = marks.filter((x) => x === 'gut').length, today = dayOf(Date.now());
  const motifs = [...new Set(items.flatMap((i) => (i.k === 'task' && !i.back && i.task.motif ? [i.task.motif] : [])))];
  const up = motifs.flatMap(m => {
    const change = increased(before, s.skill, m, s.rating.m);
    return change ? [{ m, ...change }] : [];
  }).sort((a, b) => (b.is - b.was) - (a.is - a.was)).slice(0, 2);
  const again = items.filter((_, i) => marks[i] === 'fehler').map((i) => s.cards[i.id]?.slip.due).filter((x): x is number => x !== undefined && x > today);
  const soon = again.length ? Math.min(...again) - today : 0;
  const reminder = again.length ? `${again.length === 1 ? 'Eine Aufgabe kommt' : `${again.length} Aufgaben kommen`} ${soon === 1 ? 'morgen' : `in ${soon} Tagen`} wieder.` : '';
  // The connection is only shown after the round, never as a hint or a claim of mastery.
  const link = items.find((it, i) => it.k === 'task' && it.transfer && marks[i] === 'gut' && !alternatives.has(it));
  const source = link?.k === 'task' && link.transfer ? s.cards[link.transfer]?.own : null;
  const foe = source && foeName(source.foe);
  const applied = foe && source.motif && link?.k === 'task' ? h('section', {},
    h('h2', {}, NAME[source.motif]), h('p', {}, `Das Motiv kam schon gegen ${foe} vor. ${link.task.kind === 'trap' ? 'Diesmal hast du die Falle vermieden.' : 'Du hast es in einer neuen Stellung genutzt.'}`)) : null;
  // A lead of one's own that was not enough goes first. Somebody else's move decides whether a win on the board becomes a win. So what was just solved is played on at once.
  const won = playable(items.flatMap((x, i) => (x.k === 'task' && marks[i] === 'gut' && !alternatives.has(x) ? [x.task] : [])).reverse()), x = next(s, Date.now());
  if (link?.k === 'task') won.sort((a, b) => Number(b === link.task) - Number(a === link.task));
  const on = won.length ? { start: 'Gleich damit spielen', detail: `${SHORT} Züge ab einer gelösten Aufgabe`, minutes: 4, run: () => void playOn(app, won) } : null;
  const title = `${good} von ${items.length}`;
  end(app,
    h('section', { class: 'result' }, flaps(title, seen ? title : '', 'word'), h('p', {}, 'auf Anhieb gelöst'), solvedBoards(app, items, marks, () => roundEnd(app, marks, items, before, focus, alternatives, true), seen), reminder ? h('p', {}, reminder) : null),
    applied ?? (up.length ? h('section', {}, h('h2', {}, 'Das löst du jetzt öfter'), h('div', { class: 'bars' }, up.map(x => grown(x.m, x.was, x.is))), h('p', { class: 'soft' }, 'Geschätzt: so viele von 100 Aufgaben auf deiner Stufe. Grün ist neu.')) : null),
    ...(on && !s.live && (focus || (x.do === 'game' && x.kind === 'short' && !leadOf(s, Date.now()))) ? [on] : []));
}
/** How often somebody of this strength solves a task on the player's level, before and now. */
function grown(m: Motif, was: number, now: number): HTMLElement {
  return h('div', { class: 'bar-row grown', role: 'img', 'aria-label': `${NAME[m]}: vorher ${was}, jetzt ${now} von 100` }, svg(MOTIF[m], 'motif'), h('b', {}, NAME[m]), h('i', { style: `--a:${was}%;--b:${now}%` }), h('span', {}, String(now)));
}
/** The foot of every ending: what comes next, or enough for now. */
interface Other { start: string; detail: string; minutes: number; run: () => void }
export function end(app: App, ...all: (HTMLElement | Other | null)[]): void {
  const x = next(app.save, Date.now()), own = all.find((y): y is Other => y !== null && 'run' in y), o = own ?? offer(app.save, x), sub = own ? `${own.detail}, etwa ${own.minutes} Min.` : because(app.save, x, Date.now()), nodes = all.filter((y): y is HTMLElement => y instanceof HTMLElement), side = nodes.find((y) => y.matches('.alt')) ?? null, top = nodes.filter((y) => y !== side);
  app.show('ergebnis', h('main', { class: 'end' }, ...top, h('div', { class: 'keys' }, go(o.start, () => { if (own) own.run(); else app.do(x); }, sub), side, plain('Fertig', () => app.home()))));
}

/** First start: one question, ten tasks, then a place on the line. */
export function welcome(app: App): void {
  const n = app.save.placement?.length ?? 0;
  let starting = false;
  const start = (m?: number): void => {
    if (starting) return;
    starting = true;
    if (m !== undefined) app.store({ ...app.save, placement: [], skill: stated(m) });
    void placement(app).catch(() => app.stuck());
  };
  if (n && n <= PLACING) {
    app.show('start', h('main', { class: 'welcome' }, h('h1', {}, 'Am Zug'),
      h('p', {}, `${n} von ${PLACING} Aufgaben der Einstufung bearbeitet.`),
      h('div', { class: 'keys' }, go(n === PLACING ? 'Zum Ergebnis' : 'Einstufung fortsetzen', () => start()),
        plain('Neu beginnen', () => { app.store({ ...app.save, placement: [] }); welcome(app); }))));
    return;
  }
  const el = h('main', { class: 'welcome' }, h('h1', {}, 'Am Zug'), h('p', { class: 'lead' }, 'Aufgaben und Gegner, die zu deiner Stärke passen.'), h('h2', {}, 'Wie gut spielst du?'),
    h('div', { class: 'list' }, LEVELS.map((l) => h('button', { class: 'row', onclick: () => start(l.m) }, h('b', {}, l.label)))),
    h('p', { class: 'soft' }, 'Danach kommen zehn Aufgaben. Sie werden schwerer oder leichter, bis sie passen.'));
  app.show('start', el);
}
async function placement(app: App): Promise<void> {
  const previous = app.save.placement ?? [];
  if (previous.length === PLACING) { complete(app); return; }
  const bank = await app.bank(), d = new Desk('white'), open = app.board(d.el, 'Einstufung', d.top);
  const marks: Wagon[] = Array.from({ length: PLACING }, (_, i) => i >= previous.length ? 'offen' : previous[i] ? 'gut' : 'fehler');
  for (let i = previous.length; i < PLACING; i++) {
    const it = placing(app.save, bank, app.rng, i);
    if (!it) { app.stuck(); return; }
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    await ask(d, it, (attempt) => {
      if (!open()) return;
      const good = attempt.right && !attempt.helped;
      app.store({ ...solved(app.save, it, attempt, Date.now()), placement: [...(app.save.placement ?? []), good] });
      marks[i] = good ? 'gut' : 'fehler';
      d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i));
    });
    if (!open()) return;
  }
  complete(app);
}
function complete(app: App): void {
  app.store(did(place(app.save), 'round', Date.now()));
  const s = app.save, about = String(shown(s.rating).value), first = STATIONS.find((x) => x.id === s.entry)!;
  end(app, h('section', { class: 'result' }, h('p', {}, 'Deine Spielstärke ist etwa'), flaps(about, '1000'), h('p', {}, `Dein erster Gegner ist ${first.name}. Gewinnst du gegen ${first.name} eine Wertungspartie, kommt der nächste dran.`), h('p', { class: 'soft' }, 'Die Zahl ist eine erste Schätzung. Nach ein paar Partien stimmt sie genauer.')));
}
