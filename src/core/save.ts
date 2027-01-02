import { CAUSES, type Aim, type Cause, type Reached, type Tally } from './aim.ts';
import { after, read as readFen, type Role } from './chess.ts';
import { STATIONS } from './foes.ts';
import { dayOf, times, type Slip } from './memory.ts';
import { newRating, type Rating } from './rating.ts';
import { newSkill, type Skill } from './skill.ts';
import type { Play } from './openings.ts';
import type { Play as Played } from './review.ts';
import { SIGNS, type Sign } from './steps.ts';
import { NAME, type Motif } from './why.ts';

export const KEY = 'amzug';
export const FORMAT = 'amzug-spielstand';
export type Ease = 'locker' | 'normal' | 'fordernd';

/** A mistake from an own game, kept so it can be solved again. */
export interface Own { fen: string; last: string | null; played: string; better: string; good: string[]; why: string; gain: string; /** The better line and the answer to the mistake, to look at move by move. Absent in older saves, and when they do not show what the sentence says. */ line?: string[]; reply?: string[]; motif: Motif | null; level: number; day: number; foe: string }
/**
 * Something that comes back: `id` is `t:` and a task, `l:` and the trick of a missed task, `o:` and an opening move,
 * `m:` and an own mistake. `task` is the task itself, where it came from the supply and may be gone.
 */
export interface Card {
  slip: Slip;
  own?: Own;
  task?: string;
  /** A delayed application in a different position. Independent of the original position's memory schedule. */
  transfer?: { step: 'chance' | 'trap' | 'done'; due: number };
}
/** A game from the middle on: where it started and how it stood. Seen from the player, in points of a hundred. */
export interface Short { scene: string; from: number; to?: number; /** The own game it comes from: against whom, and how that one ended. */ was?: { foe: string; score: number } }
export type Kind = 'short' | 'practice' | 'rated';
export const kindOf = (g: { rated: boolean; short?: Short }): Kind => (g.rated ? 'rated' : g.short ? 'short' : 'practice');
/** What of the learned opening was played in a game: how many moves right, and the first one that was not. */
export interface Book { right: number; missed?: { id: string; n: number } }
export interface Game extends Played { /** The learned line the opponent went into. */ lead?: string; /** Half moves before which thinking was worth it, see `care.ts`. */ hard?: number[]; book?: Book; short?: Short; tally?: Tally; /** What was still there because a move was taken back after Halt. */ saved?: Role[]; /** Own moves that were taken back. */ back?: number; /** Most and least points on the way. */ high?: number; low?: number; foe: string; strength: number; rated: boolean; day: number; /** 1, 0.5, 0. */ score: number; /** How it ended, for the list. */ end: string; /** Points given away per move. */ loss: number; looked: boolean; /** Points after every half move and the places worth a second look. Only kept for the last games. */ curve?: number[]; stops?: { ply: number; own: Own; turning: boolean }[]; /** Moves worth a sign, by the number of the half move. */ signs?: { n: number; is: Sign }[] }
/** A mistake taken back after Halt: the number of the half move and what kind it was. */
export interface Stopped { n: number; cause: Cause }
export interface Live extends Played { pending?: { end: string; score: number; at: number }; lead?: string; hard?: number[]; /** From when there were tips in games. Still read, no longer written. */ tips?: number[]; short?: Short; foe: string; /** Fixed before the first move. */ strength: number; rated: boolean; /** Seed of the opponent, so a restart does not change its mind. */ seed: number; helped: number; /** What Halt stopped, one for each move, and what it kept. */ halts?: Stopped[]; saved?: Role[] }
export type Doing = 'round' | 'focus' | 'game' | 'opening' | 'basic' | 'ending' | 'classic';

/** One of the eight tasks of a round: its card or its text, see `itemsOf` in `plan.ts`. */
export interface Left { id: string; back: boolean; like?: true; transfer?: string; /** The task itself, its file may be gone by then. */ task?: string }
/**
 * Eight tasks that were left before the end. Every answer in it has counted already, this only says where to go on.
 * `marks`: what has been answered, solved at once or not. `other`: solved with another good move than the one meant.
 */
export interface Paused { at: number; ease: Ease; motifs: Motif[] | null; items: Left[]; marks: boolean[]; other: number[]; /** The skill before the first of them, for the end page. */ before: Skill }

