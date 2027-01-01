import type { Seen } from '../core/basics.ts';
import { after, isLegal, read, type Chess } from '../core/chess.ts';
import { GOOD, judge } from '../core/judge.ts';
import { marks } from '../core/marks.ts';
import { quizOf, type Item, type Try } from '../core/plan.ts';
import { apart, refutation, single, solution, type Step, type Walk } from '../core/steps.ts';
import { does, tell } from '../core/tell.ts';
import { explain, glance, MEANS, NAME, warn } from '../core/why.ts';
import { wait } from './bits.ts';
import type { Desk, Head, Shown } from './desk.ts';
import { sqOf } from './board.ts';
import { engines } from './engines.ts';
import { sound } from './sound.ts';
import { foeName, toMove } from './words.ts';

/** The moves of the solution: own, answer, own … and how it goes on. */
const lineOf = (it: Item): string[] => (it.k === 'task' && it.task.kind === 'chance' ? it.task.line.slice(1) : it.k === 'basic' ? it.place.line : [quizOf(it).show]);
/** What a lesson has to say about a move, null when the move is about something else. */
const seen = (it: Item & { k: 'basic' }, pos: Chess, uci: string): Seen | null => it.lesson.see(pos, uci === it.place.line[0] ? it.place.line : [uci], read(it.place.fen));
const needOf = (it: Item): number => (it.k === 'task' ? it.task.need : 1);

/** `line` is how the opponent answers a mistake, `still` that nothing was lost by it. */
interface Judged { right: boolean; line: readonly string[]; mate: number | null; still: boolean }
const RIGHT: Judged = { right: true, line: [], mate: null, still: true };
async function check(it: Item, pos: Chess, uci: string, step: number): Promise<Judged | null> {
  const wanted = it.k === 'task' && it.task.kind === 'chance' ? [lineOf(it)[step * 2]!] : quizOf(it).good;
  if (wanted.includes(uci) || after(pos, uci).isCheckmate()) return RIGHT;
  // The tempting move of a trap was looked at in advance.
  if (it.k === 'task' && it.task.kind === 'trap' && uci === it.task.line[1]) return { right: false, line: it.task.line.slice(2), mate: null, still: false };
  try {
    const v = await judge(pos, uci, engines);
    return v.loss < GOOD ? RIGHT : { right: false, line: v.reply?.pv ?? [], mate: v.reply?.mate ?? null, still: v.after >= 48 };
  } catch { return null; }
}

