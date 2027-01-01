import type { Seen } from '../core/basics.ts';
import { after, other, read, say, type Chess } from '../core/chess.ts';
import { GOOD, judge, reproach } from '../core/judge.ts';
import { marks } from '../core/marks.ts';
import { quizOf, type Item, type Try } from '../core/plan.ts';
import { blame, explain, fails, glance, MEANS, NAME, warn, type Claim } from '../core/why.ts';
import { wait } from './bits.ts';
import type { Desk } from './desk.ts';
import { sqOf } from './board.ts';
import { engines } from './engines.ts';
import { sound } from './sound.ts';
import { foeName, toMove } from './words.ts';

/** The moves of the solution: own, answer, own … and how it goes on. */
const lineOf = (it: Item): string[] => (it.k === 'task' && it.task.kind === 'chance' ? it.task.line.slice(1) : it.k === 'basic' ? it.place.line : [quizOf(it).show]);
/** What a lesson has to say about a move, null when the move is about something else. */
const seen = (it: Item & { k: 'basic' }, pos: Chess, uci: string): Seen | null => it.lesson.see(pos, uci === it.place.line[0] ? it.place.line : [uci], read(it.place.fen));
const needOf = (it: Item): number => (it.k === 'task' ? it.task.need : 1);

interface Judged { right: boolean; text: string; reply: string | null; still: boolean; /** What the text is about, to be drawn once the reply is on the board. */ about?: Claim[] }
async function check(it: Item, pos: Chess, uci: string, step: number): Promise<Judged | null> {
  const line = lineOf(it), q = quizOf(it), wanted = it.k === 'task' && it.task.kind === 'chance' ? [line[step * 2]!] : q.good, next = after(pos, uci);
  if (wanted.includes(uci) || next.isCheckmate()) return { right: true, text: '', reply: null, still: true };
  // The tempting move of a trap was looked at in advance.
  if (it.k === 'task' && it.task.kind === 'trap' && uci === it.task.line[1]) { const said = blame(fails(pos, uci, it.task.line.slice(2)), say(next, it.task.line[2]!)); return { right: false, reply: it.task.line[2]!, still: false, text: said.text, ...(said.about ? { about: said.about } : {}) }; }
  try {
    const v = await judge(pos, uci, engines);
    if (v.loss < GOOD) return { right: true, text: it.k === 'opening' ? `Geht auch. In deiner Eröffnung kommt hier ${say(pos, q.show)}.` : '', reply: null, still: true };
    const said = reproach(pos, uci, v.reply), ok = v.after >= 48;
    return { right: false, reply: said.text ? v.reply?.uci ?? null : null, still: ok, ...(said.about ? { about: said.about } : {}), text: said.text || (ok ? 'Du verlierst nichts, aber es gibt einen stärkeren Zug.' : 'Danach steht der Gegner besser.') };
  } catch { return null; }
}
/** What there is to say about the solution. */
function lesson(it: Item, pos: Chess): string {
  if (it.k === 'opening') return it.node.why;
  if (it.k === 'own') return [it.own.gain, `In der Partie gegen ${foeName(it.own.foe)} kam ${say(pos, it.own.played)}.${it.own.gain ? '' : ` ${it.own.why}`}`].filter(Boolean).join(' ');
  if (it.k === 'basic') return seen(it, pos, it.place.line[0]!)?.text ?? '';
  if (it.task.kind === 'chance') return explain(pos, it.task.line.slice(1)).text;
  const lure = it.task.line[1]!;
  return warn(fails(pos, lure, it.task.line.slice(2)), say(pos, lure), say(after(pos, lure), it.task.line[2]!));
}
function hint(it: Item): string {
  if (it.k === 'own') return 'Eine Stelle aus einer deiner Partien.';
  if (it.k === 'opening') return `Aus deiner Eröffnung: ${it.node.opening.name}.`;
  if (it.k === 'basic') return it.lesson.rules[0]!;
  if (it.task.kind === 'trap') return 'Vorsicht, ein naheliegender Zug geht schief.';
  return it.task.motif ? `Das Motiv: ${NAME[it.task.motif]}.` : 'Hier lässt sich etwas gewinnen.';
}

