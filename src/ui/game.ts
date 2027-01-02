import { HABIT, longest, sum, usual, type Tally } from '../core/aim.ts';
import { after, ending, fenOf, keyOf, other, parseSan, read, START, uciOf, type Chess, type Color, type NormalMove, type Role } from '../core/chess.ts';
import type { Line } from '../core/engines.ts';
import { HARD, pace, risk } from '../core/care.ts';
import { answer, stationById } from '../core/foes.ts';
import { halt } from '../core/halt.ts';
import { GOOD, LOOK, kept as holds, points, slip } from '../core/judge.ts';
import { marks } from '../core/marks.ts';
import { bookOf, finished, gapOf, keep, kindNext, lead, leadKey, leadMove, leadOf, lineNodes, moods, nextStation, ownOf, partnerFor, practiceStrength, reached, shortScore, sideNext, stopsOf } from '../core/plan.ts';
import { shown } from '../core/rating.ts';
import { evaluate, number, positions, review } from '../core/review.ts';
import { OPENINGS } from '../core/openings.ts';
import { nodeById, placeOf, readLine, sayNode } from '../core/repertoire.ts';
import { rng } from '../core/rng.ts';
import { kindOf, type Game, type Kind, type Live } from '../core/save.ts';
import { brief, briefOwn, course, pickScene, pieces, SHORT, stands } from '../core/scenes.ts';
import { refutation } from '../core/steps.ts';
import { CALLED, entry, story } from '../core/story.ts';
import type { Task } from '../core/tasks.ts';
import { tell } from '../core/tell.ts';
import { explain, several } from '../core/why.ts';
import type { App } from './app.ts';
import { alt, face, flaps, go, head, ICON, plain, stop, wagons, wait } from './bits.ts';
import { sqOf } from './board.ts';
import { curve } from './charts.ts';
import { Desk } from './desk.ts';
import { h, svg } from './dom.ts';
import { nextCard } from './next.ts';
import { drawn } from './pieces.ts';
import { engines, later } from './engines.ts';
import { end } from './round.ts';
import { sound } from './sound.ts';
import { ask } from './ask.ts';
import { colour, COURSE, END, foeName, GAME, inMoves, result } from './words.ts';