export interface Save {
  format: typeof FORMAT;
  v: 1;
  /** Null until the first start is through. */
  placed: number | null;
  /** First, graded attempts only. Absent in older backups. */
  placement?: boolean[];
  /** The first opponent that fits this player. In the code an opponent is a station, the saved names stay. */
  entry: string;
  ease: Ease;
  skill: Skill;
  rating: Rating;
  /** How well the player does in practice games, where help is allowed. Only used to choose the strength of the opponent. */
  practice: Rating;
  /** Strength at the end of each day with a rated game. */
  days: { d: number; r: number }[];
  /** Day on which anything was done last. */
  last: number;
  cards: Record<string, Card>;
  /** Tasks already seen and the day. */
  seen: Record<string, number>;
  /** The plan for the next games, and those that worked. */
  aim: Aim | null;
  reached: Reached[];
  /** Openings being learned, and what the player opens with. */
  openings: string[];
  play: Play;
  endings: Record<string, { slip: Slip; done: number }>;
  /** Lessons of the basics. `at`: how many of its positions have been shown. */
  basics: Record<string, { slip: Slip; done: number; at: number }>;
  classics: Record<string, { found: number; of: number }>;
  stations: Record<string, { tries: number; won: number | null }>;
  games: Game[];
  live: Live | null;
  /** Absent when no tasks are waiting, and in older backups. */
  paused?: Paused;
  /** What was done last, newest at the end. */
  done: { k: Doing; d: number }[];
  /** Usual seconds for a task, a slow average. */
  pace: number;
  tasks: number;
  sound: boolean;
  buzz: boolean;
}
export const fresh = (): Save => ({
  format: FORMAT, v: 1, placed: null, entry: STATIONS[0]!.id, ease: 'normal', skill: newSkill(1000), rating: newRating(1000), practice: newRating(1000), days: [], last: 0, cards: {}, seen: {}, aim: null, reached: [], openings: [], play: { white: 'e4', black: 'e5' }, endings: {}, basics: {}, classics: {},
  stations: {}, games: [], live: null, done: [], pace: 14, tasks: 0, sound: true, buzz: true,
});

const isRecord = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isLine = (x: unknown): x is string[] => Array.isArray(x) && x.every((m) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(m));
const belief = (x: unknown): boolean => isRecord(x) && num(x.m) && num(x.v) && x.v >= 0;
function playable(g: Live): boolean {
  if (!STATIONS.some(x => x.id === g.foe) || !['white', 'black'].includes(g.side)) return false;
  try {
    let pos = readFen(g.start);
    for (const move of g.moves) pos = after(pos, move);
    return true;
  } catch { return false; }
}
const isSlip = (x: unknown): x is Slip => isRecord(x) && ['due', 's', 'd', 'n', 'lapses', 'last'].every((k) => num(x[k]));
const keep = <T>(o: unknown, ok: (x: T) => boolean): Record<string, T> => (isRecord(o) ? Object.fromEntries(Object.entries(o as Record<string, T>).filter(([, x]) => ok(x))) : {});

/** Anything odd in it, and the tasks simply start anew. Nothing is lost by that, every answer has counted. */
const isPaused = (x: unknown): x is Paused => isRecord(x) && num(x.at) && ['locker', 'normal', 'fordernd'].includes(x.ease as string) && isRecord(x.before) && belief(x.before.all) && isRecord(x.before.by) && Object.values(x.before.by).every(belief)
  && (x.motifs === null || (Array.isArray(x.motifs) && x.motifs.every((m: unknown) => typeof m === 'string' && Object.hasOwn(NAME, m))))
  && Array.isArray(x.items) && x.items.length <= 20 && x.items.every((i: unknown) => isRecord(i) && typeof i.id === 'string' && typeof i.back === 'boolean' && ['task', 'transfer'].every((k) => i[k] === undefined || typeof i[k] === 'string'))
  && Array.isArray(x.marks) && x.marks.length > 0 && x.marks.length < x.items.length && x.marks.every((m: unknown) => typeof m === 'boolean') && Array.isArray(x.other) && x.other.every(num);