// ---- What there is to look at afterwards ----
const under = (steps: readonly Step[], h: Head): Shown[] => steps.map((s) => ({ ...s, ...h }));
/** A mistake and its answer, in the red of the opponent. */
function wrong(w: Walk, h: Head): Shown[] { return under(w.steps, h).map((s, i) => (i % 2 ? { ...s, light: 'rot' } : s)); }
const TRAP: Head = { head: 'Die Falle', mark: 'fehler' };
/** The own mistake right after it was made. Without a certain reason only the move itself is shown. */
function missed(pos: Chess, uci: string, j: Judged): Shown[] {
  const w = refutation(pos, uci, j.line, j.mate), h: Head = j.still ? { head: 'Da geht mehr', mark: 'ungenau' } : { head: 'Noch nicht', mark: 'fehler' }, steps = wrong(w, h);
  if (j.still) steps[0]!.sign = 'ungenau';
  return w.sure ? steps : [{ ...steps[0]!, text: j.still ? 'Du verlierst nichts, aber es gibt einen stärkeren Zug.' : 'Danach steht der Gegner besser.' }];
}
/** The solution with its reason at every move, and where it helps the way that goes wrong behind it. */
function shown(it: Item, start: Chess): Shown[] {
  const q = quizOf(it), good = (text: string, drawn: Step['marks'] = []): Step => single(start, q.show, q.side, text, 'gut', drawn), fine: Head = { head: 'Die Lösung', mark: 'gut' };
  if (it.k === 'opening') return under([good(it.node.why)], { head: tell(start, q.show), mark: 'gut' });
  if (it.k === 'basic') {
    const s = seen(it, start, q.show), one = good(s?.text ?? '', s?.marks);
    return under(s?.on ? solution(start, it.place.line).steps.map((x, i) => (i ? x : { ...x, ...one })) : [one], { ...fine, mine: true });
  }
  if (it.k === 'own') {
    const o = it.own, was = `Gegen ${foeName(o.foe)} hast du gespielt: ${tell(start, o.played)}.`, line = o.line && isLegal(start, o.line[0] ?? '') ? solution(start, o.line) : null;
    const h: Head = { head: o.motif && o.gain ? NAME[o.motif] : 'Die Lösung', mark: (o.gain && o.motif) || 'gut', mine: true };
    const own = line ? line.steps.map((s, i) => (i ? s : { ...s, sign: 'gut' as const })) : [good(o.gain || `${was} ${o.why}`)];
    if (!isLegal(start, o.played)) return under(own, h);
    const back = refutation(start, o.played, o.reply ?? []), slip = wrong(back, { head: 'In der Partie', mark: 'fehler' });
    slip[0]!.text = o.reply ? was : `${was} ${o.why}`.trim();
    return [...under(own, h), ...apart(slip) as Shown[]];
  }
  if (it.task.kind === 'trap') return [...under([good(warn(start, it.task.line.slice(1)).text)], fine), ...apart(wrong(refutation(start, it.task.line[1]!, it.task.line.slice(2)), TRAP)) as Shown[]];
  const line = it.task.line.slice(1), w = solution(start, line, it.task.need * 2 - 1);
  return under(w.steps.map((s, i) => (s.own && i < it.task.need * 2 - 1 ? { ...s, sign: 'gut' as const } : s)), { head: w.motif ? NAME[w.motif] : 'Die Lösung', mark: w.motif ?? 'gut', mine: true });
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
  d.clear();
  d.board.set(home);
  d.say(toMove(q.side), '', 'ruhe', q.side);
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
      if (!tips++) d.say(toMove(q.side), hint(it), 'ruhe', q.side); else { d.board.glow([sqOf((it.k === 'task' && it.task.kind === 'trap' ? q.show : line[step * 2]!).slice(0, 2))]); d.say(toMove(q.side), 'Mit dieser Figur.', 'ruhe', q.side); d.put([], () => undefined); const y = await d.move(); if ('uci' in y) got = y.uci; }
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
        d.board.good(uci); d.board.mark(marks(see.about, d.board.position!, q.side)); d.say('Richtig, weiter', see.text, 'frei', 'gut'); sound('halb');
        await wait(see.about.length ? 1100 : 500); d.board.go(line[step * 2 - 1]!); sound('zug');
        continue;
      }
      settle(true, alternative);
      // What once went wrong and now works is progress, and nobody sees it unless it is said.
      const past = !first || helped || it.k !== 'task' ? '' : it.back ? 'Beim letzten Mal ging das noch schief.' : it.like ? 'Eine ähnliche Stellung ging früher noch schief.' : '';
      const { list, at } = solved(it, start, pos, uci, alternative, (step - 1) * 2);
      if (past) list[at] = { ...list[at]!, text: `${past} ${list[at]!.text}` };
      d.walk(list, at, 'frei'); sound('frei');
      await d.press(ON);
      return { right: first!, helped, seconds, alternative };
    }
    settle(false); misses++;
    const list = missed(pos, uci, j);
    if (list.length > 1) await wait(420);
    d.walk(list, Math.min(1, list.length - 1), 'halt'); sound('halt');
    const k = await d.press(...(misses < 2 ? [{ is: 'nochmal', label: 'Noch einmal', kind: 'go' }, { is: 'loesung', label: 'Lösung zeigen', kind: 'plain' }] as const : [{ is: 'loesung', label: 'Lösung zeigen', kind: 'go' }, { is: 'nochmal', label: 'Noch einmal', kind: 'plain' }] as const));
    d.clear(); d.board.back(spot(step));
    if (k === 'nochmal') { d.say(toMove(q.side), '', 'ruhe', q.side); continue; }
    // What was said about the own move is over as soon as the solution starts.
    d.say('Die Lösung', '', 'ruhe', 'gut');
    await wait(300);
    d.walk(shown(it, start), step * 2);
    await d.press(ON);
    return { right: false, helped, seconds };
  }
}
const ON = { is: 'weiter', label: 'Weiter', kind: 'go' } as const;
/** After a good move: what it did, and for another one than the one that was meant that one as well. */
function solved(it: Item, start: Chess, pos: Chess, uci: string, alternative: boolean, at: number): { list: Shown[]; at: number } {
  const q = quizOf(it), right: Head = { head: 'Richtig', mark: 'gut' }, trap = it.k === 'task' && it.task.kind === 'trap';
  if (trap) { const [own, ...rest] = shown(it, start); return { list: [{ ...own!, ...single(start, uci, q.side, own!.text, 'gut'), ...right }, ...rest], at: 0 }; }
  const next = after(pos, uci), mate = next.isCheckmate(), own = it.k === 'basic' ? seen(it, pos, uci) : null;
  if (!alternative) return { list: shown(it, start).map((s) => (s.head === 'Die Lösung' || it.k === 'opening' ? { ...s, head: s.head === 'Die Lösung' ? 'Richtig' : s.head } : s)), at };
  // A different good move can leave a completely different board. What was meant stands behind it and starts from its own.
  const text = mate ? explain(pos, [uci]).text : own ? own.text : it.k === 'opening' ? `Geht auch. In deiner Eröffnung kommt hier: ${tell(start, q.show)}.` : `Geht auch. Gemeint war: ${tell(pos, lineOf(it)[at] ?? q.show)}.`;
  const me: Shown = { ...single(pos, uci, q.side, text, 'gut', mate ? marks(glance(pos, [uci]).about, next, q.side) : own?.marks ?? []), ...(own?.on ? { hand: solution(pos, [uci]).steps[0]!.hand } : {}), ...right, mine: true };
  return { list: mate || own ? [me] : [me, ...apart(shown(it, start)) as Shown[]], at: 0 };
}
/** A task from before once more, with its solution to look through. Nothing counts here. */
export function replay(d: Desk, it: Item): void {
  const q = quizOf(it);
  d.turn(q.side); d.clear(); d.board.set(read(q.fen));
  if (q.last) d.board.go(q.last);
  d.walk(shown(it, d.board.position!), 0);
}
/** A solved example: what the motif is, then how it looks on the board. */
export async function demo(d: Desk, it: Item & { k: 'task' }, open: () => boolean): Promise<void> {
  const q = quizOf(it), m = it.task.motif!;
  d.turn(q.side); d.clear(); d.board.set(read(q.fen));
  if (q.last) d.board.go(q.last);
  const start = d.board.position!;
  d.say(NAME[m], MEANS[m], 'ruhe', m);
  await d.press({ is: 'los', label: 'Beispiel zeigen', kind: 'go' });
  if (!open()) return;
  d.walk(shown(it, start), 0); sound('zug');
  await d.press({ is: 'weiter', label: 'Jetzt du', kind: 'go' });
}
/** The idea of a lesson on one position, before it is one's own turn. */
export async function example(d: Desk, it: Item & { k: 'basic' }, open: () => boolean): Promise<void> {
  const q = quizOf(it), l = it.lesson, rest = l.rules.slice(1);
  d.turn(q.side); d.clear(); d.board.set(read(q.fen));
  if (q.last) d.board.go(q.last);
  const start = d.board.position!;
  d.say('Die Idee', l.rules[0]!);
  await d.press({ is: 'los', label: 'Beispiel zeigen', kind: 'go' });
  if (!open()) return;
  d.walk(shown(it, start).map((s, i) => ({ ...s, head: tell(s.from, s.uci), mark: i ? s.from.turn : 'gut', ...(s.text === does(s.from, s.uci, s.own) ? { text: '' } : {}) })), 0); sound('zug');
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  d.say('Darauf kommt es an', rest.join(' '));
  await d.press({ is: 'los', label: 'Jetzt du', kind: 'go' });
}