/** What a game against `id` would be like now: who sits there, which side one has, how strong and what comes on the board. */
function setup(app: App, id: string): { foe: string; side: Color; strength: number; about: string; more: string; minutes: number; live: Partial<Live> }[] {
  const s = app.save, now = Date.now(), side = sideNext(s), own = practiceStrength(s), known = lead(s, side, now), past = leadOf(s, now), mine = known?.opening.side ?? side, x = stationById(id)!;
  return [
    { foe: id, side: mine, strength: own, about: 'Mit Hilfe bei groben Fehlern', more: known ? `Ihr spielt ${known.opening.name}.` : '', minutes: 15, live: known ? { lead: leadKey(known) } : {} },
    { foe: id, side, strength: x.strength, about: 'Ohne Hilfe, zählt für deine Spielstärke', more: '', minutes: 15, live: { rated: true } },
    // A lead of one's own that was not enough comes before any position of other people.
    past ? { foe: past.foe, side: past.side, strength: own, about: `${SHORT} Züge aus deiner Partie gegen ${foeName(past.foe)}`, more: `Du stehst ${stands(past.from)}.`, minutes: 4, live: { start: past.fen, short: { scene: 'g:', from: past.from, was: { foe: past.foe, score: past.score } } } }
      : { foe: id, side, strength: own, about: `${SHORT} Züge aus der Mitte einer Partie`, more: '', minutes: 4, live: {} },
  ];
}
const KINDS: readonly Kind[] = ['practice', 'rated', 'short'];
/** Starts a game at once. A running one goes on instead, there is never more than one. */
export function begin(app: App, id: string, kind: Kind): void {
  if (app.save.live) { app.do({ do: 'resume' }); return; }
  const x = setup(app, id)[KINDS.indexOf(kind)]!, open = app.current();
  const start = (more: Partial<Live>): void => { app.store({ ...app.save, live: { start: START, moves: [], side: x.side, times: [], foe: x.foe, strength: x.strength, rated: false, seed: Math.floor(app.rng() * 2 ** 31), helped: 0, ...x.live, ...more } }); app.do({ do: 'resume' }); };
  if (kind !== 'short' || x.live.short) { start({}); return; }
  void app.scenes().then((all) => {
    if (!open() || app.save.live) return;
    const c = pickScene(all, app.save.practice.m, moods(app.save), app.save.games.flatMap((g) => (g.short ? [g.short.scene] : [])), app.rng);
    start({ start: c.fen, side: read(c.fen).turn, short: { scene: c.id, from: c.from } });
  }, () => { if (open()) app.stuck(); });
}
/** The page for games: who, which kind, one key. A running game goes first, then there is nothing to choose. */
export function choose(app: App, id: string, rec: Kind = kindNext(app.save)): void {
  const s = app.save, all = setup(app, id), card = h('section', { class: 'card start' }), facts = h('div', { class: 'main' }), who = h('button', { class: 'who to', onclick: () => app.line() });
  let now = rec;
  const rows = KINDS.map((k, i) => h('button', { class: 'kind', role: 'radio', onclick: () => { now = k; paint(); } }, h('b', {}, GAME[k]), h('span', {}, all[i]!.about), svg(ICON.check, 'tick')));
  const paint = (): void => {
    const x = all[KINDS.indexOf(now)]!, f = stationById(x.foe)!;
    who.setAttribute('aria-label', `${f.name}. Anderen Gegner wählen`);
    who.replaceChildren(face(f.id), h('b', {}, f.name), h('span', {}, f.note));
    rows.forEach((r, i) => r.setAttribute('aria-checked', String(KINDS[i] === now)));
    // Where the position is only drawn at the start, so is the side.
    facts.replaceChildren(h('p', {}, `${now === 'short' && !x.live.short ? '' : `${colour(x.side)}, `}Stärke ${x.strength}, etwa ${x.minutes}\u00a0Min. ${x.more}`.trim()), go('Starten', () => begin(app, id, now)));
  };
  if (!s.live) { paint(); card.append(who, h('div', { class: 'kinds', role: 'radiogroup', 'aria-label': 'Art der Partie' }, rows), facts); }
  app.show('partie', h('main', { class: 'page root' }, head('Partie'), s.live ? nextCard(app, { do: 'resume' }) : card,
    s.aim ? h('section', {}, h('h2', {}, 'Dein Vorsatz'), h('div', { class: 'card aim' }, h('p', {}, HABIT[s.aim.cause].plan), h('small', {}, `Gegen deinen häufigsten Fehler: ${HABIT[s.aim.cause].name}.`))) : null));
}

