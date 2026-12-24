import { after, fenOf, keyOf, parseSan, read as readFen, START, uciOf, type Chess, type Color, type NormalMove } from './chess.ts';
import type { Bank } from './bank.ts';
import { CLASSICS } from './classics.ts';
import { ENDINGS } from './endings.ts';
import { STATIONS, stationById, type Station } from './foes.ts';
import { dayOf, isDue, outcome, recall, review, settled, type Slip } from './memory.ts';
import { OPENINGS } from './openings.ts';
import { expected, rate, rested } from './rating.ts';
import { NODES, nodeById, readLine, type Node } from './repertoire.ts';
import type { Moment, Review } from './review.ts';
import { shuffle, type Rng } from './rng.ts';
import type { Ease, Game, Own, Save } from './save.ts';
import { chance, learn } from './skill.ts';
import type { Task } from './tasks.ts';

/** Everything that decides what comes next. No clock, no counting of days in a row, no backlog: only what helps most now. */

// ---- Difficulty ----
/** Share of new tasks that should succeed. The one in the middle is where practice studies find the most progress and few give up. */
export const TARGET: Record<Ease, number> = { locker: 0.85, normal: 0.75, fordernd: 0.65 };
/** How much stronger or weaker than the player the opponent should be. */
export const OFFSET: Record<Ease, number> = { locker: -120, normal: -30, fordernd: 40 };

// ---- Rounds ----
export const ROUND = 8;
/** Most of a round are new positions: what one meets again is a memory test, what one meets first is chess. */
export const DUE_MOST = 4;
export type Item =
  | { k: 'task'; id: string; task: Task; back: boolean }
  | { k: 'opening'; id: string; node: Node; back: boolean }
  | { k: 'own'; id: string; own: Own; back: boolean };

/** What is due, the most forgotten first, own mistakes before all else. */
export function due(s: Save, now: number): string[] {
  const rank = (id: string): number => (id[0] === 'm' ? 0 : id[0] === 'o' ? 1 : 2);
  return Object.entries(s.cards).filter(([id, c]) => isDue(c.slip, now) && (id[0] !== 'm' || c.own) && (id[0] !== 'o' || nodeById(id.slice(2)) !== undefined))
    .map(([id, c]) => ({ id, r: recall(c.slip, now) + rank(id) * 0.12 })).sort((a, b) => a.r - b.r).map((x) => x.id);
}
function itemOf(s: Save, bank: Bank, id: string): Item | null {
  const card = s.cards[id]!;
  if (id[0] === 'm') return card.own ? { k: 'own', id, own: card.own, back: true } : null;
  if (id[0] === 'o') { const node = nodeById(id.slice(2)); return node ? { k: 'opening', id, node, back: true } : null; }
  const task = bank.get(id.slice(2));
  return task ? { k: 'task', id, task, back: true } : null;
}
/**
 * Eight tasks: what is due, spread over the round, and new ones that fit. It starts with something likely to work and
 * has one that asks for more. The same motif never comes twice in a row, telling them apart is part of the task.
 */
export function makeRound(s: Save, bank: Bank, now: number, r: Rng): Item[] {
  const opening = { n: 0 }, back: Item[] = [];
  for (const id of due(s, now)) {
    if (back.length >= DUE_MOST) break;
    const it = itemOf(s, bank, id);
    if (!it || (it.k === 'opening' && opening.n++ >= 2)) continue;
    back.push(it);
  }
  const fresh: Item[] = [], seen = { ...s.seen }, aim = TARGET[s.ease], n = ROUND - back.length;
  // Not all equally hard: around the aim, one easier to start with, one harder.
  const aims = Array.from({ length: n }, (_, i) => (i === 0 ? Math.min(0.92, aim + 0.12) : i === n - 2 ? aim - 0.13 : aim));
  for (const [i, target] of aims.entries()) {
    const last = fresh.at(-1), t = bank.pick(s.skill, seen, { target, kind: i % 3 === 1 ? 'trap' : 'chance', not: last?.k === 'task' ? [last.task.motif] : [] }, r);
    if (!t) break;
    seen[t.id] = 1;
    fresh.push({ k: 'task', id: `t:${t.id}`, task: t, back: false });
  }
  // New ones first and last, what comes back in between.
  const out: Item[] = [], mid = shuffle(back, r), first = fresh.shift(), end = fresh.pop();
  if (first) out.push(first);
  while (fresh.length || mid.length) { const a = mid.shift(), b = fresh.shift(); if (a) out.push(a); if (b) out.push(b); }
  if (end) out.push(end);
  return out;
}

