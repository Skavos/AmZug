import { HABIT, longest, sum, usual, type Tally } from '../core/aim.ts';
import { after, ending, fenOf, keyOf, other, parseSan, read, say, START, uciOf, type Chess, type NormalMove, type Role } from '../core/chess.ts';
import type { Line } from '../core/engines.ts';
import { HARD, pace, risk, tips } from '../core/care.ts';
import { answer, stationById } from '../core/foes.ts';
import { halt } from '../core/halt.ts';
import { GOOD, LOOK, kept as holds, merit, points, slip, suited } from '../core/judge.ts';
import { marks } from '../core/marks.ts';
import { bookOf, finished, gapOf, keep, kindNext, lead, leadKey, leadMove, lineNodes, moods, nextStation, ownOf, partnerFor, practiceStrength, reached, shortScore, sideNext, stopsOf } from '../core/plan.ts';
import { shown } from '../core/rating.ts';
import { evaluate, number, positions, review } from '../core/review.ts';
import { OPENINGS } from '../core/openings.ts';
import { nodeById, placeOf, readLine, sayNode } from '../core/repertoire.ts';
import { rng } from '../core/rng.ts';
import { kindOf, type Game, type Kind, type Live } from '../core/save.ts';
import { brief, course, pickScene, pieces, SHORT, stands } from '../core/scenes.ts';
import type { Task } from '../core/tasks.ts';
import { explain, several } from '../core/why.ts';
import type { App } from './app.ts';
import { bar, face, flaps, go, ICON, plain, stop, wagons, wait } from './bits.ts';
import { sqOf } from './board.ts';
import { curve } from './charts.ts';
import { Desk, type Key } from './desk.ts';
import { h, svg } from './dom.ts';
import { drawn } from './pieces.ts';
import { engines, later } from './engines.ts';
import { end } from './round.ts';
import { sound } from './sound.ts';
import { ask } from './ask.ts';
import { colour, COURSE, END, foeName, GAME, inMoves, result, tipKey } from './words.ts';

/** Before a game: against whom, and which kind. */
export function choose(app: App, id: string, rec: Kind = kindNext(app.save)): void {
  const s0 = app.save, x = stationById(id)!, side = sideNext(app.save), own = practiceStrength(app.save), known = lead(s0, side, Date.now()), mine = known?.opening.side ?? side;
  const begin = (k: Kind): void => {
    const l = { start: START, moves: [], side: k === 'practice' ? mine : side, times: [], foe: id, strength: k === 'rated' ? x.strength : own, rated: k === 'rated', seed: Math.floor(app.rng() * 2 ** 31), helped: 0, ...(k === 'practice' && known ? { lead: leadKey(known) } : {}) };
    if (k !== 'short') { app.store({ ...app.save, live: l }); app.do({ do: 'resume' }); return; }
    void app.scenes().then((all) => {
      const c = pickScene(all, app.save.practice.m, moods(app.save), app.save.games.flatMap((g) => (g.short ? [g.short.scene] : [])), app.rng);
      app.store({ ...app.save, live: { ...l, start: c.fen, side: read(c.fen).turn, short: { scene: c.id, from: c.from } } });
      app.do({ do: 'resume' });
    }, () => app.stuck());
  };
  const kind = (k: Kind, text: string, min: number): HTMLElement => h('button', { class: `row ${k === rec && !s0.live ? 'lit' : ''}`, disabled: s0.live !== null, onclick: () => begin(k) }, h('b', {}, GAME[k]), h('span', {}, text), h('em', {}, `${min} Min.`));
  app.show('partie', h('main', { class: 'page' }, bar('Partie', () => app.home()),
    h('section', { class: 'who' }, face(id), h('div', {}, h('h2', {}, x.name), h('p', {}, x.note))),
    s0.aim ? h('section', { class: 'aim' }, h('h2', {}, 'Dein Vorsatz'), h('p', {}, HABIT[s0.aim.cause].plan), h('p', { class: 'soft' }, `Gegen deinen häufigsten Fehler: ${HABIT[s0.aim.cause].name}.`)) : null,
    h('div', { class: 'list' },
      kind('short', `${SHORT} Züge aus der Mitte einer Partie. ${x.name} spielt mit Stärke ${own}, ${own < s0.rating.m - 40 ? 'etwas schwächer als du' : 'passend zu dir'}.`, 4),
      kind('practice', `Eine ganze Partie mit ${colour(mine)}, auch gegen Stärke ${own}. ${known ? `Geübte Eröffnung: ${known.opening.name}. ` : ''}Bei groben Fehlern kommt Halt, drei Tipps sind erlaubt.`, 15),
      kind('rated', `Mit ${colour(side)} gegen die feste Stärke ${x.strength}, ohne Hilfe. Zählt für Spielstärke und Strecke.`, 15)),
    // Until it has been seen a few times.
    s0.games.filter((g) => g.hard).length < 3 ? h('p', { class: 'soft' }, 'Mit Hilfe zeigt die Leiste am Rand nach jedem deiner Züge, wie du stehst. Bei „Nimm dir Zeit“ überlege ruhig eine halbe Minute, sonst reichen meist ein paar Sekunden.') : null,
    h('div', { class: 'keys' }, s0.live ? [h('p', {}, `Deine Partie gegen ${foeName(s0.live.foe)} läuft noch.`), go('Partie fortsetzen', () => app.do({ do: 'resume' }))] : go('Los', () => begin(rec), `${GAME[rec]}, etwa ${rec === 'short' ? 4 : 15} Min.`))));
}

