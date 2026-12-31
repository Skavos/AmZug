import { STATIONS } from '../core/foes.ts';
import { dayOf } from '../core/memory.ts';
import { shown } from '../core/rating.ts';
import { did, example, quizOf, LEVELS, makeFocus, makeRound, next, place, placing, PLACING, solved, stated, type Item } from '../core/plan.ts';
import { strengthIn } from '../core/skill.ts';
import { NAME, type Motif } from '../core/why.ts';
import type { App } from './app.ts';
import { ask, demo } from './ask.ts';
import { flaps, go, plain, wagons, type Wagon } from './bits.ts';
import { Desk } from './desk.ts';
import { h } from './dom.ts';
import { SHORT } from '../core/scenes.ts';
import { playable, playOn } from './game.ts';
import { addNote, newTune, playTune } from './sound.ts';
import { because, foeName, offer } from './words.ts';

/** A round that is already chosen, so its first position can be shown on the start page. */
export interface Ready { key: string; show: (Item & { k: 'task' }) | null; items: Item[] }
let ready: Promise<Ready> | null = null, readyKey = '', readyCards: App['save']['cards'] | null = null;
export function prepare(app: App, motifs?: readonly Motif[]): Promise<Ready> {
  const s = app.save, key = JSON.stringify([motifs ?? null, dayOf(Date.now()), s.ease, s.done, s.skill.all, Object.keys(s.cards).length, Object.keys(s.seen).length]);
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
/** Eight tasks, then the missed ones once more. With motifs it is about those weak points. */
export async function round(app: App, motifs?: readonly Motif[]): Promise<void> {
  const { show, items } = await prepare(app, motifs);
  ready = null; newTune();
  if (show) app.store({ ...app.save, seen: { ...app.save.seen, [show.task.id]: dayOf(Date.now()) } });
  if (!items.length) { app.home(); return; }
  const d = new Desk(quizOf(show ?? items[0]!).side), marks: Wagon[] = items.map(() => 'offen'), before = app.save.skill, missed: Item[] = [];
  const alternatives = new Set<Item>();
  const open = app.board(d.el, motifs ? 'Schwachstellen' : 'Runde', d.top);
  if (show) { d.top.lastElementChild!.replaceChildren(h('b', {}, 'Beispiel')); await demo(d, show, open); if (!open()) return; }
  for (const [i, it] of items.entries()) {
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    const t = await ask(d, it, (attempt) => {
      if (!open()) return;
      app.store(solved(app.save, it, attempt, Date.now()));
      const good = attempt.right && !attempt.helped;
      marks[i] = good ? 'gut' : 'fehler';
      if (good) addNote();
      d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i));
    });
    if (!open()) return;
    if (t.alternative) alternatives.add(it);
    if (!(t.right && !t.helped)) missed.push(it);
  }
  app.store(did(app.save, motifs ? 'focus' : 'round', Date.now()));
  // Once more after some others came in between: finding it now is worth more than having read it.
  for (const it of missed) {
    d.top.lastElementChild!.replaceChildren(h('b', {}, 'Noch einmal von vorhin'));
    await ask(d, it);
    if (!open()) return;
  }
  playTune();
  roundEnd(app, marks, items, before, motifs !== undefined, alternatives);
}

