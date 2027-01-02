import { after, fenOf, keyOf, other, parseSan, read as readFen, START, uciOf, type Chess, type Color, type NormalMove } from './chess.ts';
import { pack, TRANSFER_WIDTH, unpack, type Bank } from './bank.ts';
import { CHAPTERS, LESSONS, type Lesson as Basic, type Place } from './basics.ts';
import { CLASSICS } from './classics.ts';
import { ENDINGS } from './endings.ts';
import { STATIONS, stationById, type Station } from './foes.ts';
import { dayOf, isDue, outcome, recall, review, settled, times, type Slip } from './memory.ts';
import { fits, OPENINGS, type Choice, type Opening, type Play } from './openings.ts';
import { expected, rate, rested } from './rating.ts';
import { STRONGEST, WEAKEST } from './player.ts';
import { nodeAt, nodeById, readLine, type Node } from './repertoire.ts';
import type { Review } from './review.ts';
import { follow, habits, type Cause, type Tally } from './aim.ts';
import { upTo } from './steps.ts';
import { blame, explain, fails, type Motif, type Said } from './why.ts';
import { share, type Mood } from './scenes.ts';
import { AHEAD, leadOf } from './leads.ts';
import { shuffle, type Rng } from './rng.ts';
import { KEEP_DONE, kindOf, OWN, type Book, type Card, type Ease, type Game, type Kind, type Left, type Own, type Paused, type Save } from './save.ts';
import { chance, learn, newSkill, type Skill } from './skill.ts';
import { trickOf, type Task } from './tasks.ts';

/** Everything that decides what comes next. No clock, no counting of days in a row, no backlog: only what helps most now. */

// ---- Difficulty ----
/** Share of new tasks that should succeed. The one in the middle is where practice studies find the most progress and few give up. */
export const TARGET: Record<Ease, number> = { locker: 0.85, normal: 0.75, fordernd: 0.65 };
/** How much stronger or weaker than the player the opponent should be. */
export const OFFSET: Record<Ease, number> = { locker: -120, normal: -30, fordernd: 40 };
/** The same in practice games. There one tries out what one has learned, so about two of three points should be won. */
export const EASIER: Record<Ease, number> = { locker: -200, normal: -120, fordernd: -30 };

// ---- Rounds ----
export const ROUND = 8;
const CHALLENGE = 0.13;
/** Most are new positions: what one meets again is a memory test, what one meets first is chess. */
export const DUE_MOST = 2;
/** New positions with the trick of an earlier mistake, at most this many at once. */
export const LIKE_MOST = 2;
export type Item =
  | { k: 'task'; id: string; task: Task; back: boolean; /** A new position with the trick of one that was missed. Said only once it is solved. */ like?: true; /** The card of the own mistake it carries on. */ transfer?: string }
  | { k: 'opening'; id: string; node: Node; back: boolean }
  | { k: 'own'; id: string; own: Own; back: boolean }
  | { k: 'basic'; id: string; lesson: Basic; place: Place; back: boolean };

/** After this many days without room for it a missed task gives way to new ones with the same trick. */
const WAITS = 4;
/** A missed task comes back once. After that only its trick does, see `tidy`. */
const spent = (c: Card, now: number): boolean => c.slip.n >= 2 || dayOf(now) - c.slip.due > WAITS;
/**
 * What comes back as it was: own mistakes first, then missed tasks, then opening moves (those have their own way to be
 * played, see `drill`). The most forgotten first.
 */
export function due(s: Save, now: number): string[] {
  const rank = (id: string): number => (id[0] === 'm' ? 0 : id[0] === 't' ? 1 : 2);
  return Object.entries(s.cards).filter(([id, c]) => id[0] !== 'l' && isDue(c.slip, now) && !(id[0] === 't' && spent(c, now)) && (id[0] !== 'm' || (c.own && times(c.slip) < OWN)) && (id[0] !== 'o' || learns(s, nodeById(id.slice(2)))))
    .map(([id, c]) => ({ id, r: recall(c.slip, now) + rank(id) * 2 })).sort((a, b) => a.r - b.r).map((x) => x.id);
}
/** The tricks that should come up again in new positions. */
export const tricks = (s: Save, now: number): string[] => Object.entries(s.cards).filter(([id, c]) => id[0] === 'l' && isDue(c.slip, now)).map(([id, c]) => ({ id, r: recall(c.slip, now) })).sort((a, b) => a.r - b.r).map((x) => x.id.slice(2));
/** Missed tasks that were already shown again, or that waited too long, only leave their trick behind. */
export function tidy(s: Save, bank: Bank, now: number): Save {
  const cards = { ...s.cards };
  for (const [id, c] of Object.entries(s.cards)) {
    if (id[0] !== 't' || !spent(c, now)) continue;
    const t = taskOf(bank, id, c), key = t && `l:${trickOf(t)}`, had = key && cards[key];
    delete cards[id];
    if (key && (!had || had.slip.s > c.slip.s)) cards[key] = { slip: c.slip };
  }
  return Object.keys(cards).length === Object.keys(s.cards).length && Object.keys(cards).every((k) => k in s.cards) ? s : { ...s, cards };
}
const taskOf = (bank: Bank, id: string, c: Card): Task | undefined => bank.get(id.slice(2)) ?? (c.task ? { ...unpack(c.task), extra: true } : undefined);
function itemOf(s: Save, bank: Bank, id: string): Item | null {
  const card = s.cards[id]!;
  if (id[0] === 'm') return card.own ? { k: 'own', id, own: card.own, back: true } : null;
  if (id[0] === 'o') { const node = nodeById(id.slice(2)); return node ? { k: 'opening', id, node, back: true } : null; }
  const task = taskOf(bank, id, card);
  return task ? { k: 'task', id, task, back: true } : null;
}
/** The tasks of a round as they are kept while it is not finished. */
export const leftOf = (items: readonly Item[]): Left[] => items.map((x) => ({ id: x.id, back: x.back, ...(x.k === 'task' ? { task: pack(x.task), ...(x.like ? { like: x.like } : {}), ...(x.transfer ? { transfer: x.transfer } : {}) } : {}) }));
/** And back again. Null when one of them is no longer there, then new ones come. */
export function itemsOf(s: Save, bank: Bank, run: Paused): Item[] | null {
  const out: Item[] = [];
  for (const { id, back, task, like, transfer } of run.items) {
    if (task === undefined) { const it = s.cards[id] || id[0] === 'o' ? itemOf(s, bank, id) : null; if (!it || it.k === 'task') return null; out.push({ ...it, back }); continue; }
    try { const t = bank.get(id.slice(2)) ?? { ...unpack(task), extra: true as const }; if (id !== `t:${t.id}` || readFen(t.fen).isEnd() || t.line.length < 2) return null; out.push({ k: 'task', id, task: t, back, ...(like ? { like } : {}), ...(transfer ? { transfer } : {}) }); } catch { return null; }
  }
  return out;
}
/** Tasks that were left wait for this long. After that new ones fit better than the rest of the old ones. */
const WAITING = 20 * 3_600_000;
export const waiting = (s: Save, now: number): Paused | null => (s.paused && now - s.paused.at < WAITING ? s.paused : null);