/** A short game from where a line ends that was just learned. Using it at once is what carries it into real games. */
export function playOpening(app: App, id: string, line: number): void {
  const s = app.save, o = OPENINGS.find((x) => x.id === id)!, n = lineNodes(s, o, line).at(-1)!, foe = partnerFor(s);
  let pos = after(placeOf(n), n.move);
  // The answer that belongs to the line, so it is the player's move.
  const next = readLine(o.lines[line]!.moves)[n.path.length + 1], m = next && parseSan(pos, next.san);
  if (m) pos = after(pos, uciOf(pos, m as NormalMove));
  const begin = (from: number): void => {
    app.store({ ...app.save, live: { start: fenOf(pos), moves: [], side: o.side, times: [], foe: foe.id, strength: practiceStrength(s), rated: false, seed: Math.floor(app.rng() * 2 ** 31), helped: 0, short: { scene: `o:${id}`, from } } });
    app.do({ do: 'resume' });
  };
  void engines.lines(fenOf(pos), LOOK).then((x) => begin(Math.round(pos.turn === o.side ? points(x[0]!) : 100 - points(x[0]!))), () => begin(50));
}

/**
 * A short game from where a solved task ends. What was just won has to be turned into something, against somebody who
 * defends. The first position that is neither level nor decided is taken.
 */
export async function playOn(app: App, tasks: readonly Task[]): Promise<void> {
  const s = app.save, foe = partnerFor(s);
  let best: { pos: Chess; id: string; from: number; off: number } | null = null;
  for (const t of tasks) {
    const pos = t.line.slice(0, t.need * 2).reduce((p, m) => after(p, m), read(t.fen));
    const from = await engines.lines(fenOf(pos), LOOK).then((x) => Math.round(100 - points(x[0]!)), () => 75), off = Math.max(0, 62 - from, from - 95);
    if (!best || off < best.off) best = { pos, id: t.id, from, off };
    if (!off) break;
  }
  if (!best) { app.home(); return; }
  app.store({ ...app.save, live: { start: fenOf(best.pos), moves: [], side: other(best.pos.turn), times: [], foe: foe.id, strength: practiceStrength(s), rated: false, seed: Math.floor(app.rng() * 2 ** 31), helped: 0, short: { scene: `t:${best.id}`, from: best.from } } });
  app.do({ do: 'resume' });
}
/** Tasks that can be played on: something was won, and it is not over. */
export const playable = (tasks: readonly Task[]): Task[] => tasks.filter((t) => t.kind === 'chance' && !t.line.slice(0, t.need * 2).reduce((p, m) => after(p, m), read(t.fen)).isEnd() && !['mate', 'backRank', 'smothered'].includes(t.motif ?? ''));