/** Asks one task until it is understood. Only the first try counts, and `heard` is told at once. */
export async function ask(d: Desk, it: Item, heard: (attempt: Try) => void = () => undefined): Promise<Try> {
  const q = quizOf(it), line = lineOf(it), need = needOf(it), home = read(q.fen);
  // Lets tools/walk.mjs solve tasks like a person who knows the answer.
  if (import.meta.env.DEV) Object.assign(window, { quiz: { it, q, line } });
  d.turn(q.side);
  d.board.track(null); d.board.glow([]);
  d.board.set(home);
  d.say(toMove(q.side));
  d.put([], () => undefined);
  if (q.last) { await wait(550); d.board.go(q.last); sound('zug'); }
  const start = d.board.position!, t0 = performance.now();
  let first: boolean | null = null, helped = false, seconds = 0, step = 0, misses = 0;
  const settle = (ok: boolean, alternative = false): void => { if (first === null) { first = ok; heard({ right: ok, helped, seconds, alternative }); } };
  /** The position in which own move number `step` has to be found. */
  const spot = (n: number): Chess => line.slice(0, n * 2).reduce((p, m) => after(p, m), start);
  for (;;) {
    let tips = 0, got: string | null = null;
    while (got === null) {
      const x = await d.move({ is: tips ? 'zeig' : 'tipp', label: tips ? 'Figur zeigen' : 'Tipp', kind: 'plain' });
      if ('uci' in x) { got = x.uci; break; }
      if (first === null) helped = true;
      if (!tips++) d.say(toMove(q.side), hint(it)); else { d.board.glow([sqOf((it.k === 'task' && it.task.kind === 'trap' ? q.show : line[step * 2]!).slice(0, 2))]); d.say(toMove(q.side), 'Mit dieser Figur.'); d.put([], () => undefined); const y = await d.move(); if ('uci' in y) got = y.uci; }
    }
    // Waiting for the engine or retrying a failed search is not thinking time.
    if (first === null) seconds = (performance.now() - t0) / 1000;
    const pos = d.board.position!, uci: string = got;
    d.board.glow([]);
    d.board.go(uci); sound(pos.board.occupied.has(sqOf(uci.slice(2, 4))) ? 'schlag' : 'zug');
    // Keep fast book moves instant. A longer engine comparison needs visible feedback.
    const checking = setTimeout(() => d.say('Zug wird geprüft'), 450);
    let j = await check(it, pos, uci, step).finally(() => clearTimeout(checking));
    while (!j) {
      // A failed search is not a chess mistake. Retry the same move without giving a hint.
      d.say('Zug nicht geprüft', 'Die Prüfung ist ausgefallen. Dein Zug zählt noch nicht.');
      await d.press({ is: 'nochmal', label: 'Noch einmal', kind: 'go' });
      d.say('Zug wird geprüft');
      j = await check(it, pos, uci, step);
    }
    if (j.right) {
      const alternative = uci !== line[step * 2] && !(it.k === 'task' && it.task.kind === 'trap');
      if (++step < need && !alternative) {
        // The reason belongs to the move that is on the board right now, not to the end of the line.
        const see = glance(pos, line.slice(step * 2 - 2));
        d.board.good(uci); d.board.mark(marks(see.about!, d.board.position!, q.side)); d.say('Richtig, weiter', see.text, 'frei'); sound('halb');
        await wait(see.about!.length ? 1100 : 500); d.board.go(line[step * 2 - 1]!); sound('zug');
        continue;
      }
      settle(true, alternative); d.board.good(uci);
      if (it.k === 'basic') {
        // Another good move may carry out the same idea. If not, the one that was meant is named.
        const own = seen(it, pos, uci), show = say(pos, q.show);
        if (own) d.board.mark(own.marks, 'gruen');
        d.say('Richtig', own ? own.text : `Geht auch. Gemeint war ${show}.`, 'frei'); sound('frei');
        await tail(d, alternative ? [] : line.slice(need * 2 - 1));
        return { right: first!, helped, seconds };
      }
      // A different good move can leave a completely different board. Never replay the book line on it.
      const mate = d.board.position!.isCheckmate();
      const reason = !alternative ? lesson(it, start) : mate ? explain(pos, [uci]).text : j.text || say(pos, uci);
      if (alternative && mate) d.board.mark(marks(glance(pos, [uci]).about!, d.board.position!, q.side));
      else if (!alternative && it.k === 'task' && it.task.kind === 'chance') d.board.mark(marks(glance(pos, line.slice(need * 2 - 2)).about!, d.board.position!, q.side));
      // What once went wrong and now works is progress, and nobody sees it unless it is said.
      const past = !first || helped || it.k !== 'task' ? '' : it.back ? 'Beim letzten Mal ging das noch schief.' : it.like ? 'Eine ähnliche Stellung ging früher noch schief.' : '';
      d.say('Richtig', [past, reason].filter(Boolean).join(' '), 'frei'); sound('frei');
      await tail(d, alternative ? [] : line.slice(need * 2 - 1));
      return { right: first!, helped, seconds, alternative };
    }
    settle(false); misses++;
    if (j.reply) { await wait(420); d.board.go(j.reply, 'rot'); if (j.about) d.board.mark(marks(j.about, d.board.position!, other(q.side)), 'rot'); sound('schlag'); }
    d.say(j.still ? 'Da geht mehr' : 'Noch nicht', j.text, 'halt'); sound('halt');
    const k = await d.press(...(misses < 2 ? [{ is: 'nochmal', label: 'Noch einmal', kind: 'go' }, { is: 'loesung', label: 'Lösung zeigen', kind: 'plain' }] as const : [{ is: 'loesung', label: 'Lösung zeigen', kind: 'go' }, { is: 'nochmal', label: 'Noch einmal', kind: 'plain' }] as const));
    d.board.track(null); d.board.set(spot(step));
    if (k === 'nochmal') { d.say(toMove(q.side)); continue; }
    // What was said about the own move is over as soon as the solution runs.
    d.say('Die Lösung');
    for (let i = step * 2; i < need * 2 - 1; i++) {
      await wait(i === step * 2 ? 250 : 750);
      const was = d.board.position!, now = d.board.go(line[i]!, i % 2 ? 'hell' : 'gruen'); sound('zug');
      if (!(i % 2) && it.k === 'task' && it.task.kind === 'chance') { const see = glance(was, line.slice(i)); d.board.mark(marks(see.about!, now, q.side)); if (see.about!.length && i < need * 2 - 2) await wait(700); }
      if (it.k === 'basic') d.board.mark(seen(it, was, line[i]!)?.marks ?? []);
    }
    d.say('Die Lösung', lesson(it, start));
    await tail(d, line.slice(need * 2 - 1));
    return { right: false, helped, seconds };
  }
}
/** A solved example: what the motif is, then how it looks on the board. */
export async function demo(d: Desk, it: Item & { k: 'task' }, open: () => boolean): Promise<void> {
  const q = quizOf(it), line = lineOf(it), m = it.task.motif!;
  d.turn(q.side); d.board.track(null); d.board.glow([]); d.board.set(read(q.fen));
  if (q.last) d.board.go(q.last);
  const start = d.board.position!;
  d.say(NAME[m], MEANS[m]);
  await d.press({ is: 'los', label: 'Beispiel zeigen', kind: 'go' });
  let pos = start;
  for (let i = 0; i < it.task.need * 2 - 1; i++) {
    if (!open()) return;
    const see = i % 2 ? null : glance(pos, line.slice(i));
    pos = d.board.go(line[i]!, i % 2 ? 'hell' : 'gruen'); sound('zug');
    if (see?.about!.length) d.board.mark(marks(see.about!, pos, q.side));
    await wait(see?.about!.length ? 1500 : 900);
  }
  if (!open()) return;
  d.say(NAME[m], explain(start, line).text);
  await d.press({ is: 'weiter', label: 'Jetzt du', kind: 'go' });
}
/** The idea of a lesson on one position, before it is one's own turn. */
export async function example(d: Desk, it: Item & { k: 'basic' }, open: () => boolean): Promise<void> {
  const q = quizOf(it), l = it.lesson, move = it.place.line[0]!, rest = l.rules.slice(1);
  d.turn(q.side); d.board.track(null); d.board.glow([]); d.board.set(read(q.fen));
  if (q.last) d.board.go(q.last);
  const start = d.board.position!, see = seen(it, start, move)!;
  d.say('Die Idee', l.rules[0]!);
  await d.press({ is: 'los', label: 'Beispiel zeigen', kind: 'go' });
  if (!open()) return;
  const name = say(start, move);
  d.board.go(move, 'gruen'); sound('zug');
  await wait(350); if (!open()) return;
  d.board.mark(see.marks);
  d.say(name, see.text);
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  d.say('Darauf kommt es an', rest.join(' '));
  await d.press({ is: 'los', label: 'Jetzt du', kind: 'go' });
}
/** After the solution: go on, or see where it leads. */
async function tail(d: Desk, more: string[]): Promise<void> {
  const on = { is: 'weiter', label: 'Weiter', kind: 'go' } as const;
  if (more.length < 2 || !d.board.position || d.board.position.isEnd()) { await d.press(on); return; }
  if (await d.press(on, { is: 'mehr', label: 'Wie es weitergeht', kind: 'plain' }) === 'weiter') return;
  d.put([on], () => { stop = true; });
  let stop = false;
  for (const m of more) { if (stop) return; try { d.board.go(m); } catch { break; } sound('zug'); await wait(800); }
  if (!stop) await d.press(on);
}
