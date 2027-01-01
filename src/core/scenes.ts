import { other, read, type Chess, type Color } from './chess.ts';
import type { Rng } from './rng.ts';
import { material } from './facts.ts';
import { DEN, several } from './why.ts';
import type { Role } from 'chessops/types';

/**
 * Short games start in the middle of one. That way a few minutes hold what otherwise takes a quarter of an hour, and
 * what somebody finds hard can be practised on purpose: making something of a level position, keeping a lead, holding on.
 */
export type Mood = 'gleich' | 'vorn' | 'hinten';
export interface Scene { id: string; mood: Mood; /** Strength of the people whose game this was. */ level: number; /** Points of the side to move, which is the player. */ from: number; fen: string }
/** Own moves in a short game. */
export const SHORT = 8;

export const readScenes = (text: string): Scene[] => text.trim().split('\n').map((l) => { const [id, mood, level, from, fen] = l.split('\t') as [string, Mood, string, string, string]; return { id, mood, level: Number(level), from: Number(from), fen }; });
export const writeScene = (x: Scene): string => [x.id, x.mood, x.level, x.from, x.fen].join('\t');
export function pickScene(all: readonly Scene[], strength: number, weights: Record<Mood, number>, played: readonly string[], r: Rng): Scene {
  const fit = [...all].filter((x) => !played.includes(x.id)), list = fit.length ? fit : [...all];
  let mood: Mood = 'gleich', sum = 0;
  for (const k of ['gleich', 'vorn', 'hinten'] as const) { if (!list.some((x) => x.mood === k)) continue; sum += weights[k]; if (r() * sum < weights[k]) mood = k; }
  const near = list.filter((x) => x.mood === mood).sort((a, b) => Math.abs(a.level - strength) - Math.abs(b.level - strength)).slice(0, 12);
  return near[Math.floor(r() * near.length)]!;
}

const ROLES: Role[] = ['queen', 'rook', 'bishop', 'knight', 'pawn'];
/** What one side has more than the other, piece by piece. */
export function extra(pos: Chess, side: Color): { mine: Role[]; theirs: Role[] } {
  const n = (c: Color, r: Role): number => pos.board.pieces(c, r).size(), foe = side === 'white' ? 'black' : 'white', mine: Role[] = [], theirs: Role[] = [];
  for (const r of ROLES) { const d = n(side, r) - n(foe, r); for (let i = 0; i < Math.abs(d); i++) (d > 0 ? mine : theirs).push(r); }
  return { mine, theirs };
}
const START: [Role, number][] = [['pawn', 8], ['knight', 2], ['bishop', 2], ['rook', 2], ['queen', 1]];
/** What is no longer on the board, and how many points the player is ahead. A pawn that became a piece was not taken. */
export function taken(pos: Chess, side: Color): { mine: Role[]; theirs: Role[]; more: number } {
  const gone = (c: Color): Role[] => { const n = (r: Role): number => pos.board.pieces(c, r).size(), grown = START.slice(1).reduce((s, [r, k]) => s + Math.max(0, n(r) - k), 0); return START.flatMap(([r, k]) => Array<Role>(Math.max(0, k - n(r) - (r === 'pawn' ? grown : 0))).fill(r)); };
  const foe = other(side);
  return { mine: gone(side), theirs: gone(foe), more: material(pos.board, side) };
}
/** Who has more on the board, in one sentence. Empty when it is the same. */
export function pieces(pos: Chess, side: Color): string {
  const { mine, theirs } = extra(pos, side), what = (r: Role[]): string => several(r, EINEN_MEHR);
  return mine.length && theirs.length ? `Du hast ${what(mine)} mehr, der Gegner ${what(theirs)}.` : mine.length ? `Du hast ${what(mine)} mehr.` : theirs.length ? `Dir ${theirs.length > 1 ? 'fehlen' : 'fehlt'} ${several(theirs, EIN)}.` : '';
}
/** The position in one sentence, then the aim. Both are true for every scene, `tests/scenes.test.ts` looks. */
export function brief(x: Scene): { head: string; text: string } {
  const pos = read(x.fen), mat = pieces(pos, pos.turn) || 'Beide haben gleich viel.';
  return x.mood === 'gleich' ? { head: 'Ausgeglichen', text: `${mat} Spiel auf Vorteil.` } : x.mood === 'vorn' ? { head: 'Du stehst besser', text: `${mat} Behalte den Vorteil.` } : { head: 'Du stehst schlechter', text: `${mat} Verteidige dich.` };
}
/** The same for a place from an own game, and what became of it then. */
export const briefOwn = (fen: string, from: number, foe: string, score: number): { head: string; text: string } => { const pos = read(fen); return { head: `Du stehst ${stands(from)}`, text: `${pieces(pos, pos.turn) || 'Beide haben gleich viel.'} Die Partie gegen ${foe} ${score ? 'wurde danach remis' : 'hast du danach verloren'}.` }; };
const EINEN_MEHR: Record<Role, string> = { ...DEN, pawn: 'einen Bauern', knight: 'einen Springer', bishop: 'einen Läufer', rook: 'einen Turm', queen: 'eine Dame' };
const EIN: Record<Role, string> = { pawn: 'ein Bauer', knight: 'ein Springer', bishop: 'ein Läufer', rook: 'ein Turm', queen: 'eine Dame', king: '' };

/** How a position stands, in words. */
export const stands = (points: number): string => (points > 88 ? 'klar besser' : points >= 60 ? 'besser' : points > 40 ? 'ausgeglichen' : points >= 12 ? 'schlechter' : 'klar schlechter');
/** Less than this nobody notices over the board. */
export const SAME = 8;
export type Course = 'besser' | 'gehalten' | 'schlechter';
export const course = (from: number, to: number): Course => (to - from >= SAME ? 'besser' : to - from <= -SAME ? 'schlechter' : 'gehalten');
/** The same as a share of a game won, so the strength of the opponent can follow it. */
export const share = (from: number, to: number): number => Math.max(0, Math.min(1, 0.5 + (to - from) / 70));