/** How long the look for hard positions may hold up the opponent's move. Later it would pop up while one is thinking. */
const PATIENCE = 1600;
/** Plays the running game to its end. Every move is stored, so nothing is lost when the app closes. */
export async function play(app: App): Promise<void> {
  const l0 = app.save.live!, foe = stationById(l0.foe)!, d = new Desk(l0.side, !l0.rated), hist: Chess[] = positions(l0);
  const seen = hist.map(keyOf), look = new Map<number, Promise<Line | null>>();
  const open = app.board(d.el, foe.name, d.top, () => app.home());
  d.top.querySelector('h1')!.before(face(foe.id));
  /** Own moves played. A short game shows how many are left, so its end is no surprise. */
  const own = (): number => live().moves.filter((_, i) => hist[i]!.turn === l0.side).length;
  const label = (): void => { const n = own(); d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, `Stärke ${l0.strength}`), live().short ? wagons(Array.from({ length: SHORT }, (_, i) => (i < n ? 'gut' : i === n ? 'jetzt' : 'offen')), `${n} von ${SHORT} Zügen`) : h('span', { class: 'soft' }, GAME[kindOf(l0)])); };
  /** What the engine thinks of position `n`. Asked ahead, so nobody waits for it. */
  const eye = (n: number, pos = hist[n]!): Promise<Line | null> => {
    let p = look.get(n);
    if (!p) { p = pos.isEnd() ? Promise.resolve(null) : later.lines(fenOf(pos), LOOK).then((x) => x[0] ?? null, () => null); look.set(n, p); }
    return p;
  };
  /** Whether the opponent's last move was a serious mistake, while it still mattered. */
  const gift = async (n: number): Promise<boolean> => {
    if (!n) return false;
    const [a, b] = await Promise.all([eye(n - 1), eye(n)]), was = a ? 100 - points(a) : null;
    return was !== null && b !== null && was < 88 && points(b) - was >= slip(app.save.rating.m);
  };
  const live = (): Live => app.save.live!;
  /** Positions in which thinking is worth it. Looked for while the opponent still seems to think. In a rated game it is only written down. */
  const weigh = async (n: number, pos: Chess): Promise<void> => {
    const e = l0.rated ? later : engines, best = await eye(n, pos), x = best && await risk([...hist.slice(0, n), pos].slice(-8), app.save.rating.m, e, best).catch(() => 0);
    if (x && x >= HARD && app.save.live?.seed === l0.seed && !live().hard?.includes(n)) app.store({ ...app.save, live: { ...live(), hard: [...(live().hard ?? []), n] } });
  };
  /** The bar at the edge changes with the own moves only. A mistake of the opponent is for the player to find. */
  let level = l0.short?.from ?? 50;
  const stand = (to: number, sure = true): void => { d.stand(to); if (sure) level = to; };
  d.stand(level);
  const put = (uci: string, seconds?: number): void => {
    const x = live();
    hist.push(after(hist.at(-1)!, uci)); seen.push(keyOf(hist.at(-1)!));
    app.store({ ...app.save, live: { ...x, moves: [...x.moves, uci], times: seconds === undefined ? x.times : [...x.times, Math.round(seconds * 10) / 10] } }); label();
  };
  /** The last move of the opponent and what the pieces on the board say. At the very start the plan stands there instead. */
  const words = (n: number): string => (n > 1 ? [`${foe.name}: ${say(hist[n - 1]!, live().moves[n - 1]!)}.`, pieces(hist[n]!, l0.side)].join(' ').trim() : app.save.aim && !l0.short ? `Dein Vorsatz: ${HABIT[app.save.aim.cause].plan}` : n ? `${foe.name}: ${say(hist[n - 1]!, live().moves[n - 1]!)}.` : '');
  /** The first time it says why, later what to do with the time. */
  const careful = (n: number): string => `${foe.name}: ${say(hist[n - 1]!, live().moves[n - 1]!)}. ${app.save.games.some((g) => g.hard?.length) || live().hard?.[0] !== n ? `Was macht ${foe.name} nach deinem Zug?` : 'An solchen Stellen macht fast jeder Zweite einen groben Fehler.'}`;
  label();
  d.board.set(hist.at(-1)!); d.board.track(live().moves.at(-1) ?? null);
  const past = hist.length - (hist.at(-1)!.turn === l0.side ? 2 : 1);
  if (!l0.rated && past > 0) void holds(hist[past]!, later).then((x) => { if (hist.length - 1 <= past + 1) stand(x.points); }, () => undefined);
  const lesson = l0.short?.scene.startsWith('o:') ? OPENINGS.find((o) => o.id === l0.short!.scene.slice(2)) : undefined, first = hist[0]!.turn === l0.side ? 0 : 1;
  const start = lesson ? { head: lesson.name, text: lesson.plan[2] } : l0.short?.scene.startsWith('t:') ? { head: 'Spiel weiter', text: `${pieces(hist[0]!, l0.side) || 'Beide haben gleich viel.'} ${l0.short.from >= 60 ? 'Behalte den Vorteil.' : 'Mach mehr daraus.'}` } : l0.short && brief({ id: '', mood: l0.short.from >= 60 ? 'vorn' : l0.short.from <= 40 ? 'hinten' : 'gleich', level: 0, from: l0.short.from, fen: l0.start });
  let over: { score: number; end: string } | null = null;
  /** The last move that was taken back, and what it would have cost. */
  const rescue: { n: number; costs: Role | null } = { n: -1, costs: null };
  const decided = (): typeof over => { const e = ending(hist.at(-1)!, seen); return e ? { score: e === 'mate' ? (hist.at(-1)!.turn === l0.side ? 0 : 1) : 0.5, end: e } : null; };

  /** The move of the learned opening, when another one was played. Said once, without stopping the game. */
  let plan = '';
  /** The own move just made use of a mistake, and that still stands there. */
  let praise = false;
  /** Where the bell has already rung for a hard position. */
  const rung = new Set<number>();
  while (!(over ??= decided())) {
    const pos = hist.at(-1)!, n = hist.length - 1;
    if (live().short && pos.turn === l0.side && own() >= SHORT) {
      const to = await eye(n).then((e) => (e ? points(e) : null)), from = live().short!.from;
      if (!open()) return;
      const how = to === null ? null : course(from, to);
      d.say(how ? COURSE[how] : `${SHORT} Züge gespielt`, to === null ? '' : `Am Anfang standest du ${stands(from)}, jetzt ${stands(to)}.`, how === 'schlechter' ? 'ruhe' : 'frei'); sound(how === 'schlechter' ? 'halb' : 'frei');
      if (await d.press({ is: 'fertig', label: 'Zum Ergebnis', kind: 'go' }, { is: 'weiter', label: 'Zu Ende spielen', kind: 'plain' }) === 'fertig') { over = { score: to === null ? 0.5 : shortScore(from, to), end: 'short' }; break; }
      if (!open()) return;
      const { short: _, ...rest } = live(); app.store({ ...app.save, live: rest }); label();
    }
    if (pos.turn !== l0.side) {
      if (!praise) d.say(`${foe.name} denkt nach`);
      d.put([], () => undefined);
      const t = performance.now(), least = praise ? 1900 : 650;
      praise = false;
      let uci: string;
      try { uci = leadMove(app.save, live()) ?? await answer({ strength: l0.strength, habit: foe.habit, steer: true }, hist.slice(-8), engines, rng(l0.seed + n), n); }
      catch { d.say('Der Gegner fehlt noch', 'Er wird einmal aus dem Netz geladen. Danach geht alles offline.', 'halt'); await d.press({ is: 'neu', label: 'Noch einmal', kind: 'go' }); if (!open()) return; continue; }
      const ready = weigh(n + 1, after(pos, uci)), rest = wait(Math.max(0, least - (performance.now() - t)));
      await Promise.all([rest, l0.rated ? null : Promise.race([ready, new Promise((ok) => setTimeout(ok, PATIENCE))])]);
      if (!open()) return;
      const hit = pos.board.occupied.has(sqOf(uci.slice(2, 4)));
      d.board.go(uci); sound(hit ? 'schlag' : 'zug'); put(uci); void eye(n + 1);
      continue;
    }
    void eye(n);
    // Something taken back after Halt is worth the time as well.
    const slow = !l0.rated && n > 0 && (live().hard?.includes(n) || rescue.n === n);
    if (start && n === first) d.say(start.head, `${start.text} ${colour(l0.side)} ist am Zug.`);
    else d.say(pos.isCheck() ? 'Schach' : slow ? 'Nimm dir Zeit' : 'Du bist am Zug', plan ? `Hier war ${plan} geplant.` : slow ? careful(n) : words(n), slow && !pos.isCheck() ? 'zeit' : 'ruhe');
    // Heard once at each place, not again after taking something back.
    if (slow && !rung.has(n)) { rung.add(n); if (rescue.n !== n) sound('zeit'); }
    plan = '';
    const t = performance.now(), tip = tips(live().tips, n), keys: Key<'tipp' | 'zeig' | 'mehr'>[] = [...(l0.rated ? [] : [{ is: 'tipp', label: tipKey(tip), kind: 'plain', off: !tip.free && !tip.left }] as const), { is: 'mehr', label: 'Beenden', kind: 'plain' }];
    let x = await d.move(...keys);
    if (!open()) return;
    if ('key' in x && x.key === 'tipp') {
      d.say('Du bist am Zug', 'Moment.');
      const a = await suited(hist, app.save.rating.m, engines, await eye(n) ?? undefined).catch(() => null);
      if (!open()) return;
      // Only what was really given is counted.
      if (a && !tip.free) app.store({ ...app.save, live: { ...live(), helped: live().helped + 1, tips: [...(live().tips ?? []), n] } });
      if (a) { d.board.glow([sqOf(a.uci.slice(0, 2))]); d.say('Du bist am Zug', 'Diese Figur hat einen guten Zug.'); }
      x = await d.move({ is: 'zeig', label: 'Zug zeigen', kind: 'plain' }, { is: 'mehr', label: 'Beenden', kind: 'plain' });
      if (!open()) return;
      if ('key' in x && x.key === 'zeig' && a) { const why = merit(pos, a.line); d.board.track(a.uci, 'gruen'); d.say(say(pos, a.uci), why.text); x = await d.move({ is: 'mehr', label: 'Beenden', kind: 'plain' }); if (!open()) return; }
      d.board.glow([]);
    }
    if ('key' in x) { over = await leave(d, foe.name, async () => { const e = await eye(n); return n > 50 && e !== null && Math.abs(points(e) - 50) < 9; }); if (!open()) return; d.board.track(live().moves.at(-1) ?? null); continue; }
    const uci = x.uci, seconds = (performance.now() - t) / 1000, hit = pos.board.occupied.has(sqOf(uci.slice(2, 4)));
    let kept = false, line: string[] | null = null;
    d.board.go(uci); sound(hit ? 'schlag' : 'zug'); d.put([], () => undefined);
    if (!l0.rated) {
      d.say(' ');
      const seenIt = await halt(hist, uci, app.save.rating.m, engines, await eye(n) ?? undefined).catch(() => null), stopIt = seenIt?.stop;
      if (!open()) return;
      kept = seenIt !== null && seenIt.loss < slip(app.save.rating.m);
      if (seenIt && seenIt.loss < GOOD) line = seenIt.line;
      if (seenIt) stand(seenIt.after, !stopIt);
      if (stopIt) {
        d.say('Halt', `Siehst du, was ${foe.name} jetzt hat?`, 'halt'); sound('halt');
        app.store({ ...app.save, live: { ...live(), helped: live().helped + 1 } });
        if (stopIt.teach) app.store(keep(app.save, ownOf(hist, uci, live().moves.at(-1) ?? null, { better: stopIt.advice.uci, good: stopIt.advice.good, findable: stopIt.advice.findable }, stopIt.said, stopIt.gain, app.save, foe.id, Date.now()), Date.now()));
        let k = await d.press({ is: 'zurueck', label: 'Zurücknehmen', kind: 'go' }, { is: 'zeigen', label: 'Antwort zeigen', kind: 'alt' }, { is: 'trotzdem', label: 'Trotzdem spielen', kind: 'plain' });
        if (!open()) return;
        if (k === 'zeigen') { d.board.go(stopIt.reply, 'rot'); d.board.mark(marks(stopIt.said.about ?? [], d.board.position!, other(l0.side)), 'rot'); sound('schlag'); d.say('Halt', stopIt.text, 'halt'); k = await d.press({ is: 'zurueck', label: 'Zurücknehmen', kind: 'go' }, { is: 'trotzdem', label: 'Trotzdem spielen', kind: 'plain' }); if (!open()) return; }
        if (k === 'zurueck') {
          if (rescue.n !== n) { rescue.n = n; rescue.costs = stopIt.said.costs ?? null; app.store({ ...app.save, live: { ...live(), halts: [...(live().halts ?? []), { n, cause: stopIt.said.cause ?? 'other' }] } }); }
          d.stand(level); d.board.set(pos); d.board.track(live().moves.at(-1) ?? null); continue;
        }
        // Played all the same: then it is among the moves and counts there.
        if (rescue.n === n) app.store({ ...app.save, live: { ...live(), halts: live().halts!.slice(0, -1) } });
        rescue.n = -1;
        level = seenIt!.after; d.board.set(after(pos, uci)); d.board.track(uci);
      }
    }
    // Only kept when the move played instead gives nothing serious away either.
    if (rescue.n === n && rescue.costs && kept) app.store({ ...app.save, live: { ...live(), saved: [...(live().saved ?? []), rescue.costs] } });
    if (kept && line && await gift(n)) {
      const why = explain(pos, line);
      if (!open()) return;
      if (why.text) { praise = true; d.board.good(uci); d.board.mark(marks(why.about!, d.board.position!, l0.side)); d.say('Gut gesehen', why.text, 'frei'); sound('halb'); }
    }
    const known = !l0.rated && !bookOf(app.save, live())?.missed;
    put(uci, seconds); void eye(n + 1);
    if (known) { const miss = bookOf(app.save, live())?.missed; if (miss) plan = sayNode(nodeById(miss.id)!); }
  }
  await close(app, d, hist, look, over, open);
}
async function leave(d: Desk, name: string, level: () => Promise<boolean>): Promise<{ score: number; end: string } | null> {
  d.say('Partie beenden?', 'Du kannst sie auch später fortsetzen, sie bleibt gespeichert.');
  const k = await d.press({ is: 'nein', label: 'Weiterspielen', kind: 'go' }, { is: 'remis', label: 'Remis anbieten', kind: 'alt' }, { is: 'auf', label: 'Aufgeben', kind: 'plain' });
  if (k === 'auf') return { score: 0, end: 'resign' };
  if (k === 'nein') return null;
  if (await level()) return { score: 0.5, end: 'draw' };
  d.say('Kein Remis', `${name} spielt weiter.`); await wait(1300);
  return null;
}

