import { after, ending, fenOf, keyOf, parseSan, read, START, uciOf, type Chess, type NormalMove } from '../core/chess.ts';
import { CHAPTERS, lessonById, type Place } from '../core/basics.ts';
import { CLASSICS } from '../core/classics.ts';
import { ENDINGS } from '../core/endings.ts';
import { GOOD, judge, points } from '../core/judge.ts';
import { based, basicFor, did, ended, known, learned, mixOf, next, openingLesson, partnerFor, placesOf, quizOf, recalled, runs, shaky, showed, TRIES, type Item } from '../core/plan.ts';
import { OPENINGS } from '../core/openings.ts';
import { readLine } from '../core/repertoire.ts';
import { SHORT } from '../core/scenes.ts';
import { tell } from '../core/tell.ts';
import type { App } from './app.ts';
import { alt, flaps, go, plain, track, wagons, wait, type Wagon } from './bits.ts';
import { sqOf } from './board.ts';
import { ask, example } from './ask.ts';
import { Desk } from './desk.ts';
import { h } from './dom.ts';
import { engines } from './engines.ts';
import { playOpening } from './game.ts';
import { end } from './round.ts';
import { solvedBoards } from './solved.ts';
import { addNote, newTune, playTune, sound } from './sound.ts';
import { because, colour, metIn, offer, toMove } from './words.ts';

const uciFrom = (pos: Chess, san: string): string => uciOf(pos, parseSan(pos, san) as NormalMove);

/**
 * One line of an opening: new moves with their reason, then all from memory, then a few moves of a real game from there.
 * What is known already is only asked. After some days it is asked again.
 */
export async function opening(app: App, id: string, line?: number): Promise<void> {
  const l = openingLesson(app.save, id, line), o = OPENINGS.find((x) => x.id === id)!;
  if (!l) { app.opening(id); return; }
  const d = new Desk(o.side), open = app.board(d.el, l.name, d.top, () => app.opening(id)), steps = readLine(o.lines[l.line]!.moves), nodes = new Map(l.nodes.map((n) => [n.path.length, n]));
  const label = (t: string): void => { d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, t)); };
  const last = Math.max(...nodes.keys()), knew = new Map<string, boolean>(), before = new Set(l.nodes.filter((n) => app.save.cards[`o:${n.id}`]).map((n) => n.id));
  for (const turn of l.fresh ? [1, 2] : [2]) {
    let pos = read(START);
    d.clear(); d.board.set(pos);
    label(turn === 1 ? 'Mit Hilfe' : 'Aus dem Kopf');
    if (turn === 1 || !l.fresh) { d.say(o.name, turn === 1 ? (l.met ? metIn(l.met) : o.plan[0]) : 'Spiel die Züge aus dem Kopf.'); await d.press({ is: 'los', label: 'Los', kind: 'go' }); if (!open()) return; }
    else { d.say('Noch einmal', 'Jetzt ohne Hilfe.'); await wait(900); }
    for (const [i, s] of steps.entries()) {
      if (i > last) break;
      const n = nodes.get(i);
      if (!n) { await wait(i ? 450 : 250); if (!open()) return; const m = uciFrom(pos, s.san); d.board.go(m); sound('zug'); pos = after(pos, m); continue; }
      const m = n.move, show = turn === 1 && !before.has(n.id);
      let miss = 0;
      if (show) { d.board.glow([sqOf(m.slice(0, 2)), sqOf(m.slice(2, 4))]); d.say(tell(pos, m), n.why, 'ruhe', o.side); } else d.say(toMove(o.side), '', 'ruhe', o.side);
      for (;;) {
        const x = await d.move(...(show ? [] : [{ is: 'zeig', label: 'Zug zeigen', kind: 'plain' } as const]));
        if (!open()) return;
        if ('uci' in x && x.uci === m) break;
        miss++;
        if ('uci' in x) d.board.shake(sqOf(x.uci.slice(0, 2)));
        if (!show) { d.board.glow([sqOf(m.slice(0, 2)), sqOf(m.slice(2, 4))]); d.say(tell(pos, m), n.why, 'ruhe', o.side); }
      }
      d.board.glow([]);
      const was = pos;
      d.board.go(m); if (turn === 2 && !miss) d.board.good(m); sound('zug'); pos = after(pos, m);
      if (!show) { d.say(tell(was, m), n.why, miss ? 'ruhe' : 'frei', miss ? o.side : 'gut'); if (!miss) sound('halb'); await wait(miss ? 500 : 900); if (!open()) return; }
      if (turn === 2) knew.set(n.id, miss === 0);
    }
  }
  const now = Date.now();
  let s = app.save;
  for (const n of l.nodes) s = learned(s, n, knew.get(n.id) ?? false, now);
  app.store(did(s, 'opening', now));
  const right = [...knew.values()].filter(Boolean).length, missed = knew.size - right, fresh = l.nodes.filter((n) => knew.get(n.id) && !before.has(n.id)).length, k = known(s, id), foe = partnerFor(s);
  const marks = l.nodes.map((n) => (knew.get(n.id) ? (before.has(n.id) ? 'da' : 'neu') : 'offen')), stops = track(marks);
  sound('station');
  // Every new stop is heard as it lights up.
  for (let i = 0; i < fresh; i++) setTimeout(() => { if (stops.isConnected) sound('halb'); }, 350 + i * 220);
  const top = [
    h('section', { class: 'result' }, h('h2', {}, l.name), stops, h('p', {}, [fresh ? `${fresh === 1 ? 'Ein Zug' : `${fresh} Züge`} dazugelernt.` : missed ? '' : 'Alle Züge gewusst.', missed ? `${missed === 1 ? 'Ein Zug kommt' : `${missed} Züge kommen`} morgen noch einmal.` : ''].filter(Boolean).join(' ')), h('p', { class: 'soft' }, `${o.name}: ${k.have} von ${k.of} Zügen.`)),
    h('section', {}, h('h2', {}, 'So geht es danach weiter'), h('ul', {}, o.plan.map((x) => h('li', {}, x))))];
  // A game that is still open goes first, there is only ever one.
  if (s.live) { end(app, ...top); return; }
  app.show('ergebnis', h('main', { class: 'end' }, ...top, h('div', { class: 'keys' }, go('Gleich damit spielen', () => playOpening(app, id, l.line), `${SHORT} Züge ab hier gegen ${foe.name}, etwa 4 Min.`), plain('Genug für jetzt', () => app.home()))));
}