/** What comes back in the next eight. */
export const coming = (s: Save, now: number): string[] => due(s, now).slice(0, DUE_MOST);
/**
 * Eight tasks: what is due, spread over them, and new ones that fit. It starts with something likely to work and
 * has one that asks for more. The same motif hardly ever comes twice in a row, telling them apart is part of the task.
 */
export function makeRound(s: Save, bank: Bank, now: number, r: Rng): Item[] {
  const back: Item[] = [], day = dayOf(now), seen = { ...s.seen }, aim = TARGET[s.ease];
  for (const id of due(s, now)) {
    if (back.length >= DUE_MOST) break;
    const it = itemOf(s, bank, id);
    if (it) back.push(it);
  }
  // New positions with an old trick. Nobody is told, and for the skill they count like any other.
  const like: Item[] = [];
  for (const x of tricks(s, now)) {
    if (like.length >= LIKE_MOST) break;
    const t = bank.like(s.skill, x, seen, aim, r); if (!t) continue;
    seen[t.id] = day; like.push({ k: 'task', id: `t:${t.id}`, task: t, back: false, like: true });
  }
  const fresh: Item[] = [], n = ROUND - back.length - like.length;
  // Not all equally hard: around the aim, one easier to start with, one harder.
  const aims = Array.from({ length: n }, (_, i) => (i === 0 ? Math.min(0.92, aim + 0.12) : i === n - 2 ? aim - CHALLENGE : aim));
  // Independent draws: neither the slot nor the number of traps already seen gives the next one away.
  for (const target of aims) {
    const last = fresh.at(-1), t = bank.pick(s.skill, seen, { target, kind: r() < 1 / 3 ? 'trap' : 'chance', not: last?.k === 'task' ? [last.task.motif] : [], day }, r);
    if (!t) break;
    seen[t.id] = day;
    fresh.push({ k: 'task', id: `t:${t.id}`, task: t, back: false });
  }
  // New ones first and last, what comes back in between.
  const out: Item[] = [], mid = shuffle([...back, ...like], r), first = fresh.shift(), end = fresh.pop();
  if (first) out.push(first);
  const same = (a: Item, b?: Item): boolean => a.k === 'task' && b?.k === 'task' && a.task.motif === b.task.motif;
  while (fresh.length || mid.length) {
    const b = fresh.shift(), k = mid.findIndex((x) => !same(x, out.at(-1)) && !same(x, b)), [a] = mid.splice(Math.max(0, k), 1);
    if (a) out.push(a); if (b) out.push(b);
  }
  if (end) out.push(end);
  // Where the same motif still meets itself, two in the middle change places if that helps.
  const twins = (): number => out.filter((x, i) => same(x, out[i + 1])).length, swap = (i: number, j: number): void => { [out[i], out[j]] = [out[j]!, out[i]!]; };
  for (let i = 1; i < out.length - 1; i++) for (let j = i + 1; j < out.length - 1; j++) { const n = twins(); swap(i, j); if (twins() >= n) swap(i, j); }
  applyTransfer(s, bank, out, day, aim, r);
  return out;
}

/** Replace at most one new, interior task. Keep the warm-up, the finish and every due review. */
function applyTransfer(s: Save, bank: Bank, out: Item[], day: number, target: number, r: Rng): void {
  const pending = Object.entries(s.cards).flatMap(([source, c]) => {
    const motif = c.own?.motif, x = c.transfer;
    // An own mistake that was found often enough does not come back itself, so nothing has to wait for it.
    if (!motif || !x || x.step === 'done' || x.due > day || (times(c.slip) < OWN && c.slip.due <= day)) return [];
    return [{ source, motif, kind: x.step, due: x.due }];
  });
  if (!pending.length) return;
  const seen = { ...s.seen };
  for (const id of Object.keys(s.cards)) if (id.startsWith('t:')) seen[id.slice(2)] = day;
  const tried = new Set<string>();
  for (const { source, motif, kind } of pending.sort((a, b) => a.due - b.due)) {
    const pair = motif + kind;
    if (tried.has(pair)) continue;
    tried.add(pair);
    const same = (x?: Item): boolean => x?.k === 'own' ? x.own.motif === motif : x?.k === 'task' && x.task.motif === motif;
    if (out.some(x => x.back && same(x))) continue;
    const slots = out.flatMap((x, i) => !x.back && !(x.k === 'task' && x.like) && i > 0 && i < out.length - 1 && !same(out[i - 1]) && !same(out[i + 1]) ? [i] : []);
    if (!slots.length) continue;
    const matching = slots.filter(i => same(out[i]));
    const choices = matching.length ? matching : slots;
    const find = (goal: number): Task | null => bank.pick(s.skill, seen, { target: goal, only: [motif], kind, strict: true }, r);
    // Few traps fit beginners. A rarer one can take the challenge slot if the forecast is at least half.
    const challenge = Math.max(0.5 + TRANSFER_WIDTH, target - CHALLENGE);
    // The bank is unique by position, but a position from a game can also occur in it.
    for (;;) {
      const t = find(target) ?? (kind === 'trap' && challenge < target ? find(challenge) : null);
      if (!t) break;
      const present = out.findIndex(x => x.k === 'task' && x.task.id === t.id);
      if ((present >= 0 && !slots.includes(present)) || s.cards[`m:${keyOf(after(readFen(t.fen), t.line[0]!))}`]) {
        seen[t.id] = day;
        continue;
      }
      let index = present;
      if (index < 0 && chance(s.skill, t) < target - TRANSFER_WIDTH) {
        const odds = (i: number): number => { const x = out[i]!; return x.k === 'task' ? chance(s.skill, x.task) : 1; };
        index = slots.reduce((a, b) => odds(b) < odds(a) ? b : a);
      }
      if (index < 0) index = choices[Math.floor(r() * choices.length)]!;
      out[index] = { k: 'task', task: t, id: `t:${t.id}`, back: false, transfer: source };
      return;
    }
  }
}