/** Reads a stored or pasted state. Broken parts fall back one by one, null when it is something else entirely. */
export function read(text: string | null): Save | null {
  if (!text) return null;
  let o: Partial<Save>;
  try { o = JSON.parse(text) as Partial<Save>; } catch { return null; }
  if (!isRecord(o) || o.format !== FORMAT) return null;
  const f = fresh(), s: Save = { ...f, ...(o as Save), v: 1 };
  if (!num(s.placed)) s.placed = null;
  if (s.placed !== null || !Array.isArray(s.placement) || !s.placement.every(x => typeof x === 'boolean')) delete s.placement;
  if (!STATIONS.some((x) => x.id === s.entry)) s.entry = f.entry;
  if (!['locker', 'normal', 'fordernd'].includes(s.ease)) s.ease = 'normal';
  if (!isRecord(s.rating) || !num(s.rating.m) || !num(s.rating.sd) || !num(s.rating.n)) s.rating = f.rating;
  if (!isRecord(s.practice) || !num(s.practice.m) || !num(s.practice.sd) || !num(s.practice.n)) s.practice = { ...s.rating };
  if (!isRecord(s.skill) || !belief(s.skill.all) || !isRecord(s.skill.by)) s.skill = f.skill;
  for (const [motif, x] of Object.entries(s.skill.by)) {
    if (!Object.hasOwn(NAME, motif) || !belief(x) || !num(x.n) || !num(x.right)) delete s.skill.by[motif as Motif];
  }
  if (!belief(s.skill.traps)) delete s.skill.traps;
  s.cards = keep<Card>(s.cards, (c) => isRecord(c) && isSlip(c.slip) && (c.task === undefined || typeof c.task === 'string') && (!c.own || (Array.isArray(c.own.good) && typeof c.own.fen === 'string')));
  for (const card of Object.values(s.cards)) {
    for (const k of ['line', 'reply'] as const) if (card.own?.[k] !== undefined && !isLine(card.own[k])) delete card.own[k];
    const x = card.transfer;
    if (x !== undefined && (!card.own?.motif || !isRecord(x) || !['chance', 'trap', 'done'].includes(x.step) || !Number.isSafeInteger(x.due))) delete card.transfer;
  }
  if (!isRecord(s.play) || !['e4', 'd4'].includes(s.play.white) || !['e5', 'c6'].includes(s.play.black)) s.play = f.play;
  s.endings = keep<{ slip: Slip; done: number }>(s.endings, (e) => isRecord(e) && isSlip(e.slip));
  s.basics = keep<{ slip: Slip; done: number; at: number }>(s.basics, (e) => isRecord(e) && isSlip(e.slip) && num(e.done) && num(e.at));
  s.classics = keep<{ found: number; of: number }>(s.classics, (e) => isRecord(e) && num(e.found) && num(e.of));
  s.stations = keep<{ tries: number; won: number | null }>(s.stations, (e) => isRecord(e) && num(e.tries));
  s.seen = keep<number>(s.seen, num);
  if (!isRecord(s.aim) || !CAUSES.includes(s.aim.cause) || !['before', 'own', 'slips'].every((k) => num((s.aim as unknown as Record<string, unknown>)[k]))) s.aim = null;
  for (const k of ['days', 'openings', 'games', 'done', 'reached'] as const) if (!Array.isArray(s[k])) (s[k] as unknown[]) = [];
  s.days = s.days.filter(x => isRecord(x) && Number.isSafeInteger(x.d) && num(x.r) && x.r >= 0 && x.r <= 10000);
  s.done = s.done.filter(x => isRecord(x) && num(x.d) && ['round', 'focus', 'game', 'opening', 'basic', 'ending', 'classic'].includes(x.k));
  s.openings = s.openings.filter(x => typeof x === 'string');
  s.games = s.games.filter((g) => isRecord(g) && Array.isArray(g.moves) && Array.isArray(g.times) && typeof g.start === 'string');
  s.reached = s.reached.filter((x) => isRecord(x) && CAUSES.includes(x.cause) && num(x.before) && num(x.after));
  s.games = s.games.map((g) => { if (!g.tally || (isRecord(g.tally) && isRecord(g.tally.slips) && num(g.tally.own) && num(g.tally.clean) && num(g.tally.given) && num(g.tally.taken))) return g; const { tally: _, ...rest } = g; return rest; });
  s.games = s.games.map((g) => { if (g.hard === undefined || (Array.isArray(g.hard) && g.hard.every(num))) return g; const { hard: _, ...rest } = g; return rest; });
  s.games = s.games.map((g) => { if (g.signs === undefined || (Array.isArray(g.signs) && g.signs.every((x: unknown) => isRecord(x) && num(x.n) && SIGNS.includes(x.is as Sign)))) return g; const { signs: _, ...rest } = g; return rest; });
  if (isRecord(s.live) && s.live.hard !== undefined && !(Array.isArray(s.live.hard) && s.live.hard.every(num))) s.live = { ...s.live, hard: [] };
  if (isRecord(s.live) && s.live.tips !== undefined && !(Array.isArray(s.live.tips) && s.live.tips.every(num))) s.live = { ...s.live, tips: [] };
  if (!isRecord(s.live) || !Array.isArray(s.live.moves) || !Array.isArray(s.live.times) || !num(s.live.strength) || !playable(s.live)) s.live = null;
  const result = s.live?.pending;
  if (s.live && result !== undefined && (!isRecord(result) || !num(result.at) || !num(result.score) || result.score < 0 || result.score > 1 ||
      !['mate', 'stalemate', 'material', 'repetition', 'fifty', 'resign', 'short', 'draw'].includes(result.end))) delete s.live.pending;
  if (!isPaused(s.paused)) delete s.paused;
  for (const k of ['last', 'pace', 'tasks'] as const) if (!num(s[k])) s[k] = f[k];
  return s;
}
/** All apps share the browser's storage, so old things go once they no longer help. */
/** An own mistake comes back until it was found this often, on different days. */
export const OWN = 2;
export const KEEP_GAMES = 150, KEEP_LOOKS = 12;
/** Long enough that every kind of lesson has its turn. */
export const KEEP_DONE = 60;
export function trim(s: Save, now: number): Save {
  const day = dayOf(now), seen = Object.entries(s.seen).filter(([, d]) => day - d < 400);
  // An own mistake that was found often enough still counts for the weak points for a while.
  const cards = Object.entries(s.cards).filter(([, c]) => !(c.own && times(c.slip) >= OWN && day - c.own.day > 60));
  return { ...s, games: s.games.slice(-KEEP_GAMES).map((g, i, all) => { if (i >= all.length - KEEP_LOOKS || !g.curve) return g; const { curve: _, stops: __, signs: ___, ...rest } = g; return rest; }), done: s.done.slice(-KEEP_DONE), days: s.days.slice(-400), seen: Object.fromEntries(seen), cards: Object.fromEntries(cards) };
}