/** Positions one after the other, with the carriages at the top right. Null when somebody has left. */
async function series(d: Desk, items: readonly (Item & { k: 'basic' })[], open: () => boolean): Promise<Wagon[] | null> {
  const marks: Wagon[] = items.map(() => 'offen'), label = (x: Node): void => d.top.lastElementChild!.replaceChildren(x);
  for (const [i, it] of items.entries()) {
    marks[i] = 'jetzt'; label(wagons(marks));
    await ask(d, it, (attempt) => { const good = attempt.right && !attempt.helped; marks[i] = good ? 'gut' : 'fehler'; if (good) addNote(); label(wagons(marks, undefined, i)); });
    if (!open()) return null;
  }
  return marks;
}
const itemOf = (place: Place, back: boolean): Item & { k: 'basic' } => ({ k: 'basic', id: `b:${place.lesson}`, lesson: lessonById(place.lesson)!, place, back });
/** `again` shows this page once more, after a look at one of the positions. Then `seen` is set. */
function tally(app: App, items: readonly Item[], marks: readonly Wagon[], note: string | null, again: () => void, seen: boolean): HTMLElement {
  const title = `${marks.filter((x) => x === 'gut').length} von ${marks.length}`;
  return h('section', { class: 'result' }, flaps(title, seen ? title : '', 'word'), h('p', {}, 'auf Anhieb gelöst'), solvedBoards(app, items, marks, again, seen), note ? h('p', {}, note) : null);
}

/**
 * A lesson of the basics: the idea with one example, then positions from real games to find it in. When it comes back it
 * starts with the positions, by then the idea has to come from memory. `more` are further ones right after it.
 */
export async function basic(app: App, id: string, more = false): Promise<void> {
  const l = lessonById(id)!, all = await app.places(), first = !more && !app.save.basics[id]?.done, { list, at } = placesOf(app.save, all, id, TRIES + +first), items = list.map((x) => itemOf(x, !first));
  const chapter = CHAPTERS.find((c) => c.lessons.includes(l))!, show = first ? items.shift() : undefined, d = new Desk(quizOf(show ?? items[0]!).side), open = app.board(d.el, l.name, d.top, () => app.chapter(chapter.id));
  newTune();
  if (show) { d.top.lastElementChild!.replaceChildren(h('b', {}, 'Beispiel')); await example(d, show, open); if (!open()) return; }
  const marks = await series(d, items, open); if (!marks) return;
  const good = marks.filter((x) => x === 'gut').length, enough = good >= items.length - 1, now = Date.now(), s = did(showed(based(app.save, id, good, items.length, at, now), list, now), 'basic', now), x = next(s, now), on = basicFor(s, now);
  app.store(s); playTune();
  const page = (seen = false): void => app.show('ergebnis', h('main', { class: 'end' }, tally(app, items, marks, enough ? null : 'Diese Lektion kommt bald noch einmal, mit anderen Stellungen.', () => page(true), seen),
    h('section', {}, h('h2', {}, l.name), h('ul', {}, l.rules.map((y) => h('li', {}, y)))),
    h('div', { class: 'keys' }, go(offer(s, x).start, () => app.do(x), because(s, x, now)), alt('Weiter üben', () => app.do({ do: 'basic', id, more: true })), on && on !== id && !(x.do === 'basic' && x.id === on) ? alt('Nächste Lektion', () => app.do({ do: 'basic', id: on })) : null, plain('Genug für jetzt', () => app.home()))));
  page();
}