// ---- Weak points ----
/** Enough tasks to say something about a motif. */
export const ENOUGH = 5;
/**
 * The motifs that hold the player back most: missed more often than the rest, and the cause of own mistakes in games.
 * Empty as long as the app does not know enough.
 */
export function weak(s: Save, now: number, n = 2): Motif[] {
  const known = Object.entries(s.skill.by).filter(([, x]) => x.n >= ENOUGH) as [Motif, { m: number }][], day = dayOf(now);
  if (known.length < 3) return [];
  const slips = (m: Motif): number => Math.min(5, Object.values(s.cards).filter((c) => c.own && c.own.motif === m && day - c.own.day < 60).length);
  return known.map(([m, x]) => ({ m, w: x.m - 12 * slips(m) })).sort((a, b) => a.w - b.w).slice(0, n).map((x) => x.m);
}
/**
 * Eight tasks for chosen motifs. A quarter are others on purpose: whoever knows what is coming only learns to carry it
 * out, and in a game nobody says which motif is on the board.
 */
export function makeFocus(s: Save, bank: Bank, motifs: readonly Motif[], now: number, r: Rng): Item[] {
  const out: Item[] = [], day = dayOf(now), seen = { ...s.seen }, target = TARGET[s.ease];
  const own = due(s, now).filter((id) => { const o = s.cards[id]!.own; return o && o.motif && motifs.includes(o.motif); }).slice(0, 2);
  // Everything chosen takes its turn equally often, but nobody can tell which one it is now.
  const groups = shuffle(CHOICES.map((c) => c.filter((m) => motifs.includes(m))).filter((c) => c.length), r), turns = shuffle(Array.from({ length: 6 }, (_, i) => groups[i % groups.length]!), r);
  for (let i = 0; i < ROUND; i++) {
    const id = i % 3 === 1 ? own.shift() : undefined, back = id && itemOf(s, bank, id);
    if (back) { out.push(back); continue; }
    const strange = i % 4 === 2, want = strange ? motifs : turns.pop() ?? motifs;
    const t = (strange ? null : bank.pick(s.skill, seen, { target, only: want, day }, r) ?? bank.pick(s.skill, seen, { target, only: motifs, day }, r)) ?? bank.pick(s.skill, seen, { target, not: motifs, day }, r) ?? bank.pick(s.skill, seen, { target, day }, r);
    if (!t) break;
    seen[t.id] = day;
    out.push({ k: 'task', id: `t:${t.id}`, task: t, back: false });
  }
  return out;
}
/** Below this a solved example first helps more than trying. Above it only takes time. */
export const EXAMPLE = 1300;
export function example(s: Save, bank: Bank, motifs: readonly Motif[], r: Rng): (Item & { k: 'task' }) | null {
  const m = shuffle(motifs, r).find((x) => s.skill.all.m + (s.skill.by[x]?.m ?? 0) < EXAMPLE), t = m && bank.pick(s.skill, s.seen, { target: 0.88, only: [m], kind: 'chance' }, r);
  return t && t.kind === 'chance' ? { k: 'task', id: `t:${t.id}`, task: t, back: false } : null;
}

/** Position to solve, the move that led to it, all accepted moves and the one to show. */
export interface Quiz { fen: string; last: string | null; side: Color; good: string[]; show: string }
export function quizOf(it: Item): Quiz {
  if (it.k === 'task') {
    const now = after(readFen(it.task.fen), it.task.line[0]!), good = it.task.kind === 'trap' ? it.task.safe ?? [] : [it.task.line[1]!];
    return { fen: it.task.fen, last: it.task.line[0]!, side: now.turn, good, show: good[0]! };
  }
  if (it.k === 'own') { const p = readFen(it.own.fen), now = it.own.last ? after(p, it.own.last) : p; return { fen: it.own.fen, last: it.own.last, side: now.turn, good: it.own.good, show: it.own.better }; }
  if (it.k === 'basic') { const { fen, last, good } = it.place; return { fen, last, side: after(readFen(fen), last).turn, good, show: good[0]! }; }
  const path = it.node.path, last = path.at(-1) ?? null, before = path.slice(0, -1);
  let p = readFen(START);
  for (const m of before) p = after(p, m);
  return { fen: fenOf(p), last, side: it.node.opening.side, good: [it.node.move], show: it.node.move };
}

export interface Try { right: boolean; helped: boolean; seconds: number; alternative?: boolean }
/** From this many days on a trick needs no more extra positions. */
const TRICK = 20;
/**
 * Writes down the first try. Later tries on the same day are practice and change nothing. A missed task comes back once
 * as it was. After that its trick comes back in new positions, further and further apart, until it works.
 */
