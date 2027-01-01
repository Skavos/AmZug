import { after, read } from '../core/chess.ts';
import { quizOf, type Item } from '../core/plan.ts';
import { NAME } from '../core/why.ts';
import type { App } from './app.ts';
import { replay } from './ask.ts';
import { plain, type Wagon } from './bits.ts';
import { mini } from './board.ts';
import { Desk } from './desk.ts';
import { h, svg } from './dom.ts';
import { SIGN } from './signs.ts';

/** Where a long word may break under a small board. */
const soft = (t: string): string => t.replace('Doppelschach', 'Doppel\u00ADschach').replace('Umwandlung', 'Umwand\u00ADlung').replace('Verteidiger', 'Vertei\u00ADdiger').replace('Grundreihe', 'Grund\u00ADreihe').replace('Ersticktes', 'Er\u00ADsticktes').replace('Eröffnung', 'Eröff\u00ADnung');
/** What it was about. In a lesson that stands on the page already. */
const about = (it: Item): string => (it.k === 'task' ? (it.task.kind === 'trap' ? 'Falle' : it.task.motif ? NAME[it.task.motif] : 'Vorteil') : it.k === 'own' ? (it.own.motif ? NAME[it.own.motif] : 'Eigene Partie') : it.k === 'opening' ? 'Eröffnung' : '');
/**
 * Everything that was just solved, as small boards with the right move on them. So one sees what it was, not only how
 * many. A tap shows the solution once more, and from there the way leads back to this page.
 */
export function solvedBoards(app: App, items: readonly Item[], marks: readonly Wagon[], back: () => void, seen: boolean): HTMLElement {
  const look = (i: number): void => {
    const it = items[i]!, d = new Desk(quizOf(it).side);
    app.board(d.el, `Aufgabe ${i + 1}`, d.top, back);
    replay(d, it); d.put([], () => undefined);
    d.el.lastElementChild!.append(plain('Zurück', back));
  };
  return h('div', { class: `solved${seen ? '' : ' neu'}` }, items.map((it, i) => {
    const q = quizOf(it), pos = read(q.fen), good = marks[i] === 'gut', name = about(it);
    return h('button', { style: `--d:${i * 28}ms`, onclick: () => look(i), 'aria-label': `Aufgabe ${i + 1}${name ? `, ${name}` : ''}: ${good ? 'auf Anhieb gelöst' : 'nicht auf Anhieb'}. Lösung ansehen` },
      h('span', { class: 'shot' }, mini(after(q.last ? after(pos, q.last) : pos, q.show), q.side, q.show), svg(SIGN[good ? 'gut' : 'fehler'], `badge ${good ? 'gut' : 'fehler'}`)),
      name ? h('small', {}, soft(name)) : null);
  }));
}