/** Eight positions from all lessons of a chapter. What did not work is named afterwards, never before. */
export async function mixed(app: App, id: string): Promise<void> {
  const c = CHAPTERS.find((x) => x.id === id)!, list = mixOf(app.save, await app.places(), id, app.rng), items = list.map((x) => itemOf(x, true)), d = new Desk(quizOf(items[0]!).side), open = app.board(d.el, c.name, d.top, () => app.chapter(id));
  newTune();
  const marks = await series(d, items, open); if (!marks) return;
  const now = Date.now(), poor = c.lessons.filter((l) => list.some((p, i) => p.lesson === l.id && marks[i] !== 'gut')), s = did(showed(shaky(app.save, poor.map((l) => l.id), now), list, now), 'basic', now), x = next(s, now);
  app.store(s); playTune();
  const page = (seen = false): void => app.show('ergebnis', h('main', { class: 'end' }, tally(app, items, marks, null, () => page(true), seen),
    poor.length ? h('section', {}, h('h2', {}, 'Noch einmal ansehen'), h('div', { class: 'list' }, poor.map((l) => h('button', { class: 'row', onclick: () => app.do({ do: 'basic', id: l.id }) }, h('b', {}, l.name))))) : null,
    h('div', { class: 'keys' }, go(offer(s, x).start, () => app.do(x), because(s, x, now)), plain('Genug für jetzt', () => app.home()))));
  page();
}

/** An endgame against perfect defence. First on one's own, the rules come when they are needed. */
export async function endgame(app: App, id: string): Promise<void> {
  const e = ENDINGS.find((x) => x.id === id)!, n = app.save.endings[id]?.done ?? 0, start = read(e.starts[n % e.starts.length]!), side = start.turn, goal = e.goal === 'win' ? 'Gewinne diese Stellung.' : 'Halte remis.';
  const d = new Desk(side, { play: true }), open = app.board(d.el, e.name, d.top, () => app.endings()), hist = [start], seen = [keyOf(start)];
  d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, e.goal === 'win' ? 'Ziel: Sieg' : 'Ziel: Remis'));
  d.board.set(start);
  let slips = 0, own = 0, tip = 0, text = goal;
  for (;;) {
    const pos = hist.at(-1)!, over = ending(pos, seen);
    if (over || (e.goal === 'draw' && own >= 14)) break;
    d.say(own ? (pos.isCheck() ? 'Schach' : 'Du bist am Zug') : toMove(side), text);
    const x = await d.move({ is: 'regel', label: tip ? 'Nächste Regel' : 'Regel zeigen', kind: 'plain' });
    if (!open()) return;
    if ('key' in x) { text = e.rules[tip++ % e.rules.length]!; continue; }
    d.put([], () => undefined);
    d.board.go(x.uci); sound('zug');
    const next = after(pos, x.uci), stop = ending(next, [...seen, keyOf(next)]);
    let reply: { uci: string; cp: number } | undefined;
    try { reply = stop ? undefined : (await engines.lines(fenOf(next), 'depth 14'))[0]; } catch { d.say('Der Gegner fehlt noch', 'Er wird einmal aus dem Netz geladen. Danach geht alles offline.', 'halt'); return; }
    if (!open()) return;
    const mine = stop ? (stop === 'mate' ? 100 : 50) : 100 - points(reply!), lost = e.goal === 'win' ? mine < 80 : mine < 25;
    if (lost) {
      slips++; text = '';
      const why = e.goal === 'win' ? (stop === 'stalemate' ? 'Das ist patt, also remis.' : 'Damit ist es nur noch remis.') : 'Damit ist es verloren.';
      if (reply) { await wait(300); d.board.go(reply.uci, 'rot'); }
      d.say('Halt', `${why} ${e.rules[Math.min(slips - 1, e.rules.length - 1)]}`, 'halt'); sound('halt');
      await d.press({ is: 'zurueck', label: 'Zurücknehmen', kind: 'go' });
      if (!open()) return;
      d.clear(); d.board.back(pos);
      continue;
    }
    own++; text = '';
    hist.push(next); seen.push(keyOf(next));
    if (stop) break;
    // A pawn that has become a queen and stays on the board is won, the mate has its own exercise.
    if (e.goal === 'win' && x.uci.length === 5 && mine > 97 && id !== 'dame') { const p = after(next, reply!.uci); if (p.board.queen.intersect(p.board[side]).nonEmpty()) break; }
    await wait(350);
    if (!open()) return;
    d.board.go(reply!.uci); sound('zug');
    hist.push(after(next, reply!.uci)); seen.push(keyOf(hist.at(-1)!));
  }
  const clean = slips === 0 && tip === 0;
  app.store(did(ended(app.save, id, clean, Date.now()), 'ending', Date.now()));
  sound('station');
  d.say(e.goal === 'win' ? 'Gewonnen' : 'Remis gehalten', '', 'frei');
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  end(app, h('section', { class: 'result' }, flaps(e.goal === 'win' ? 'Gewonnen' : 'Gehalten', '', 'word'), h('p', {}, `${e.name}. ${clean ? 'Ohne Hilfe und ohne Fehler.' : slips ? (slips === 1 ? 'Mit einem Fehler, den du zurückgenommen hast.' : `Mit ${slips} Fehlern, die du zurückgenommen hast.`) : 'Mit Hilfe der Regeln.'}`)), h('section', {}, h('h2', {}, 'Darauf kommt es an'), h('ul', {}, e.rules.map((x) => h('li', {}, x)))), h('p', { class: 'soft' }, clean ? '' : 'Das Endspiel kommt bald noch einmal.'));
}

