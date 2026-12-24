import { STATIONS } from '../core/foes.ts';
import { dayOf } from '../core/memory.ts';
import { shown } from '../core/rating.ts';
import { did, example, LEVELS, makeFocus, makeRound, next, place, placing, PLACING, solved, type Item } from '../core/plan.ts';
import { newSkill, strengthIn } from '../core/skill.ts';
import { NAME, type Motif } from '../core/why.ts';
import type { App } from './app.ts';
import { ask, demo } from './ask.ts';
import { flaps, go, plain, wagons, type Wagon } from './bits.ts';
import { Desk } from './desk.ts';
import { h } from './dom.ts';
import { offer } from './words.ts';

/** Eight tasks, then the missed ones once more. With motifs it is about those weak points. */
export async function round(app: App, motifs?: readonly Motif[]): Promise<void> {
  const bank = await app.bank(), show = motifs ? example(app.save, bank, motifs, app.rng) : null;
  if (show) app.store({ ...app.save, seen: { ...app.save.seen, [show.task.id]: dayOf(Date.now()) } });
  const items = motifs ? makeFocus(app.save, bank, motifs, Date.now(), app.rng) : makeRound(app.save, bank, Date.now(), app.rng);
  if (!items.length) { app.home(); return; }
  const d = new Desk('white'), marks: Wagon[] = items.map(() => 'offen'), before = app.save.skill, missed: Item[] = [];
  const open = app.board(d.el, motifs ? 'Schwachstellen' : 'Runde', d.top);
  if (show) { d.top.lastElementChild!.replaceChildren(h('b', {}, 'Beispiel')); await demo(d, show, open); if (!open()) return; }
  for (const [i, it] of items.entries()) {
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    const t = await ask(d, it, (good) => { marks[i] = good ? 'gut' : 'fehler'; d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i)); });
    if (!open()) return;
    app.store(solved(app.save, it, t, Date.now()));
    if (!(t.right && !t.helped)) missed.push(it);
  }
  app.store(did(app.save, motifs ? 'focus' : 'round', Date.now()));
  // Once more after some others came in between: finding it now is worth more than having read it.
  for (const it of missed) {
    d.top.lastElementChild!.replaceChildren(h('b', {}, 'Noch einmal von vorhin'));
    await ask(d, it);
    if (!open()) return;
  }
  roundEnd(app, marks, items, before);
}

function roundEnd(app: App, marks: Wagon[], items: Item[], before: App['save']['skill']): void {
  const s = app.save, good = marks.filter((x) => x === 'gut').length, today = dayOf(Date.now());
  const motifs = [...new Set(items.flatMap((i) => (i.k === 'task' && !i.back && i.task.motif ? [i.task.motif] : [])))];
  const up = motifs.map((m) => ({ m, by: strengthIn(s.skill, m) - strengthIn(before, m) })).filter((x) => x.by > 8).sort((a, b) => b.by - a.by).slice(0, 2);
  const again = items.filter((_, i) => marks[i] === 'fehler').map((i) => s.cards[i.id]?.slip.due).filter((x): x is number => x !== undefined && x > today);
  const soon = again.length ? Math.min(...again) - today : 0;
  const lines = [
    up.length ? `Besser geworden: ${up.map((x) => NAME[x.m as Motif]).join(', ')}.` : '',
    again.length ? `${again.length === 1 ? 'Eine Aufgabe kommt' : `${again.length} Aufgaben kommen`} ${soon === 1 ? 'morgen' : `in ${soon} Tagen`} wieder.` : good === items.length ? 'Alles auf Anhieb. Die nächste Runde wird etwas schwerer.' : '',
  ].filter(Boolean);
  end(app, h('section', { class: 'result' }, flaps(`${good} von ${items.length}`, '', 'word'), h('p', {}, 'auf Anhieb gelöst'), wagons(marks), ...lines.map((l) => h('p', {}, l))));
}
/** The foot of every ending: what comes next, or enough for now. */
export function end(app: App, ...top: (HTMLElement | null)[]): void {
  const x = next(app.save, Date.now()), o = offer(app.save, x);
  app.show('ergebnis', h('main', { class: 'end' }, ...top, h('div', { class: 'keys' }, go(o.start, () => app.do(x), `${o.detail}, etwa ${o.minutes} Min.`), plain('Genug für jetzt', () => app.home()))));
}

/** First start: one question, ten tasks, then a place on the line. */
export function welcome(app: App): void {
  const el = h('main', { class: 'welcome' }, h('h1', {}, 'Am Zug'), h('p', { class: 'lead' }, 'Aufgaben und Gegner, die zu deiner Stärke passen.'), h('h2', {}, 'Wie gut spielst du?'),
    h('div', { class: 'list' }, LEVELS.map((l) => h('button', { class: 'row', onclick: () => { app.store({ ...app.save, skill: newSkill(l.m, 250) }); void placement(app); } }, h('b', {}, l.label)))),
    h('p', { class: 'soft' }, 'Danach kommen zehn Aufgaben. Sie werden schwerer oder leichter, bis sie passen.'));
  app.show('start', el);
}
async function placement(app: App): Promise<void> {
  const bank = await app.bank(), d = new Desk('white'), marks: Wagon[] = Array.from({ length: PLACING }, () => 'offen'), open = app.board(d.el, 'Einstufung', d.top);
  for (let i = 0; i < PLACING; i++) {
    const it = placing(app.save, bank, app.rng, i);
    if (!it) break;
    marks[i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks));
    const t = await ask(d, it, (good) => { marks[i] = good ? 'gut' : 'fehler'; d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, i)); });
    if (!open()) return;
    app.store(solved(app.save, it, t, Date.now()));
  }
  app.store(did(place(app.save), 'round', Date.now()));
  const s = app.save, about = String(shown(s.rating).value), first = STATIONS.find((x) => x.id === s.entry)!;
  end(app, h('section', { class: 'result' }, h('p', {}, 'Deine Spielstärke ist etwa'), flaps(about, '1000'), h('p', {}, `Deine Strecke beginnt bei ${first.name}. Jede gewonnene Wertungspartie bringt dich eine Station weiter.`), h('p', { class: 'soft' }, 'Die Zahl ist eine erste Schätzung. Nach ein paar Partien stimmt sie genauer.')));
}