/** Position to solve, the move that led to it, all accepted moves and the one to show. */
export interface Quiz { fen: string; last: string | null; side: Color; good: string[]; show: string }
export function quizOf(it: Item): Quiz {
  if (it.k === 'task') {
    const now = after(readFen(it.task.fen), it.task.line[0]!), good = it.task.kind === 'trap' ? it.task.safe ?? [] : [it.task.line[1]!];
    return { fen: it.task.fen, last: it.task.line[0]!, side: now.turn, good, show: good[0]! };
  }
  if (it.k === 'own') { const p = readFen(it.own.fen), now = it.own.last ? after(p, it.own.last) : p; return { fen: it.own.fen, last: it.own.last, side: now.turn, good: it.own.good, show: it.own.better }; }
  const path = it.node.path, last = path.at(-1) ?? null, before = path.slice(0, -1);
  let p = readFen(START);
  for (const m of before) p = after(p, m);
  return { fen: fenOf(p), last, side: it.node.opening.side, good: [it.node.move], show: it.node.move };
}

export interface Try { right: boolean; helped: boolean; seconds: number }
/** Writes down the first try. Later tries in the same round are practice and change nothing. */
export function solved(s: Save, it: Item, t: Try, now: number): Save {
  const day = dayOf(now), right = t.right && !t.helped, length = it.k === 'task' ? it.task.need : 1, how = outcome(t.right, t.helped, t.seconds / length, s.pace), old = s.cards[it.id], cards = { ...s.cards };
  let skill = s.skill, seen = s.seen;
  if (it.k === 'task') {
    // Solved again after days says more about memory than about sight, so it counts for the skill only the first time.
    if (!it.back) { skill = learn(skill, { level: it.task.level, motif: it.task.motif }, right); seen = { ...seen, [it.task.id]: day }; }
    if (old || !right) cards[it.id] = { slip: review(old?.slip ?? null, how, now) };
  } else cards[it.id] = { ...old, slip: review(old?.slip ?? null, how, now) };
  const c = cards[it.id];
  if (c && settled(c.slip) && it.k !== 'opening') delete cards[it.id];
  const pace = t.seconds < 120 ? s.pace * 0.95 + (t.seconds / length) * 0.05 : s.pace;
  return { ...s, skill, seen, cards, pace, tasks: s.tasks + 1 };
}

// ---- Placement ----
/** The four answers of the first page and what they are worth as a first guess. */
export const LEVELS = [
  { id: 'neu', label: 'Ich kenne die Regeln', m: 650 },
  { id: 'ab', label: 'Ich spiele ab und zu', m: 950 },
  { id: 'oft', label: 'Ich spiele regelmäßig', m: 1300 },
  { id: 'verein', label: 'Ich spiele im Verein oder viel online', m: 1700 },
] as const;
export const PLACING = 10;
/** Tasks for the first round are chosen so that the answer says most: about as likely right as wrong, a little easier because it is the first impression. */
export function placing(s: Save, bank: Bank, r: Rng, n: number): Item | null {
  const t = bank.pick(s.skill, s.seen, { target: n < 2 ? 0.75 : 0.6 }, r);
  return t && { k: 'task', id: `t:${t.id}`, task: t, back: false };
}
export function place(s: Save): Save {
  const m = s.skill.all.m, entry = [...STATIONS].reverse().find((x) => x.strength <= m - 60) ?? STATIONS[0]!;
  return { ...s, placed: Math.round(m), entry: entry.id, rating: { m, sd: 230, n: 0 } };
}

// ---- Opponents ----
const ACROSS = 100;
/** Number of stations behind the player. Who beats somebody has also passed all before him. */
export const reached = (s: Save): number => Math.max(STATIONS.findIndex((x) => x.id === s.entry), ...STATIONS.map((x, i) => (s.stations[x.id]?.won ?? null) !== null ? i + 1 : 0));
/** The next station, or null when all are reached. */
export const nextStation = (s: Save): Station | null => STATIONS[reached(s)] ?? null;
/** Whoever fits best. The next station goes first when it is within reach, otherwise somebody of the own strength to grow with. */
export function foeFor(s: Save): Station {
  const aim = s.rating.m + OFFSET[s.ease], next = nextStation(s), last = s.games.at(-1)?.foe;
  if (next && Math.abs(next.strength - aim) <= ACROSS) return next;
  const off = (x: Station): number => Math.abs(x.strength - aim) + (x.id === last ? 20 : 0);
  return [...STATIONS].sort((a, b) => off(a) - off(b))[0]!;
}
export const hopes = (s: Save, x: Station): number => expected(s.rating.m, x.strength);