function roundEnd(app: App, marks: Wagon[], items: Item[], before: App['save']['skill'], focus: boolean, alternatives: Set<Item>): void {
  const s = app.save, good = marks.filter((x) => x === 'gut').length, today = dayOf(Date.now());
  const motifs = [...new Set(items.flatMap((i) => (i.k === 'task' && !i.back && i.task.motif ? [i.task.motif] : [])))];
  const up = motifs.map((m) => ({ m, by: strengthIn(s.skill, m) - strengthIn(before, m) })).filter((x) => x.by > 8).sort((a, b) => b.by - a.by).slice(0, 2);
  const again = items.filter((_, i) => marks[i] === 'fehler').map((i) => s.cards[i.id]?.slip.due).filter((x): x is number => x !== undefined && x > today);
  const soon = again.length ? Math.min(...again) - today : 0;
  const lines = [
    again.length ? `${again.length === 1 ? 'Eine Aufgabe kommt' : `${again.length} Aufgaben kommen`} ${soon === 1 ? 'morgen' : `in ${soon} Tagen`} wieder.` : good === items.length ? 'Alles auf Anhieb. Die nächste Runde wird etwas schwerer.' : '',
  ].filter(Boolean);
  // The connection is only shown after the round, never as a hint or a claim of mastery.
  const link = items.find((it, i) => it.k === 'task' && it.transfer && marks[i] === 'gut' && !alternatives.has(it));
  const source = link?.k === 'task' && link.transfer ? s.cards[link.transfer]?.own : null;
  const foe = source && foeName(source.foe);
  const applied = foe && source.motif && link?.k === 'task' ? h('section', {},
    h('h2', {}, NAME[source.motif]), h('p', {}, `Das Motiv kam schon gegen ${foe} vor. ${link.task.kind === 'trap' ? 'Diesmal hast du die Falle vermieden.' : 'Du hast es in einer neuen Stellung genutzt.'}`)) : null;
  // Somebody else's move decides whether a win on the board becomes a win. So what was just solved is played on at once.
  const won = playable(items.flatMap((x, i) => (x.k === 'task' && marks[i] === 'gut' && !alternatives.has(x) ? [x.task] : [])).reverse()), x = next(s, Date.now());
  if (link?.k === 'task') won.sort((a, b) => Number(b === link.task) - Number(a === link.task));
  const on = won.length ? { start: 'Gleich damit spielen', detail: `${SHORT} Züge ab einer gelösten Aufgabe`, minutes: 4, run: () => void playOn(app, won) } : null;
  end(app,
    h('section', { class: 'result' }, flaps(`${good} von ${items.length}`, '', 'word'), h('p', {}, 'auf Anhieb gelöst'), wagons(marks), ...lines.map((l) => h('p', {}, l))),
    applied ?? (up.length ? h('section', {}, h('h2', {}, 'Besser geworden'), h('div', { class: 'bars' }, up.map((x) => grown(NAME[x.m as Motif], strengthIn(before, x.m), strengthIn(s.skill, x.m), s.rating.m)))) : null),
    ...(on && !s.live && (focus || (x.do === 'game' && x.kind === 'short')) ? [on] : []));
}
/** How often somebody of this strength solves a task on the player's level, before and now. */
function grown(name: string, was: number, now: number, level: number): HTMLElement {
  const pc = (x: number): number => Math.round(100 / (1 + 10 ** ((level - x) / 400)));
  return h('div', { class: 'bar-row grown', role: 'img', 'aria-label': `${name}: vorher ${pc(was)}, jetzt ${pc(now)} von 100` }, h('b', {}, name), h('i', { style: `--a:${pc(was)}%;--b:${pc(now)}%` }), h('span', {}, `+${Math.max(1, pc(now) - pc(was))}`));
}
/** The foot of every ending: what comes next, or enough for now. */
interface Other { start: string; detail: string; minutes: number; run: () => void }
export function end(app: App, ...all: (HTMLElement | Other | null)[]): void {
  const x = next(app.save, Date.now()), own = all.find((y): y is Other => y !== null && 'run' in y), o = own ?? offer(app.save, x), sub = own ? `${own.detail}, etwa ${own.minutes} Min.` : because(app.save, x, Date.now()), top = all.filter((y): y is HTMLElement => y instanceof HTMLElement);
  app.show('ergebnis', h('main', { class: 'end' }, ...top, h('div', { class: 'keys' }, go(o.start, () => { if (own) own.run(); else app.do(x); }, sub), plain('Genug für jetzt', () => app.home()))));
}

/** First start: one question, ten tasks, then a place on the line. */
export function welcome(app: App): void {
  const el = h('main', { class: 'welcome' }, h('h1', {}, 'Am Zug'), h('p', { class: 'lead' }, 'Aufgaben und Gegner, die zu deiner Stärke passen.'), h('h2', {}, 'Wie gut spielst du?'),
    h('div', { class: 'list' }, LEVELS.map((l) => h('button', { class: 'row', onclick: () => { app.store({ ...app.save, skill: stated(l.m) }); void placement(app).catch(() => app.stuck()); } }, h('b', {}, l.label)))),
    h('p', { class: 'soft' }, 'Danach kommen zehn Aufgaben. Sie werden schwerer oder leichter, bis sie passen.'));
  app.show('start', el);
}
async function placement(app: App): Promise<void> {
  const bank = await app.bank(), d = new Desk('white'), marks: Wagon[] = Array.from({ length: PLACING }, () => 'offen'), open = app.board(d.el, 'Einstufung', d.top);
  for (let i = 0; i < PLACING; i++) {
    const it = placing(app.save, bank, app.rng, i);
    if (!it) break;
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    await ask(d, it, (attempt) => {
      if (!open()) return;
      app.store(solved(app.save, it, attempt, Date.now()));
      marks[i] = attempt.right && !attempt.helped ? 'gut' : 'fehler';
      d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i));
    });
    if (!open()) return;
  }
  app.store(did(place(app.save), 'round', Date.now()));
  const s = app.save, about = String(shown(s.rating).value), first = STATIONS.find((x) => x.id === s.entry)!;
  end(app, h('section', { class: 'result' }, h('p', {}, 'Deine Spielstärke ist etwa'), flaps(about, '1000'), h('p', {}, `Deine Strecke beginnt bei ${first.name}. Jede gewonnene Wertungspartie bringt dich eine Station weiter.`), h('p', { class: 'soft' }, 'Die Zahl ist eine erste Schätzung. Nach ein paar Partien stimmt sie genauer.')));
}