async function close(app: App, d: Desk, hist: Chess[], look: Map<number, Promise<Line | null>>, over: { score: number; end: string }, open: () => boolean): Promise<void> {
  const l = app.save.live!, now = Date.now(), old = app.save;
  sound(over.score === 1 ? 'station' : 'halb');
  const word = over.end === 'short' ? 'Kurzpartie' : result(over.score);
  d.say(word, `${END[over.end]}.`, over.score === 1 ? 'frei' : 'ruhe');
  d.put([], () => undefined);
  if (over.end !== 'short') await wait(900);
  let accuracy: { loss: number; moves: number } | null = null, line: number[] | undefined, stops: Game['stops'], tally: Tally | undefined;
  if (hist.length > 8) try {
    const have = await Promise.all(hist.map((_, i) => look.get(i) ?? Promise.resolve(undefined)));
    d.say(word, 'Deine Züge werden geprüft.', over.score === 1 ? 'frei' : 'ruhe');
    const values = await evaluate(hist, engines, have), rv = await review(l, app.save.rating.m, engines, values);
    accuracy = rv.accuracy; line = rv.curve; tally = rv.tally; stops = stopsOf(app.save, hist, l, rv, now);
  } catch { /* Without the engine there is no look back, the result counts all the same. */ }
  app.store(finished(app.save, { ...over, accuracy, ...(line ? { curve: line } : {}), ...(stops ? { stops } : {}), ...(tally ? { tally } : {}) }, now));
  if (open()) told(app, old);
}