// ---- Openings ----
/** What is learned first: one answer for the most frequent situations, then the rest. */
export const ORDER = ['italienisch', 'offen', 'damengambit', 'sizilianisch', 'russisch', 'franzoesisch', 'carokann', 'skandinavisch', 'flanke'];
/** How many own moves deep it goes. Below club level games leave the known paths early, tactics help more there. */
export const depthFor = (strength: number): number => (strength < 900 ? 4 : strength < 1200 ? 5 : strength < 1500 ? 7 : 99);
export interface Lesson { opening: string; line: number; name: string; nodes: Node[]; fresh: number }
/** The next line with something new in it, or null when all is known to the depth that helps now. */
export function openingLesson(s: Save, only?: string): Lesson | null {
  const deep = depthFor(s.rating.m);
  for (const id of only ? [only] : ORDER) {
    const o = OPENINGS.find((x) => x.id === id)!;
    for (const [line, l] of o.lines.entries()) {
      const nodes = nodesOf(o.side, l.moves).filter((n) => n.depth < deep), fresh = nodes.filter((n) => !s.cards[`o:${n.id}`]).length;
      if (fresh) return { opening: id, line, name: l.name, nodes, fresh };
    }
  }
  return null;
}
export function nodesOf(side: Color, moves: string): Node[] {
  let pos = readFen(START);
  const out: Node[] = [];
  for (const step of readLine(moves)) {
    const n = step.why ? nodeById(`${side[0]}:${keyOf(pos)}`) : undefined;
    if (n) out.push(n);
    pos = after(pos, n?.move ?? uci(pos, step.san));
  }
  return out;
}
const uci = (pos: Chess, san: string): string => uciOf(pos, parseSan(pos, san) as NormalMove);
/** Share of the moves to learn at this level that are known. For the map. */
export function known(s: Save, id: string): { have: number; of: number } {
  const n = NODES.filter((x) => x.opening.id === id && x.depth < depthFor(s.rating.m));
  // Lines share their first moves, and those belong to the first opening that has them.
  return { have: n.filter((x) => s.cards[`o:${x.id}`]).length, of: n.length };
}
export function learned(s: Save, n: Node, right: boolean, now: number): Save {
  const id = `o:${n.id}`, old = s.cards[id];
  return { ...s, cards: { ...s.cards, [id]: { slip: review(old?.slip ?? null, right ? 'right' : 'missed', now) } }, openings: [...new Set([...s.openings, n.opening.id])] };
}

// ---- Endgames and famous games ----
export function endingFor(s: Save, now: number): string | null {
  const fit = ENDINGS.filter((e) => e.from <= s.rating.m + 150);
  return fit.find((e) => { const x = s.endings[e.id]; return x && isDue(x.slip, now); })?.id ?? fit.find((e) => !s.endings[e.id])?.id ?? null;
}
export function ended(s: Save, id: string, right: boolean, now: number): Save {
  const old = s.endings[id];
  return { ...s, endings: { ...s.endings, [id]: { slip: review(old?.slip ?? null, right ? 'right' : 'missed', now), done: (old?.done ?? 0) + +right } } };
}
/** One famous game is there from the start, every station opens another. */
export const openClassics = (s: Save): number => Math.min(CLASSICS.length, 1 + reached(s));
export const classicFor = (s: Save): string | null => CLASSICS.slice(0, openClassics(s)).find((c) => !s.classics[c.id])?.id ?? null;

// ---- After a game ----
/** The level of an own mistake, from how many people a bit above the player find the way out. */
export const levelFrom = (strength: number, findable: number): number => { const f = Math.max(0.03, Math.min(0.97, findable)); return Math.round(strength + 200 - 400 * Math.log10(f / (1 - f))); };
export function ownCards(s: Save, g: Game, fens: readonly string[], rv: Review, now: number): Save {
  const cards = { ...s.cards }, slip = (): Slip => ({ due: dayOf(now) + 1, s: 1, d: 6, n: 1, lapses: 0, last: now });
  for (const m of rv.moments) {
    const at = Math.max(0, m.ply - 1), id = `m:${fens[m.ply]!.split(' ').slice(0, 2).join(' ')}`;
    if (cards[id]) continue;
    cards[id] = { slip: slip(), own: ownOf(m, fens[at]!, m.ply > 0 ? g.moves[m.ply - 1]! : null, s.rating.m, dayOf(now), g.foe) };
  }
  return { ...s, cards };
}
const ownOf = (m: Moment, fen: string, last: string | null, strength: number, day: number, foe: string): Own => ({ fen, last, played: m.played, better: m.better, good: m.good, why: m.why, gain: m.gain, motif: m.motif, level: levelFrom(strength, m.findable), day, foe });