export function solved(s: Save, it: Item, t: Try, now: number): Save {
  const day = dayOf(now), right = t.right && !t.helped, length = it.k === 'task' ? it.task.need : 1, how = outcome(t.right, t.helped, t.seconds / length, s.pace), old = s.cards[it.id], cards = { ...s.cards };
  let skill = s.skill, seen = s.seen;
  if (it.k === 'task') {
    // Solved again after days says more about memory than about sight, so it counts for the skill only the first time.
    if (!it.back) { if (seen[it.task.id] === undefined) skill = learn(skill, it.task, right); seen = { ...seen, [it.task.id]: day }; }
    const key = `l:${trickOf(it.task)}`, trick = cards[key];
    if (it.back) {
      delete cards[it.id];
      // Finding it again says a little about the trick, but more about the position.
      cards[key] = { slip: review(trick?.slip ?? null, !right ? 'missed' : trick ? how : 'slow', now) };
    } else if (!right) {
      cards[it.id] = { slip: review(null, 'missed', now), ...(it.task.extra ? { task: pack(it.task) } : {}) };
      // The position itself comes first, the trick waits until then.
      if (trick) cards[key] = { slip: { ...review(trick.slip, 'missed', now), due: day + 2 } };
    } else if (trick && isDue(trick.slip, now)) {
      const slip = review(trick.slip, how, now); if (settled(slip, TRICK)) delete cards[key]; else cards[key] = { slip };
    }
  } else cards[it.id] = { ...old, slip: review(old?.slip ?? null, how, now) };
  // Never infer transfer from the game review itself, a hint or a different winning idea.
  if (it.k === 'own' && it.back && old?.own?.motif) {
    const card = cards[it.id]!;
    if (!right || t.alternative) delete card.transfer;
    else if (old.transfer?.step !== 'done') card.transfer = { step: old.transfer?.step ?? 'chance', due: Math.max(day + 2, old.transfer?.due ?? 0) };
  }
  if (it.k === 'task' && !it.back && it.transfer && s.seen[it.task.id] === undefined) {
    const base = s.cards[it.transfer];
    if (base?.transfer?.step === it.task.kind && base.own?.motif === it.task.motif) {
      const step = !right || t.alternative ? it.task.kind : it.task.kind === 'chance' ? 'trap' : 'done';
      cards[it.transfer] = { ...base, transfer: { step, due: day + 3 } };
    }
  }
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
/** What somebody says about himself is a rough hint. Taken for less certain than it is, the ten tasks find even those who are 600 off (tried 250 to 500). */
export const stated = (m: number): Skill => newSkill(m, 400);
/** Tasks for the first round are chosen so that the answer says most: about as likely right as wrong, a little easier because it is the first impression. */
export function placing(s: Save, bank: Bank, r: Rng, n: number): Item | null {
  const t = bank.pick(s.skill, s.seen, { target: n < 2 ? 0.75 : 0.6, kind: 'chance', measured: true }, r);
  return t && { k: 'task', id: `t:${t.id}`, task: t, back: false };
}
export function place(s: Save): Save {
  const m = s.skill.all.m, entry = [...STATIONS].reverse().find((x) => x.strength <= m - 60) ?? STATIONS[0]!;
  const { placement: _, ...rest } = s;
  return { ...rest, placed: Math.round(m), entry: entry.id, rating: { m, sd: 230, n: 0 }, practice: { m: m + HEAD_START, sd: 230, n: 0 } };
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
/**
 * In practice games the opponent plays exactly as strong as it helps now, whoever sits there. It follows the results of
 * practice games alone, because help makes the player stronger there. Rated games have fixed strengths instead.
 */
export const practiceStrength = (s: Save): number => {
  // The first games know little about the player, the many tasks already a lot. With every game that turns around.
  const t = 1 / (1 + s.practice.n / 3), m = t * (s.skill.all.m + HEAD_START) + (1 - t) * s.practice.m;
  return Math.round(Math.max(WEAKEST, Math.min(STRONGEST, m + EASIER[s.ease] - 60 * Math.min(3, Math.max(0, lostInRow(s) - 1)))) / 10) * 10;
};
/** A first guess of what Halt is worth in a practice game. The results correct it. */
const HEAD_START = 60;
/** Most people stop after a loss. From the second in a row on, the next opponent is a little easier than the results alone say. */
export function lostInRow(s: Save): number { const i = s.games.findLastIndex((g) => g.score > 0.35); return s.games.length - 1 - i; }
/** The people for practice take turns among those nearby, so different styles come up. */
export function partnerFor(s: Save): Station {
  const aim = practiceStrength(s), near = [...STATIONS].sort((a, b) => Math.abs(a.strength - aim) - Math.abs(b.strength - aim)).slice(0, 4), recent = s.games.slice(-3).map((g) => g.foe);
  return near.find((x) => !recent.includes(x.id)) ?? near[0]!;
}

// ---- Openings ----
/** What is learned first: one answer for the most frequent situations, then the rest. */
export const ORDER = ['italienisch', 'london', 'offen', 'caro', 'damengambit', 'sizilianisch', 'london-indisch', 'russisch', 'franzoesisch', 'london-rest', 'carokann', 'skandinavisch', 'flanke'];
/** The openings that go with what the player has chosen, in the order they are learned. */
export const repertoire = (p: Play): Opening[] => ORDER.map((id) => OPENINGS.find((o) => o.id === id)!).filter((o) => fits(o, p));
/** Moves of an opening the player no longer plays stay stored but do not come back. */
const learns = (s: Save, n: Node | undefined): boolean => n !== undefined && fits(n.opening, s.play);
/** How many own moves deep it goes. Below club level games leave the known paths early, tactics help more there. */
export const depthFor = (strength: number): number => (strength < 900 ? 4 : strength < 1200 ? 5 : strength < 1500 ? 7 : 99);
/** How often the start of a line came up in the last own games without the player having learned the answer. */
export interface Met { times: number; last: boolean }
export interface Lesson { opening: string; line: number; name: string; nodes: Node[]; fresh: number; met: Met | null }
const LOOK_BACK = 12;
/** The last position of a game in which it was the player's move and the repertoire has an answer. Null when that answer is learned already. */
export function gapOf(s: Save, g: Pick<Game, 'start' | 'moves' | 'side'>): Node | null {
  if (g.start !== START) return null;
  let pos = readFen(START), at: Node | null = null;
  for (const m of g.moves) {
    if (pos.turn === g.side) {
      const n = nodeAt(g.side, keyOf(pos), s.play);
      if (!n || n.depth >= depthFor(s.rating.m)) break;
      // Before the opponent has moved, nothing is known about what comes up.
      if (n.path.length) at = n;
      if (n.move !== m) break;
    }
    pos = after(pos, m);
  }
  return at && !s.cards[`o:${at.id}`] ? at : null;
}
/**
 * The next line with something new in it, or null when all is known to the depth that helps now. What came up in the own
 * games goes first, the newer the more. Without games it is the order in which the lines help most people. One line can
 * also be asked for, known or not.
 */
export function openingLesson(s: Save, only?: string, line?: number): Lesson | null {
  const gaps = s.games.filter((g) => g.start === START).slice(-LOOK_BACK).reverse().map((g) => ({ id: gapOf(s, g)?.id, theirs: g.moves.slice(0, 16).filter((_, j) => (j % 2 === 0) === (g.side === 'black')) }));
  let best: (Lesson & { w: number }) | null = null, i = 0;
  for (const o of only ? OPENINGS.filter((x) => x.id === only) : repertoire(s.play)) for (const [k, l] of o.lines.entries()) {
    i++;
    if (line !== undefined && k !== line) continue;
    const nodes = lineNodes(s, o, k), fresh = nodes.filter((n) => !s.cards[`o:${n.id}`]).length;
    if (!fresh && line === undefined) continue;
    const hit = gaps.map(({ id }) => id !== undefined && nodes.some((n) => n.id === id)), times = hit.filter(Boolean).length;
    // Several lines may start like that. The one with the moves the opponent went on to play comes first.
    const theirs = nodes.at(-1)?.path.filter((_, j) => (j % 2 === 0) === (o.side === 'black')) ?? [], like = (j: number): number => theirs.filter((m) => gaps[j]!.theirs.includes(m)).length;
    const w = 1.2 / i + hit.reduce((sum, x, ago) => sum + (x ? (1 + 0.1 * like(ago)) * 0.85 ** ago : 0), 0);
    if (!best || w > best.w) best = { opening: o.id, line: k, name: l.name, nodes, fresh, met: times ? { times, last: hit[0]! } : null, w };
  }
  if (!best) return null;
  const { w: _, ...found } = best;
  return found;
}
const FIRST: Record<string, Choice> = { e2e4: 'e4', d2d4: 'd4', e7e5: 'e5', c7c6: 'c6' };
/** What the player really opens with, when that is mostly the other one of the two choices. */
export function taste(s: Save, side: 'white' | 'black'): Choice | null {
  const own = s.games.filter((g) => g.start === START && g.side === side && (side === 'white' || g.moves[0] === 'e2e4')).slice(-8).map((g) => FIRST[g.moves[side === 'white' ? 0 : 1] ?? '']);
  const other = own.filter((x) => x && x !== s.play[side]);
  return other.length >= 4 && other.length > own.length / 2 ? other[0]! : null;
}
/** The own moves of a line, as deep as it helps at this level. */
export const lineNodes = (s: Save, o: Opening, i: number): Node[] => nodesOf(o, o.lines[i]!.moves).filter((n) => n.depth < depthFor(s.rating.m));
const READ = new Map<string, Node[]>();
export function nodesOf(o: Opening, moves: string): Node[] {
  const had = READ.get(o.id + moves);
  if (had) return had;
  let pos = readFen(START);
  const out: Node[] = [], play = { white: o.choice === 'd4' ? 'd4' : 'e4', black: o.choice === 'c6' ? 'c6' : 'e5' } as const;
  for (const step of readLine(moves)) {
    const n = step.why ? nodeAt(o.side, keyOf(pos), play) : undefined;
    if (n) out.push(n);
    pos = after(pos, n?.move ?? uci(pos, step.san));
  }
  READ.set(o.id + moves, out);
  return out;
}
const uci = (pos: Chess, san: string): string => uciOf(pos, parseSan(pos, san) as NormalMove);
/** How many of the moves worth learning at this level are known. Moves that several lines share count once. */
export function known(s: Save, id: string): { have: number; of: number } {
  const o = OPENINGS.find((x) => x.id === id)!, n = new Set(o.lines.flatMap((_, i) => lineNodes(s, o, i).map((x) => x.id)));
  return { have: [...n].filter((x) => s.cards[`o:${x}`]).length, of: n.size };
}
/** How it went with the learned openings in the last real games. Null while there are too few to say anything. */
export function inGames(s: Save): { games: number; right: number; of: number } | null {
  const b = s.games.flatMap((g) => (g.book ? [g.book] : [])).slice(-10);
  return b.length < 3 ? null : { games: b.length, right: b.reduce((n, x) => n + x.right, 0), of: b.reduce((n, x) => n + x.right + (x.missed ? 1 : 0), 0) };
}
export function learned(s: Save, n: Node, right: boolean, now: number): Save {
  const id = `o:${n.id}`, old = s.cards[id];
  return { ...s, cards: { ...s.cards, [id]: { slip: review(old?.slip ?? null, right ? 'right' : 'missed', now) } }, openings: [...new Set([...s.openings, n.opening.id])] };
}
/** Played from memory. More than once a day is allowed, but only the first time each day says something about memory. */
export function recalled(s: Save, n: Node, right: boolean, now: number): Save {
  const old = s.cards[`o:${n.id}`];
  return right && old && dayOf(old.slip.last) === dayOf(now) ? s : learned(s, n, right, now);
}
/** A learned line to be played from memory, from the first move on. */
export interface Run { opening: Opening; line: number; name: string; nodes: Node[]; /** Moves that should come up today. */ due: number }
export const RUNS = 6;
/** The learned lines, those that are closest to being forgotten first. */
export const runs = (s: Save, now: number, only?: string): Run[] => mastered(s, now, only).slice(0, RUNS);
function mastered(s: Save, now: number, only?: string): Run[] {
  const all = (only ? OPENINGS.filter((x) => x.id === only) : repertoire(s.play)).flatMap((opening) => opening.lines.map((l, line) => ({ opening, line, name: l.name, nodes: lineNodes(s, opening, line) })));
  const slips = (x: { nodes: Node[] }): (Slip | undefined)[] => x.nodes.map((n) => s.cards[`o:${n.id}`]?.slip);
  return all.filter((x) => x.nodes.length && slips(x).every(Boolean)).map((x) => ({ ...x, due: slips(x).filter((y) => isDue(y!, now)).length, weakest: Math.min(...slips(x).map((y) => recall(y!, now))) }))
    .sort((a, b) => a.weakest - b.weakest).map(({ weakest: _, ...x }) => x);
}
/**
 * The learned line the opponent goes into in a practice game, so that what was learned comes up. The one that was just
 * practised goes first, whatever its colour. Otherwise it is a line for this colour that never came up so far, the
 * newest first, and then the one closest to being forgotten. Rated games stay as they come.
 */
export function lead(s: Save, side: Color, now: number): Run | null {
  const all = mastered(s, now), at = (x: Run): number => Math.max(...x.nodes.map((n) => s.cards[`o:${n.id}`]!.slip.last)), newest = (l: Run[]): Run | null => [...l].sort((a, b) => at(b) - at(a))[0] ?? null;
  if (s.done.slice(s.done.findLastIndex((x) => x.k === 'game') + 1).some((x) => x.k === 'opening')) return newest(all);
  const mine = all.filter((x) => x.opening.side === side), used = s.games.flatMap((g) => (g.lead ? [g.lead] : [])), open = mine.filter((x) => !used.includes(leadKey(x)));
  return newest(open) ?? mine.find((x) => leadKey(x) !== used.at(-1)) ?? mine[0] ?? null;
}
/** Colours take turns. In a short game the position decides. */
export const sideNext = (s: Save): Color => { const g = s.games.findLast((x) => !x.short); return g ? other(g.side) : 'white'; };
export const leadKey = (x: Pick<Run, 'opening' | 'line'>): string => `${x.opening.id}:${x.line}`;
/** The opponent's next move in that line, as long as the game has followed it. */
export function leadMove(s: Save, l: Pick<Game, 'start' | 'moves' | 'lead'>): string | null {
  const [id, k] = typeof l.lead === 'string' ? l.lead.split(':') : [], o = OPENINGS.find((x) => x.id === id), n = Number(k);
  const path = l.start === START && o?.lines[n] ? lineNodes(s, o, n).at(-1)?.path : undefined;
  return path && l.moves.length < path.length && l.moves.every((m, i) => m === path[i]) ? path[l.moves.length]! : null;
}

/**
 * What of the learned opening came up in a game. It ends with the first own move that differs, or when the opponent leaves
 * the known paths. Another first move is a choice and no mistake.
 */
export function bookOf(s: Save, g: Pick<Game, 'start' | 'moves' | 'side'>): Book | null {
  if (g.start !== START) return null;
  let pos = readFen(START), right = 0;
  for (const [i, m] of g.moves.entries()) {
    if (pos.turn === g.side) {
      const n = nodeAt(g.side, keyOf(pos), s.play);
      if (!n || !s.cards[`o:${n.id}`]) break;
      if (n.move !== m) return n.depth || right ? { right, missed: { id: n.id, n: Math.floor(i / 2) + 1 } } : null;
      right++;
    }
    pos = after(pos, m);
  }
  return right ? { right } : null;
}
/** A move found in a real game is the best test of memory there is, so it counts like one, once a day. */
function remember(s: Save, g: Pick<Game, 'start' | 'moves' | 'side'>, b: Book | null, now: number): Save['cards'] {
  if (!b) return s.cards;
  const cards = { ...s.cards };
  let pos = readFen(START), left = b.right;
  for (const m of g.moves) {
    if (pos.turn === g.side) {
      if (!left--) break;
      const id = `o:${nodeAt(g.side, keyOf(pos), s.play)!.id}`, c = cards[id]!;
      if (dayOf(c.slip.last) < dayOf(now)) cards[id] = { ...c, slip: review(c.slip, 'right', now) };
    }
    pos = after(pos, m);
  }
  if (b.missed) { const id = `o:${b.missed.id}`, c = cards[id]!; cards[id] = { ...c, slip: review(c.slip, 'missed', now) }; }
  return cards;
}

// ---- Basics ----
/** Positions to solve in one lesson. */
export const TRIES = 4;
/** What a lesson says against a kind of mistake in the player's own games. */
const AGAINST: Partial<Record<Cause, string[]>> = { offered: ['wert', 'gedeckt'], overlooked: ['drohung'], unguarded: ['gedeckt'], mate: ['luft', 'rochade'], answer: ['drohung'], missed: ['ungedeckt', 'gabel', 'forcieren'] };
/**
 * The next lesson: what is due, then what helps against the own mistakes, then the first new one. They stand in the
 * order in which one builds on the other, those that ask for more strength wait.
 */
export function basicFor(s: Save, now: number): string | null {
  const fit = LESSONS.filter((l) => l.from <= endingReach(s)), open = (id: string): boolean => fit.some((l) => l.id === id) && !s.basics[id];
  const due = fit.filter((l) => { const x = s.basics[l.id]; return x && isDue(x.slip, now); }), fresh = against(s).find(open) ?? fit.find((l) => open(l.id))?.id;
  // What did not work the last time comes first. Apart from that new and known ones take turns, otherwise repeating would leave no room for the rest.
  const last = Object.values(s.basics).sort((a, b) => b.slip.last - a.slip.last)[0], poor = due.find((l) => { const x = s.basics[l.id]!; return !x.done || x.slip.due - dayOf(x.slip.last) <= 1; });
  return poor?.id ?? (last && last.slip.n > 1 && fresh ? fresh : due[0]?.id ?? fresh ?? null);
}
/** Lessons against the most frequent mistake in the own games. */
export const against = (s: Save): string[] => { const c = s.aim?.cause ?? habits(s.games).find((x) => x.now >= 0.5)?.cause; return (c && AGAINST[c]) ?? []; };
/**
 * After a lesson: most of it right on the first try, and it comes back much later. `at` is where it goes on next time.
 * More of it on the same day is practice: it can be managed by that, but it comes back no later for it.
 */
export function based(s: Save, id: string, right: number, of: number, at: number, now: number): Save {
  const old = s.basics[id], good = right >= of - 1, again = old !== undefined && dayOf(old.slip.last) === dayOf(now);
  return { ...s, basics: { ...s.basics, [id]: { slip: again ? old.slip : review(old?.slip ?? null, good ? 'right' : 'missed', now), done: again ? Math.max(old.done, +good) : (old?.done ?? 0) + +good, at } } };
}
/** One name for a position of a lesson, whatever else the file holds. Kept in `seen` beside the tasks. */
export function placeKey(p: Place): string { let h = 5381; for (const c of `${p.lesson} ${p.fen.split(' ')[0]}`) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return `b:${h.toString(36)}`; }
export const showed = (s: Save, list: readonly Place[], now: number): Save => ({ ...s, seen: { ...s.seen, ...Object.fromEntries(list.map((p) => [placeKey(p), dayOf(now)])) } });
/**
 * The positions of a lesson that come next, from easy to hard, and where it goes on after them. The first time it starts
 * where about three of four succeed at this strength. What was there already comes only when nothing new is left.
 */
export function placesOf(s: Save, all: readonly Place[], id: string, n = TRIES): { list: Place[]; at: number } {
  const own = all.filter((p) => p.lesson === id), fit = own.findIndex((p) => p.level > s.skill.all.m - 250), at = s.basics[id]?.at ?? Math.max(0, Math.min(fit < 0 ? own.length : fit, own.length - 3 * TRIES));
  const turn = own.map((_, i) => ({ p: own[(at + i) % own.length]!, i })), fresh = turn.filter((x) => s.seen[placeKey(x.p)] === undefined), list = [...fresh, ...turn.filter((x) => !fresh.includes(x))].slice(0, n);
  return { list: list.map((x) => x.p), at: at + Math.max(n, ...list.map((x) => x.i + 1)) };
}
/**
 * Eight positions from all lessons of a chapter, and nobody says which lesson it is about: to see that is what a game
 * asks for. Those that fit the strength and were not there yet, never two of a lesson in a row.
 */
export function mixOf(s: Save, all: readonly Place[], chapter: string, r: Rng, n = ROUND): Place[] {
  const c = CHAPTERS.find((x) => x.id === chapter)!, fit = c.lessons.filter((l) => l.from <= endingReach(s)), out: Place[] = [], old = (p: Place): number => +(s.seen[placeKey(p)] !== undefined) * 5000 + Math.abs(p.level - (s.skill.all.m - 200));
  const left = new Map((fit.length > 1 ? fit : c.lessons).map((l) => [l.id, all.filter((p) => p.lesson === l.id).sort((a, b) => old(a) - old(b))]));
  while (out.length < n && [...left.values()].some((x) => x.length)) for (const id of shuffle([...left.keys()], r)) {
    const own = left.get(id)!; if (out.length >= n || !own.length || (out.at(-1)?.lesson === id && [...left].some(([k, x]) => k !== id && x.length))) continue;
    out.push(...own.splice(Math.floor(r() * Math.min(6, own.length)), 1));
  }
  return out;
}
/** Lessons that did not work among the others come back tomorrow, as far as they were there already. */
export const shaky = (s: Save, ids: readonly string[], now: number): Save => ({ ...s, basics: Object.fromEntries(Object.entries(s.basics).map(([id, x]) => [id, ids.includes(id) ? { ...x, slip: review(x.slip, 'missed', now) } : x])) });

// ---- Endgames and famous games ----
/** The first ones are for everybody, the harder ones wait until one is strong enough. */
export const endingReach = (s: Save): number => Math.max(400, s.rating.m + 150);
export function endingFor(s: Save, now: number): string | null {
  const fit = ENDINGS.filter((e) => e.from <= endingReach(s));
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
/** An own mistake as something to solve again. `h` holds the positions up to the one in which it happened. */
export function ownOf(h: readonly Chess[], played: string, last: string | null, a: { better: string; good: string[]; findable: number; line?: readonly string[]; reply?: readonly string[] }, why: Pick<Said, 'motif' | 'text'>, gain: Pick<Said, 'motif' | 'text'>, s: Save, foe: string, now: number): Own {
  // Only lines that show by themselves what is said about them. A mate the engine promises may lie far behind their end.
  const pos = h.at(-1)!, line = a.line?.[0] === a.better && explain(pos, a.line).text === gain.text ? upTo(pos, a.line) : null, reply = a.reply?.length && why.text && blame(fails(pos, played, a.reply)).text === why.text ? upTo(after(pos, played), a.reply) : null;
  return { fen: fenOf(h[Math.max(0, h.length - 2)]!), last: h.length > 1 ? last : null, played, better: a.better, good: a.good, why: why.text, gain: gain.text, ...(line ? { line } : {}), ...(reply ? { reply } : {}), motif: gain.motif ?? why.motif, level: levelFrom(s.rating.m, a.findable), day: dayOf(now), foe };
}
/** Keeps it for tomorrow. The same position is only kept once. */
export function keep(s: Save, own: Own, now: number): Save {
  const pos = own.last ? after(readFen(own.fen), own.last) : readFen(own.fen), id = `m:${keyOf(pos)}`, slip: Slip = { due: dayOf(now) + 1, s: 1, d: 6, n: 1, lapses: 0, last: now };
  return s.cards[id]?.own ? s : { ...s, cards: { ...s.cards, [id]: { slip, own } } };
}
/** The places of a finished game that are worth it. */
export const stopsOf = (s: Save, h: readonly Chess[], g: Pick<Game, 'moves' | 'foe'>, rv: Review, now: number): NonNullable<Game['stops']> =>
  rv.moments.map((m) => ({ ply: m.ply, turning: m.turning, own: ownOf(h.slice(0, m.ply + 1), m.played, m.ply ? g.moves[m.ply - 1]! : null, m, { motif: m.motif, text: m.why }, { motif: m.motif, text: m.gain }, s, g.foe, now) }));

/** The score of a short game: what became of the position. */
export const shortScore = share;
/** Which kind of short game helps most: whoever lets leads slip gets more of them to keep. */
export function moods(s: Save): Record<Mood, number> {
  const g = s.games.slice(-40).filter((x) => !x.short && x.high !== undefined), led = g.filter((x) => x.high! >= AHEAD);
  return { gleich: 1.4, vorn: led.length >= 3 ? 0.6 + 2 * led.filter((x) => x.score < 1).length / led.length : 1, hinten: 0.8 };
}
export interface Finish { score: number; end: string; /** Null when the game was too short to say anything. */ accuracy: { loss: number; moves: number } | null; curve?: number[]; stops?: Game['stops']; tally?: Tally; signs?: Game['signs'] }
/** Only games without help move the strength. Beating somebody in one of those also opens the station. */
export function finished(s: Save, f: Finish, now: number): Save {
  const l = s.live;
  if (!l) return s;
  const day = dayOf(now), foe = stationById(l.foe)!, { seed: _, helped: __, tips: ___, pending: ____, halts = [], saved = [], short, ...play } = l, to = f.curve?.at(-1), book = bookOf(s, l);
  const game: Game = { ...play, ...(book ? { book } : {}), day, score: f.score, end: f.end, loss: f.accuracy?.loss ?? 0, looked: !f.stops?.length, ...(f.tally ? { tally: f.tally } : {}), ...(saved.length ? { saved } : {}), ...(halts.length ? { back: halts.length } : {}), ...(short ? { short: { ...short, ...(to === undefined ? {} : { to: Math.round(to) }) } } : {}), ...(f.curve ? { curve: f.curve.map(Math.round), high: Math.round(Math.max(...f.curve)), low: Math.round(Math.min(...f.curve)) } : {}), ...(f.stops?.length ? { stops: f.stops } : {}), ...(f.signs?.length ? { signs: f.signs } : {}) };
  let { rating, practice, days, stations } = s;
  if (l.rated) {
    rating = rate(rated(s, now), l.strength, f.score, f.accuracy ?? undefined);
    // What a rated game shows is true for practice as well, though less directly.
    practice = { ...practice, m: practice.m + 0.6 * (rating.m - s.rating.m) };
    days = [...days.filter((x) => x.d !== day), { d: day, r: Math.round(rating.m) }];
    const old = stations[foe.id] ?? { tries: 0, won: null };
    stations = { ...stations, [foe.id]: { tries: old.tries + 1, won: old.won ?? (f.score === 1 ? day : null) } };
  }
  // Follows quickly: somebody has a good week, a bad day, or found out how the app works.
  else {
    // In eight moves the stronger one gets ahead less far than in a whole game, so there strength counts for less.
    const foe = short ? practice.m + IN_SHORT * (l.strength - practice.m) : l.strength, x = rate({ ...practice, sd: Math.max(NIMBLE, practice.sd) }, foe, f.score);
    // Eight moves say less than a whole game.
    practice = short ? { ...x, m: (x.m + practice.m) / 2 } : x;
  }
  const next = (f.stops ?? []).reduce<Save>((x, y) => keep(x, y.own, now), { ...s, live: null, games: [...s.games, game], rating, practice, days, stations, cards: remember(s, l, book, now) });
  return did({ ...next, ...follow(next, f.tally, day) }, 'game', now);
}
/** From the points people of two strengths give away per move (`lossAt`), over eight moves. */
const NIMBLE = 125, IN_SHORT = 0.4;
const rated = (s: Save, now: number): Save['rating'] => (s.last ? rested(s.rating, dayOf(now) - s.last) : s.rating);

// ---- What comes next ----
export type Step =
  | { do: 'place' } | { do: 'resume' } | { do: 'look' } | { do: 'rest' } | { do: 'round'; /** Chosen for these eight only, otherwise it is the setting. */ ease?: Ease } | { do: 'focus'; motifs: Motif[]; ease?: Ease } | { do: 'game'; foe: string; kind: Kind }
  | { do: 'opening'; id: string; line?: number } | { do: 'drill'; id?: string } | { do: 'basic'; id: string; /** Only further positions, right after the lesson. */ more?: true } | { do: 'ending'; id: string } | { do: 'classic'; id: string };
/**
 * The one button. A round to warm up, a game, a look back at it, and now and then something new. After a game that ended
 * in an endgame an endgame fits, after one that went wrong early an opening does.
 */
export function next(s: Save, now: number): Step {
  if (s.placed === null) return { do: 'place' };
  if (s.live) return { do: 'resume' };
  const g = s.games.at(-1), today = dayOf(now), done = s.done, last = done.at(-1);
  if (g && !g.looked) return { do: 'look' };
  if (waiting(s, now)) return { do: 'rest' };
  if (!last || last.d !== today) return roundNext(s, now);
  const since = done.slice(done.findLastIndex((x) => x.k === 'game') + 1), rounds = since.filter((x) => x.k === 'round' || x.k === 'focus').length;
  const lessons = done.slice(-4).filter((x) => x.k === 'opening' || x.k === 'basic' || x.k === 'ending' || x.k === 'classic').length;
  if (!lessons && done.length >= 2) { const l = lesson(s, now, g); if (l) return l; }
  if (!rounds) return roundNext(s, now);
  return gameNext(s, now);
}
/** Every fourth round is for the weak points. The mixed ones already have more of them. */
function roundNext(s: Save, now: number): Step {
  const last = s.done.filter((x) => x.k === 'round' || x.k === 'focus').slice(-3), w = weak(s, now);
  return w.length && last.length === 3 && last.every((x) => x.k === 'round') ? { do: 'focus', motifs: w } : { do: 'round' };
}
/**
 * Practice, rated and short games take turns. The first one is for getting to know each other. After a lost game comes a
 * short one with help first, because many stop after a loss. The rated game that was due then follows it.
 */
export function kindNext(s: Save): Kind {
  const g = s.games.at(-1), k = g && kindOf(g), since = s.games.slice(s.games.findLastIndex((x) => x.rated) + 1);
  if (!k) return 'practice';
  if (k !== 'short' && (k === 'rated' || g.score === 0)) return 'short';
  return since.some((x) => kindOf(x) === 'practice') ? 'rated' : 'practice';
}
export const gameNext = (s: Save, now: number): Step & { do: 'game' } => { const kind = kindNext(s); return { do: 'game', foe: kind === 'rated' ? foeFor(s).id : kind === 'short' ? shortFoe(s, now) : partnerFor(s).id, kind }; };
/** Where a short game goes back to an own one, the same opponent sits there again. */
export const shortFoe = (s: Save, now: number): string => leadOf(s, now)?.foe ?? partnerFor(s).id;
function lesson(s: Save, now: number, g: Game | undefined): Step | null {
  const o = openingLesson(s), b = basicFor(s, now), e = endingFor(s, now), c = classicFor(s), old = runs(s, now).reduce((n, x) => n + x.due, 0), kinds = s.done.filter((x) => ['opening', 'basic', 'ending', 'classic'].includes(x.k)).map((x) => x.k);
  const options: { step: Step; w: number }[] = [];
  // What never came gets more urgent with every other lesson, otherwise five kinds would push one out for good.
  const ago = (k: string): number => { const i = kinds.lastIndexOf(k as 'opening'); return i < 0 ? Math.max(4, kinds.length + 1) : kinds.length - i; };
  // What came up in the own games is worth more than what might come up one day.
  if (o) options.push({ step: { do: 'opening', id: o.opening, line: o.line }, w: ago('opening') + 1.5 + (o.met ? (o.met.last ? 2 : 1) : 0) + (o.opening === repertoire(s.play)[0]!.id ? 1 : 0) });
  // A learned move that was missing in the last game: that line once more, before anything new.
  const slip = g?.book?.missed && nodeById(g.book.missed.id), fixed = s.done.slice(s.done.findLastIndex((x) => x.k === 'game') + 1).some((x) => x.k === 'opening');
  if (slip && !fixed && learns(s, slip)) options.push({ step: { do: 'opening', id: slip.opening.id, line: Math.max(0, slip.opening.lines.findIndex((l) => l.name === slip.line)) }, w: ago('opening') + 5 });
  // Among the tasks there is hardly ever room for them. Playing the lines from the start is quicker anyway.
  if (old >= 3) options.push({ step: { do: 'drill' }, w: ago('opening') + 2 });
  // The first lessons are what everything else rests on, and those against an own mistake come at the right time.
  if (b) options.push({ step: { do: 'basic', id: b }, w: ago('basic') + 1.2 + (against(s).includes(b) && !s.basics[b] ? 1 : 0) });
  if (e) options.push({ step: { do: 'ending', id: e }, w: ago('ending') + (g && g.moves.length > 70 ? 2 : 0) });
  if (c) options.push({ step: { do: 'classic', id: c }, w: ago('classic') * 0.8 });
  return options.sort((a, b) => b.w - a.w)[0]?.step ?? null;
}
/** What will be recommended once this step is done. Null when that depends on how it goes. */
export function nextAfter(s: Save, x: Step, now: number): Step | null {
  if (x.do === 'place' || s.placed === null) return null;
  const games = s.games.map((g) => ({ ...g, looked: true }));
  // The look back belongs to its game and is no step of its own.
  if (x.do === 'look') return next({ ...s, games }, now);
  const k = x.do === 'resume' ? 'game' : x.do === 'drill' ? 'opening' : x.do === 'rest' ? (s.paused?.motifs ? 'focus' : 'round') : x.do, { paused: _, ...rest } = s;
  return next(did({ ...rest, live: null, games }, k, now), now);
}
export const did = (s: Save, k: Save['done'][number]['k'], now: number): Save => ({ ...s, done: [...s.done, { k, d: dayOf(now) }].slice(-KEEP_DONE), last: dayOf(now) });
/** What can be chosen for practice, always in the same places. Smothered mate is a mate and too rare to stand alone. */
export const CHOICES: readonly Motif[][] = [['fork'], ['pin'], ['skewer'], ['discovered'], ['double'], ['guardGone'], ['trapped'], ['free'], ['promotes'], ['offer'], ['mate', 'smothered'], ['backRank']];
export { AHEAD, chance, leadOf, stationById };