/** One finding: what, how much, and how much it usually is. The tick says that it was better than usual. */
const row = (what: string, much: string, note = '', better = false): HTMLElement => h('li', {}, h('b', {}, what), note ? h('small', {}, drawn(note)) : null, h('em', {}, better ? svg(ICON.check, 'tick') : null, much));
/**
 * What the game showed besides its result. Whoever loses because of something else still sees here that the plan worked.
 * Compared with the own earlier games only, for as many moves as this one had.
 */
function summary(old: App['save'], g: Game): HTMLElement | null {
  const t = g.tally;
  if (!t || t.own < 6) return null;
  const about = (x: number): string => { const n = Math.round(x); return n < 1 ? 'Sonst selten.' : `Sonst etwa ${n} bei gleich vielen Zügen.`; };
  const all = sum(t), often = usual(old.games, t.own), a = old.aim, n = a ? t.slips[a.cause] ?? 0 : 0, was = a ? a.before * t.own : 0, best = longest(old.games), rows: HTMLElement[] = [];
  if (a) rows.push(row(HABIT[a.cause].name, String(n), `Dein Vorsatz. ${about(was)}`, was >= 0.8 && n < was - 0.5));
  if (g.saved?.length) rows.push(row('Nach Halt gerettet', several(g.saved, NAMED).replace(/ und (?=[^,]*$)/, ', ')));
  const b = g.book, gap = gapOf(old, g), far = Math.max(0, ...old.games.map((x) => x.book?.right ?? 0)), slow = pace(g);
  if (b) rows.push(row('Eröffnung gewusst', `${b.right} von ${b.right + (b.missed ? 1 : 0)}`, b.missed ? `Im ${b.missed.n}. Zug war ${sayNode(nodeById(b.missed.id)!)} geplant.` : gap ? `Danach neu für dich: ${gap.opening.name}.` : far >= 2 && b.right > far ? `Dein bester Wert, bisher ${far}.` : '', !b.missed && far >= 2 && b.right > far));
  if (t.given) rows.push(row('Fehler des Gegners genutzt', `${t.taken} von ${t.given}`));
  if (slow) rows.push(row('Zeit an heiklen Stellen', `${slow.hard} Sek.`, `${slow.places} Stellen. Sonst ${slow.other} Sek. je Zug.`));
  rows.push(row('Eigene grobe Fehler', String(all), often === null ? (g.back ? `Davon ${g.back === 1 ? 'einer' : g.back} zurückgenommen.` : '') : about(often), often !== null && often >= 0.8 && all < often - 0.5));
  if (best >= 10 && t.clean > best) rows.push(row('Züge nacheinander ohne groben Fehler', String(t.clean), `Dein bester Wert, bisher ${best}.`, true));
  return h('section', {}, h('h2', {}, 'Deine Züge'), h('ul', { class: 'sums' }, rows));
}
const NAMED: Record<Role, string> = { pawn: 'Bauer', knight: 'Springer', bishop: 'Läufer', rook: 'Turm', queen: 'Dame', king: 'König' };