/** A famous game: find the moves that were played. Any good move is fine. */
export async function classic(app: App, id: string): Promise<void> {
  const c = CLASSICS.find((x) => x.id === id)!, me = c.players[c.side === 'white' ? 0 : 1], d = new Desk(c.side), open = app.board(d.el, c.name, d.top, () => app.classics());
  let pos = read(START), found = 0, of = 0;
  d.board.set(pos); d.say(`${c.players[0]} gegen ${c.players[1]}`, `${c.where[0]!.toUpperCase()}${c.where.slice(1)}. ${c.story}`);
  await d.press({ is: 'los', label: 'Los', kind: 'go' });
  if (!open()) return;
  const sans = c.moves.split(' ');
  d.say(' ');
  for (const [i, san] of sans.entries()) {
    const m = uciFrom(pos, san);
    if (i < c.from || pos.turn !== c.side) { await wait(i < c.from ? 330 : 600); if (!open()) return; d.board.go(m); sound(pos.board.occupied.has(sqOf(m.slice(2, 4))) ? 'schlag' : 'zug'); pos = after(pos, m); continue; }
    of++;
    d.say(toMove(c.side), `Was spielt ${me}?`, 'ruhe', c.side);
    const x = await d.move({ is: 'zeig', label: 'Zug zeigen', kind: 'plain' });
    if (!open()) return;
    const next = after(pos, m);
    if ('uci' in x && x.uci === m) { found++; d.board.go(m); d.board.good(m); sound('frei'); }
    else {
      let good = false;
      if ('uci' in x) { d.board.go(x.uci); sound('zug'); d.say(' '); good = await judge(pos, x.uci, engines).then((v) => v.loss < GOOD, () => false); if (!open()) return; await wait(350); d.clear(); d.board.back(pos); await wait(200); }
      if (good) found++;
      d.board.go(m, 'gruen'); sound('zug');
      d.say(tell(pos, m), `Das spielt ${me}.${'uci' in x ? (good ? ' Dein Zug ist genauso gut.' : ' Dein Zug ist schwächer.') : ''}`, good ? 'frei' : 'ruhe', good ? 'gut' : c.side);
      if (!next.isEnd()) { await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' }); if (!open()) return; }
      pos = next;
      continue;
    }
    const was = pos;
    pos = next;
    d.say(tell(was, m), `Das spielt auch ${me}.`, 'frei', 'gut');
    await wait(900);
    if (!open()) return;
  }
  sound('station');
  d.say(pos.isCheckmate() ? 'Matt' : 'Aufgegeben', '', 'frei');
  const old = app.save.classics[id];
  app.store(did({ ...app.save, classics: { ...app.save.classics, [id]: { found: Math.max(found, old?.found ?? 0), of } } }, 'classic', Date.now()));
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  end(app, h('section', { class: 'result' }, flaps(`${found} von ${of}`, '', 'word'), h('p', {}, 'Zügen gefunden')));
}

/**
 * The learned lines from memory, again and again from the first move. The opponent chooses the line, so every time the
 * position has to be recognised. A line with a mistake comes back in the same session until it is played without one.
 */
export async function drill(app: App, id?: string): Promise<void> {
  const list = runs(app.save, Date.now(), id);
  if (!list.length) { app.openings(); return; }
  const d = new Desk(list[0]!.opening.side), open = app.board(d.el, 'Durchspielen', d.top, () => (id ? app.opening(id) : app.openings())), marks: Wagon[] = list.map(() => 'offen'), queue = list.map((x, i) => ({ x, i, n: 0 })), first = new Map<string, boolean>();
  while (queue.length) {
    const it = queue.shift()!, { opening: o, line, nodes } = it.x, at = new Map(nodes.map((n) => [n.path.length, n])), last = Math.max(...at.keys()), start = read(START);
    marks[it.i] = 'jetzt'; d.top.lastElementChild!.replaceChildren(wagons(marks, `Linie ${it.i + 1} von ${list.length}`));
    d.clear();
    if (o.side === d.board.side && d.board.position) { d.board.back(start); await wait(320); } else { d.turn(o.side); d.board.set(start); }
    d.say(toMove('white'), it.n ? 'Diese Linie noch einmal.' : `Du hast ${colour(o.side)}.`, 'ruhe', 'white'); d.put([], () => undefined);
    let pos = start, slips = 0;
    for (const [i, s] of readLine(o.lines[line]!.moves).entries()) {
      if (i > last) break;
      const n = at.get(i);
      if (!n) { await wait(i ? 380 : 450); if (!open()) return; const m = uciFrom(pos, s.san); d.board.go(m); sound('zug'); pos = after(pos, m); continue; }
      let miss = 0;
      if (i) d.say('Was kommt jetzt?', '', 'ruhe', o.side);
      for (;;) {
        const y = await d.move({ is: 'zeig', label: 'Zug zeigen', kind: 'plain' });
        if (!open()) return;
        if ('uci' in y && y.uci === n.move) break;
        miss++;
        if ('uci' in y) d.board.shake(sqOf(y.uci.slice(0, 2)));
        d.board.glow([sqOf(n.move.slice(0, 2)), sqOf(n.move.slice(2, 4))]); d.say(tell(pos, n.move), n.why, 'ruhe', o.side);
      }
      d.board.glow([]);
      const was = pos;
      d.board.go(n.move); if (!miss) d.board.good(n.move); sound(miss ? 'zug' : 'halb'); pos = after(pos, n.move);
      d.say(tell(was, n.move), n.why, miss ? 'ruhe' : 'frei', miss ? o.side : 'gut'); d.put([], () => undefined);
      if (miss) slips++;
      if (!first.has(n.id)) { first.set(n.id, !miss); app.store(recalled(app.save, n, !miss, Date.now())); }
      await wait(i === last ? 700 : 420); if (!open()) return;
    }
    marks[it.i] = slips ? 'fehler' : 'gut'; d.top.lastElementChild!.replaceChildren(wagons(marks, undefined, it.i));
    if (slips && it.n < 3) queue.splice(Math.min(1, queue.length), 0, { ...it, n: it.n + 1 }); else sound('frei');
    await wait(450); if (!open()) return;
  }
  const s = did(app.save, 'opening', Date.now()), good = [...first.values()].filter(Boolean).length, x = next(s, Date.now());
  app.store(s); sound('station');
  app.show('ergebnis', h('main', { class: 'end' },
    h('section', { class: 'result' }, flaps(`${good} von ${first.size}`, '', 'word'), h('p', {}, 'auf Anhieb gewusst'), wagons(marks), h('p', {}, good < first.size ? 'Was gefehlt hat, kommt morgen wieder.' : 'Am meisten bringt es, wenn du sie erst an einem anderen Tag wiederholst.')),
    h('div', { class: 'keys' }, go(offer(s, x).start, () => app.do(x), because(s, x, Date.now())), alt('Noch einmal', () => app.do({ do: 'drill', ...(id ? { id } : {}) })), plain('Genug für jetzt', () => app.home()))));
}