/** A short game from where a line ends that was just learned. Using it at once is what carries it into real games. */
export function playOpening(app: App, id: string, line: number): void {
  const open = app.current(), s = app.save, o = OPENINGS.find((x) => x.id === id)!, n = lineNodes(s, o, line).at(-1)!, foe = partnerFor(s);
  let pos = after(placeOf(n), n.move);
  // The answer that belongs to the line, so it is the player's move.
  const next = readLine(o.lines[line]!.moves)[n.path.length + 1], m = next && parseSan(pos, next.san);
  if (m) pos = after(pos, uciOf(pos, m as NormalMove));
  const begin = (from: number): void => {
    if (!open() || app.save.live) return;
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
  const open = app.current(), s = app.save, foe = partnerFor(s);
  let best: { pos: Chess; id: string; from: number; off: number } | null = null;
  for (const t of tasks) {
    const pos = t.line.slice(0, t.need * 2).reduce((p, m) => after(p, m), read(t.fen));
    const from = await engines.lines(fenOf(pos), LOOK).then((x) => Math.round(100 - points(x[0]!)), () => 75), off = Math.max(0, 62 - from, from - 95);
    if (!open() || app.save.live) return;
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
  const l0 = app.save.live!, foe = stationById(l0.foe)!, d = new Desk(l0.side, { gauge: !l0.rated, play: true, count: true }), hist: Chess[] = positions(l0);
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
    if (open() && x && x >= HARD && app.save.live?.seed === l0.seed && !live().hard?.includes(n)) app.store({ ...app.save, live: { ...live(), hard: [...(live().hard ?? []), n] } });
  };
  /** The bar at the edge changes with the own moves only. A mistake of the opponent is for the player to find. */
  let level = l0.short?.from ?? 50;
  const stand = (to: number, sure = true): void => { d.stand(to); if (sure) level = to; };
  d.stand(level);
  const put = (uci: string, seconds?: number): void => {
    const x = live();
    hist.push(after(hist.at(-1)!, uci)); seen.push(keyOf(hist.at(-1)!)); d.count(hist.at(-1)!);
    app.store({ ...app.save, live: { ...x, moves: [...x.moves, uci], times: seconds === undefined ? x.times : [...x.times, Math.round(seconds * 10) / 10] } }); label();
  };
  const last = (n: number): string => `${foe.name}: ${tell(hist[n - 1]!, live().moves[n - 1]!)}.`;
  /** The last move of the opponent. At the very start the plan stands there instead. Who has more is seen beside the board. */
  const words = (n: number): string => (n > 1 ? last(n) : app.save.aim && !l0.short ? `Dein Vorsatz: ${HABIT[app.save.aim.cause].plan}` : n ? last(n) : '');
  /** The first time it says why, later what to do with the time. */
  const careful = (n: number): string => `${last(n)} ${app.save.games.some((g) => g.hard?.length) || live().hard?.[0] !== n ? `Was macht ${foe.name} nach deinem Zug?` : 'An solchen Stellen macht fast jeder Zweite einen groben Fehler.'}`;
  label();
  d.board.set(hist.at(-1)!); d.board.trace(live().moves.at(-1) ?? null); d.count(hist.at(-1)!);
  const past = hist.length - (hist.at(-1)!.turn === l0.side ? 2 : 1);
  if (!l0.rated && past > 0) void holds(hist[past]!, later).then((x) => { if (hist.length - 1 <= past + 1) stand(x.points); }, () => undefined);
  const lesson = l0.short?.scene.startsWith('o:') ? OPENINGS.find((o) => o.id === l0.short!.scene.slice(2)) : undefined, first = hist[0]!.turn === l0.side ? 0 : 1;
  const start = lesson ? { head: lesson.name, text: lesson.plan[2] } : l0.short?.scene.startsWith('t:') ? { head: 'Spiel weiter', text: `${pieces(hist[0]!, l0.side) || 'Beide haben gleich viel.'} ${l0.short.from >= 60 ? 'Behalte den Vorteil.' : 'Spiel auf Vorteil.'}` } : l0.short?.was ? briefOwn(l0.start, l0.short.from, foeName(l0.short.was.foe), l0.short.was.score) : l0.short && brief({ id: '', mood: l0.short.from >= 60 ? 'vorn' : l0.short.from <= 40 ? 'hinten' : 'gleich', level: 0, from: l0.short.from, fen: l0.start });
  let over: { score: number; end: string } | null = l0.pending ?? null;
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
      const from = live().short!.from, to = await eye(n).then((e) => (e ? points(e) : null));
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
    else d.say(pos.isCheck() ? 'Schach' : slow ? 'Nimm dir Zeit' : 'Du bist am Zug', plan ? `In deiner Eröffnung kommt hier: ${plan}.` : slow ? careful(n) : words(n), slow && !pos.isCheck() ? 'zeit' : 'ruhe');
    // Heard once at each place, not again after taking something back.
    if (slow && !rung.has(n)) { rung.add(n); if (rescue.n !== n) sound('zeit'); }
    plan = '';
    d.past = { hist, moves: live().moves, foe: foe.name };
    const t = performance.now(), x = await d.move({ is: 'mehr', label: 'Beenden', kind: 'plain' });
    if (!open()) return;
    if ('key' in x && !own()) { if (await discard(d)) { if (open()) { app.store({ ...app.save, live: null }); app.games(); } return; } if (!open()) return; d.board.trace(live().moves.at(-1) ?? null); continue; }
    if ('key' in x) { over = await leave(d, foe.name, async () => { const e = await eye(n); return n > 50 && e !== null && Math.abs(points(e) - 50) < 9; }); if (!open()) return; d.board.trace(live().moves.at(-1) ?? null); continue; }
    const uci = x.uci, seconds = (performance.now() - t) / 1000, hit = pos.board.occupied.has(sqOf(uci.slice(2, 4)));
    let kept = false, line: string[] | null = null;
    d.board.go(uci); d.count(d.board.position!); sound(hit ? 'schlag' : 'zug'); d.put([], () => undefined);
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
        if (k === 'zeigen') {
          const w = refutation(pos, uci, seenIt!.line.slice(1), stopIt.verdict.reply?.mate ?? null);
          d.walk(w.steps.map((s, i) => ({ ...s, head: 'Halt', ...(i % 2 ? { light: 'rot' as const } : {}), ...(i === 1 && !w.sure ? { text: stopIt.text } : {}) })), 1, 'halt'); sound('schlag');
          k = await d.press({ is: 'zurueck', label: 'Zurücknehmen', kind: 'go' }, { is: 'trotzdem', label: 'Trotzdem spielen', kind: 'plain' }); if (!open()) return;
        }
        if (k === 'zurueck') {
          if (rescue.n !== n) { rescue.n = n; rescue.costs = stopIt.said.costs ?? null; app.store({ ...app.save, live: { ...live(), halts: [...(live().halts ?? []), { n, cause: stopIt.said.cause ?? 'other' }] } }); }
          d.stand(level); d.clear(); d.board.back(pos); d.board.trace(live().moves.at(-1) ?? null); d.count(pos); continue;
        }
        // Played all the same: then it is among the moves and counts there.
        if (rescue.n === n) app.store({ ...app.save, live: { ...live(), halts: live().halts!.slice(0, -1) } });
        rescue.n = -1;
        level = seenIt!.after; d.clear(); d.board.back(after(pos, uci)); d.board.trace(uci); d.count(after(pos, uci));
      }
    }
    // Only kept when the move played instead gives nothing serious away either.
    if (rescue.n === n && rescue.costs && kept) app.store({ ...app.save, live: { ...live(), saved: [...(live().saved ?? []), rescue.costs] } });
    const used = kept && line && await gift(n);
    if (!open()) return;
    if (used && line) {
      const why = explain(pos, line);
      if (why.text) { praise = true; d.board.good(uci); d.board.mark(marks(why.about, d.board.position!, l0.side)); d.say('Gut gesehen', why.text, 'frei'); sound('halb'); }
    }
    const known = !l0.rated && !bookOf(app.save, live())?.missed;
    put(uci, seconds); void eye(n + 1);
    if (known) { const miss = bookOf(app.save, live())?.missed; if (miss) plan = sayNode(nodeById(miss.id)!); }
  }
  // Persist the result before the animation and analysis, including a resignation.
  if (!l0.pending) app.store({ ...app.save, live: { ...live(), pending: { ...over, at: Date.now() } } });
  await close(app, d, hist, look, over, open);
}
/** Without a move of one's own it was no game yet, so it can be taken back like any other tap. */
async function discard(d: Desk): Promise<boolean> {
  d.say('Partie verwerfen?', 'Du hast noch nicht gezogen. Sie zählt nicht.');
  return await d.press({ is: 'nein', label: 'Weiterspielen', kind: 'go' }, { is: 'weg', label: 'Verwerfen', kind: 'plain' }) === 'weg';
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
  const l = app.save.live!, now = l.pending!.at, old = app.save;
  sound(over.score === 1 ? 'station' : 'halb');
  const word = over.end === 'short' ? 'Kurzpartie' : result(over.score);
  d.say(word, `${END[over.end]}.`, over.score === 1 ? 'frei' : 'ruhe');
  d.put([], () => undefined);
  if (over.end !== 'short') await wait(900);
  if (!open()) return;
  let accuracy: { loss: number; moves: number } | null = null, line: number[] | undefined, stops: Game['stops'], tally: Tally | undefined, signs: Game['signs'];
  if (hist.length > 8) try {
    const have = await Promise.all(hist.map((_, i) => look.get(i) ?? Promise.resolve(undefined)));
    if (!open()) return;
    d.say(word, 'Deine Züge werden geprüft.', over.score === 1 ? 'frei' : 'ruhe');
    const values = await evaluate(hist, engines, have), rv = await review(l, app.save.rating.m, engines, values);
    accuracy = rv.accuracy; line = rv.curve; tally = rv.tally; signs = rv.signs; stops = stopsOf(app.save, hist, l, rv, now);
  } catch { /* Without the engine there is no look back, the result counts all the same. */ }
  if (!open() || app.save.live?.pending !== l.pending) return;
  app.store(finished(app.save, { ...over, accuracy, ...(line ? { curve: line } : {}), ...(stops ? { stops } : {}), ...(tally ? { tally } : {}), ...(signs ? { signs } : {}) }, now));
  told(app, old);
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
  if (g.saved?.length) rows.push(row('Durch Zurücknehmen gerettet', several(g.saved, NAMED).replace(/ und (?=[^,]*$)/, ', ')));
  const b = g.book, gap = gapOf(old, g), far = Math.max(0, ...old.games.map((x) => x.book?.right ?? 0)), slow = pace(g);
  if (b) rows.push(row('Eröffnung gewusst', `${b.right} von ${b.right + (b.missed ? 1 : 0)}`, b.missed ? `Im ${b.missed.n}. Zug kommt ${sayNode(nodeById(b.missed.id)!)}.` : gap ? `Danach neu für dich: ${gap.opening.name}.` : far >= 2 && b.right > far ? `Dein bester Wert, bisher ${far}.` : '', !b.missed && far >= 2 && b.right > far));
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
  const p = g.short, kept = p?.was && (g.end === 'short' ? p.to !== undefined && course(p.from, p.to) !== 'schlechter' : g.score === 1), then = kept ? ` Beim ersten Mal ${p!.was!.score ? 'wurde es remis' : 'hast du verloren'}.` : '', how = p?.to !== undefined && g.end === 'short' ? COURSE[course(p.from, p.to)] : g.end === 'short' ? 'Gespielt' : result(g.score);
  const kids: (HTMLElement | null)[] = [
    h('section', { class: 'result' }, flaps(how, '', 'word'), h('p', {}, g.end === 'short' && p?.to !== undefined ? `Kurzpartie gegen ${foeName(g.foe)}. Am Anfang standest du ${stands(p.from)}, am Ende ${stands(p.to)}.${then}` : `gegen ${foeName(g.foe)} in ${inMoves(Math.ceil(g.moves.length / 2))}. ${END[g.end]}.${then}`)),
    won ? h('section', { class: 'reach' }, h('h2', {}, `${foeName(g.foe)} geschlagen`), h('div', { class: 'strip' }, stop(stationById(g.foe)!, 'hinter'), next ? stop(next, 'naechste') : null)) : null,
    g.rated ? h('section', { class: 'power' }, h('h2', {}, 'Spielstärke'), h('div', {}, flaps(String(b.value), String(a.value)), b.value > a.value ? h('b', { class: 'num' }, `+${b.value - a.value}`) : null)) : null,
    summary(old, g),
    g.curve ? h('section', {}, h('h2', {}, 'Verlauf'), curve(g)) : null,
  ];
  const look = g.moves.length > 1 ? alt('Partie ansehen', () => watch(app, g, () => told(app, old))) : null;
  if (g.stops?.length) app.show('ergebnis', h('main', { class: 'end' }, ...kids, h('div', { class: 'keys' }, go('Rückblick', () => void again(app), `${g.stops.length === 1 ? 'Eine Stelle, an der' : `${g.stops.length} Stellen, an denen`} es besser ging`), look, plain('Fertig', () => app.home()))));
  else end(app, ...kids, h('p', {}, g.moves.length > 16 ? 'Diesmal gibt es nichts nachzuspielen.' : ''), look);
}