/** After a game: the result, what it changed, and how it went. */
export function told(app: App, old: App['save']): void {
  const s = app.save, g = s.games.at(-1)!, a = shown(old.rating), b = shown(s.rating), won = reached(s) > reached(old), next = nextStation(s);
  const p = g.short, how = p?.to !== undefined && g.end === 'short' ? COURSE[course(p.from, p.to)] : g.end === 'short' ? 'Gespielt' : result(g.score);
  const kids: (HTMLElement | null)[] = [
    h('section', { class: 'result' }, flaps(how, '', 'word'), h('p', {}, g.end === 'short' && p?.to !== undefined ? `Kurzpartie gegen ${foeName(g.foe)}. Am Anfang standest du ${stands(p.from)}, am Ende ${stands(p.to)}.` : `gegen ${foeName(g.foe)} in ${inMoves(Math.ceil(g.moves.length / 2))}. ${END[g.end]}.`)),
    won ? h('section', { class: 'reach' }, h('h2', {}, `Station ${foeName(g.foe)} erreicht`), h('div', { class: 'strip' }, stop(stationById(g.foe)!, 'hinter'), next ? stop(next, 'naechste') : null)) : null,
    g.rated ? h('section', { class: 'power' }, h('h2', {}, 'Spielstärke'), h('div', {}, flaps(String(b.value), String(a.value)), b.value > a.value ? h('b', { class: 'num' }, `+${b.value - a.value}`) : null)) : null,
    summary(old, g),
    g.curve ? h('section', {}, h('h2', {}, 'Verlauf'), curve(g)) : null,
  ];
  if (g.stops?.length) app.show('ergebnis', h('main', { class: 'end' }, ...kids, h('div', { class: 'keys' }, go('Rückblick', () => void again(app), `${g.stops.length === 1 ? 'Eine Stelle' : `${g.stops.length} Stellen`} zum Nachspielen`), plain('Genug für jetzt', () => app.home()))));
  else end(app, ...kids, h('p', {}, g.moves.length > 16 ? 'Diesmal gibt es nichts nachzuspielen.' : ''));
}