export interface Finish { score: number; end: string; /** Null when the game was too short to say anything. */ accuracy: { loss: number; moves: number } | null }
/** Only games without help move the strength. Beating somebody in one of those also opens the station. */
export function finished(s: Save, f: Finish, now: number): Save {
  const l = s.live;
  if (!l) return s;
  const day = dayOf(now), foe = stationById(l.foe)!, { seed: _, helped: __, ...play } = l;
  const game: Game = { ...play, day, score: f.score, end: f.end, loss: f.accuracy?.loss ?? 0, looked: false };
  let { rating, days, stations } = s;
  if (l.rated) {
    rating = rate(rated(s, now), foe.strength, f.score, f.accuracy ?? undefined);
    days = [...days.filter((x) => x.d !== day), { d: day, r: Math.round(rating.m) }];
    const old = stations[foe.id] ?? { tries: 0, won: null };
    stations = { ...stations, [foe.id]: { tries: old.tries + 1, won: old.won ?? (f.score === 1 ? day : null) } };
  }
  return did({ ...s, live: null, games: [...s.games, game], rating, days, stations }, 'game', now);
}
const rated = (s: Save, now: number): Save['rating'] => (s.last ? rested(s.rating, dayOf(now) - s.last) : s.rating);

// ---- What comes next ----
export type Step =
  | { do: 'place' } | { do: 'resume' } | { do: 'look' } | { do: 'round' } | { do: 'game'; foe: string; rated: boolean }
  | { do: 'opening'; id: string } | { do: 'ending'; id: string } | { do: 'classic'; id: string };
/**
 * The one button. A round to warm up, a game, a look back at it, and now and then something new. After a game that ended
 * in an endgame an endgame fits, after one that went wrong early an opening does.
 */
export function next(s: Save, now: number): Step {
  if (s.placed === null) return { do: 'place' };
  if (s.live) return { do: 'resume' };
  const g = s.games.at(-1), today = dayOf(now), done = s.done, last = done.at(-1);
  if (g && !g.looked) return { do: 'look' };
  if (!last || last.d !== today) return { do: 'round' };
  const since = done.slice(done.findLastIndex((x) => x.k === 'game') + 1), rounds = since.filter((x) => x.k === 'round').length;
  const lessons = done.slice(-4).filter((x) => x.k === 'opening' || x.k === 'ending' || x.k === 'classic').length;
  if (!lessons && done.length >= 2) { const l = lesson(s, now, g); if (l) return l; }
  if (!rounds) return { do: 'round' };
  const foe = foeFor(s);
  return { do: 'game', foe: foe.id, rated: ratedNext(s) };
}
/** Practice and rated games take turns, the first one is for getting to know each other. */
export const ratedNext = (s: Save): boolean => { const g = s.games.at(-1); return Boolean(g && !g.rated); };
function lesson(s: Save, now: number, g: Game | undefined): Step | null {
  const o = openingLesson(s), e = endingFor(s, now), c = classicFor(s), kinds = s.done.filter((x) => ['opening', 'ending', 'classic'].includes(x.k)).map((x) => x.k);
  const options: { step: Step; w: number }[] = [];
  const ago = (k: string): number => { const i = kinds.lastIndexOf(k as 'opening'); return i < 0 ? 4 : kinds.length - i; };
  if (o) options.push({ step: { do: 'opening', id: o.opening }, w: ago('opening') + 1.5 + (o.opening === 'italienisch' ? 1 : 0) });
  if (e) options.push({ step: { do: 'ending', id: e }, w: ago('ending') + (g && g.moves.length > 70 ? 2 : 0) });
  if (c) options.push({ step: { do: 'classic', id: c }, w: ago('classic') * 0.8 });
  return options.sort((a, b) => b.w - a.w)[0]?.step ?? null;
}
export const did = (s: Save, k: Save['done'][number]['k'], now: number): Save => ({ ...s, done: [...s.done, { k, d: dayOf(now) }].slice(-20), last: dayOf(now) });
export { chance, stationById };