/** A finished game to look through, move by move. Signs stand only where something happened. */
export function watch(app: App, g: Game, up: () => void): void {
  const d = new Desk(g.side, { gauge: g.curve !== undefined, count: true }), name = foeName(g.foe);
  app.board(d.el, `Gegen ${name}`, d.top, up); d.el.classList.add('watch');
  d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, g.end === 'short' ? GAME.short : result(g.score)));
  const list = story(g, name).map((b) => ({ ...b, head: `Zug ${b.n}${b.sign ? `: ${CALLED[b.sign]}` : ''}`, mark: b.sign ?? null })), at = Math.min(entry(g), list.length - 1);
  if (at < 0) { up(); return; }
  d.board.set(list[at]!.to); d.walk(list, at);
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
  end(app, h('section', { class: 'result' }, h('h2', {}, 'Rückblick fertig'), h('p', {}, `${stops.length === 1 ? 'Die Stelle kommt' : 'Die Stellen kommen'} ab morgen bei deinen Aufgaben wieder.`)),
    from ? h('section', {}, h('button', { class: 'row', onclick: () => {
      const n = from.ply, { start, moves: m, side, foe, strength } = g;
      app.store({ ...app.save, live: { start, moves: m.slice(0, n), side, times: g.times.slice(0, Math.floor(n / 2)), foe, strength, rated: false, seed: Math.floor(app.rng() * 2 ** 31), helped: 0 } });
      void play(app);
    } }, h('b', {}, `Ab Zug ${number(from.ply)} noch einmal spielen`), h('span', {}, 'Als Übungspartie, mit deinem besseren Zug.'))) : null,
    alt('Partie ansehen', () => watch(app, app.save.games.at(-1)!, () => app.home())));
}
