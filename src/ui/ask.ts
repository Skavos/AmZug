import { after, read, say, type Chess } from '../core/chess.ts';
import type { Line } from '../core/engines.ts';
import { GOOD, judge, merit, reproach } from '../core/judge.ts';
import { quizOf, type Item, type Try } from '../core/plan.ts';
import { achieves, blame, fails, MEANS, NAME, praise } from '../core/why.ts';
import { wait } from './bits.ts';
import type { Desk } from './desk.ts';
import { sqOf } from './board.ts';
import { engines } from './engines.ts';
import { sound } from './sound.ts';
import { foeName, toMove } from './words.ts';

/** The moves of the solution: own, answer, own … and how it goes on. */
const lineOf = (it: Item): string[] => (it.k === 'task' && it.task.kind === 'chance' ? it.task.line.slice(1) : [quizOf(it).show]);
const needOf = (it: Item): number => (it.k === 'task' ? it.task.need : 1);

interface Judged { right: boolean; text: string; reply: string | null; still: boolean }
async function check(it: Item, pos: Chess, uci: string, step: number): Promise<Judged> {
  const line = lineOf(it), q = quizOf(it), wanted = it.k === 'task' && it.task.kind === 'chance' ? [line[step * 2]!] : q.good, next = after(pos, uci);
  if (wanted.includes(uci) || next.isCheckmate()) return { right: true, text: '', reply: null, still: true };
  // The tempting move of a trap was looked at in advance.
  if (it.k === 'task' && it.task.kind === 'trap' && uci === it.task.line[1]) return { right: false, reply: it.task.line[2]!, still: false, text: blame(fails(pos, uci, it.task.line.slice(2)), say(next, it.task.line[2]!)).text };
  try {
    const v = await judge(pos, uci, engines);
    if (v.loss < GOOD) return { right: true, text: it.k === 'opening' ? `Geht auch. In deiner Eröffnung kommt hier ${say(pos, q.show)}.` : '', reply: null, still: true };
    const said = reproach(pos, uci, v.reply), ok = v.after >= 48;
    return { right: false, reply: said.text ? v.reply?.uci ?? null : null, still: ok, text: said.text || (ok ? 'Du verlierst nichts, aber es gibt einen stärkeren Zug.' : 'Danach steht der Gegner besser.') };
  } catch { return { right: false, text: 'Es gibt einen stärkeren Zug.', reply: null, still: true }; }
}
/** What there is to say about the solution. */
function lesson(it: Item, pos: Chess): string {
  if (it.k === 'opening') return it.node.why;
  if (it.k === 'own') return [it.own.gain, `In der Partie gegen ${foeName(it.own.foe)} kam ${say(pos, it.own.played)}.${it.own.gain ? '' : ` ${it.own.why}`}`].filter(Boolean).join(' ');
  if (it.task.kind === 'chance') return praise(achieves(pos, it.task.line.slice(1))).text;
  const lure = it.task.line[1]!;
  return `${say(pos, lure)} wäre ein Fehler. ${blame(fails(pos, lure, it.task.line.slice(2)), say(after(pos, lure), it.task.line[2]!)).text}`;
}
function hint(it: Item): string {
  if (it.k === 'own') return 'Eine Stelle aus einer deiner Partien.';
  if (it.k === 'opening') return `Aus deiner Eröffnung: ${it.node.opening.name}.`;
  if (it.task.kind === 'trap') return 'Vorsicht, ein naheliegender Zug geht schief.';
  return it.task.motif ? `Das Motiv: ${NAME[it.task.motif]}.` : 'Hier lässt sich etwas gewinnen.';
}

/** Asks one task until it is understood. Only the first try counts, and `heard` is told at once. */
export async function ask(d: Desk, it: Item, heard: (good: boolean) => void = () => undefined): Promise<Try> {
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
  const settle = (ok: boolean): void => { if (first === null) { first = ok; seconds = (performance.now() - t0) / 1000; heard(ok && !helped); } };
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
    const pos = d.board.position!, uci: string = got;
    d.board.glow([]);
    d.board.go(uci); sound(pos.board.occupied.has(sqOf(uci.slice(2, 4))) ? 'schlag' : 'zug');
    const j = await check(it, pos, uci, step);
    if (j.right) {
      if (++step < need && uci === line[step * 2 - 2]) {
        d.say('Richtig, weiter', '', 'frei'); sound('halb');
        await wait(500); d.board.go(line[step * 2 - 1]!); sound('zug');
        continue;
      }
      settle(true);
      // What once went wrong and now works is progress, and nobody sees it unless it is said.
      d.say('Richtig', [j.text, first && !helped && it.back && it.k === 'task' ? 'Beim ersten Mal ging das noch schief.' : '', lesson(it, start)].filter(Boolean).join(' '), 'frei'); sound('frei');
      await tail(d, it, spot(need - 1), line, need);
      return { right: first!, helped, seconds };
    }
    settle(false); misses++;
    if (j.reply) { await wait(420); d.board.go(j.reply, 'rot'); sound('schlag'); }
    d.say(j.still ? 'Da geht mehr' : 'Noch nicht', j.text, 'halt'); sound('halt');
    const k = await d.press(...(misses < 2 ? [{ is: 'nochmal', label: 'Noch einmal', kind: 'go' }, { is: 'loesung', label: 'Lösung zeigen', kind: 'plain' }] as const : [{ is: 'loesung', label: 'Lösung zeigen', kind: 'go' }, { is: 'nochmal', label: 'Noch einmal', kind: 'plain' }] as const));
    d.board.track(null); d.board.set(spot(step));
    if (k === 'nochmal') { d.say(toMove(q.side)); continue; }
    for (let i = step * 2; i < need * 2 - 1; i++) { await wait(i === step * 2 ? 250 : 750); d.board.go(line[i]!, i % 2 ? 'hell' : 'gruen'); sound('zug'); }
    d.say('Die Lösung', lesson(it, start));
    await tail(d, it, spot(need - 1), line, need);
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
  for (let i = 0; i < it.task.need * 2 - 1; i++) { if (!open()) return; d.board.go(line[i]!, i % 2 ? 'hell' : 'gruen'); sound('zug'); await wait(900); }
  if (!open()) return;
  d.say(NAME[m], praise(achieves(start, line)).text);
  await d.press({ is: 'weiter', label: 'Jetzt du', kind: 'go' });
}
/** After the solution: go on, or see where it leads. */
async function tail(d: Desk, it: Item, _: Chess, line: string[], need: number): Promise<void> {
  const more = it.k === 'task' && it.task.kind === 'chance' ? line.slice(need * 2 - 1) : [], on = { is: 'weiter', label: 'Weiter', kind: 'go' } as const;
  if (more.length < 2 || !d.board.position || d.board.position.isEnd() || d.board.position.turn === quizOf(it).side) { await d.press(on); return; }
  if (await d.press(on, { is: 'mehr', label: 'Wie es weitergeht', kind: 'plain' }) === 'weiter') return;
  d.put([on], () => { stop = true; });
  let stop = false;
  for (const m of more) { if (stop) return; try { d.board.go(m); } catch { break; } sound('zug'); await wait(800); }
  if (!stop) await d.press(on);
}
export const meritOf = (pos: Chess, l: Line): string => merit(pos, l).text;