/** The places of the last game that are worth it, to be solved and not only read. */
export async function again(app: App): Promise<void> {
  const g = app.save.games.at(-1)!, stops = g.stops ?? [], d = new Desk(g.side), open = app.board(d.el, 'Rückblick', d.top);
  for (const [i, x] of stops.entries()) {
    d.top.lastElementChild!.replaceChildren(h('b', {}, `Zug ${number(x.ply)}`), h('span', { class: 'soft' }, x.turning ? 'hier kippte die Partie' : `Stelle ${i + 1} von ${stops.length}`));
    await ask(d, { k: 'own', id: '', own: x.own, back: false });
    if (!open()) return;
  }
  app.store({ ...app.save, games: app.save.games.map((y) => (y === app.save.games.at(-1) ? { ...y, looked: true } : y)) });
  const from = stops.find((x) => x.turning) ?? stops[0];
  end(app, h('section', { class: 'result' }, h('h2', {}, 'Rückblick fertig'), h('p', {}, `${stops.length === 1 ? 'Die Stelle kommt' : 'Die Stellen kommen'} morgen in deiner Runde wieder.`)),
    from ? h('section', {}, h('button', { class: 'row', onclick: () => {
      const n = from.ply, { start, moves: m, side, foe, strength } = g;
      app.store({ ...app.save, live: { start, moves: m.slice(0, n), side, times: g.times.slice(0, Math.floor(n / 2)), foe, strength, rated: false, seed: Math.floor(app.rng() * 2 ** 31), helped: 0 } });
      void play(app);
    } }, h('b', {}, `Ab Zug ${number(from.ply)} noch einmal spielen`), h('span', {}, 'Als Übungspartie, mit deinem besseren Zug.'))) : null);
}
