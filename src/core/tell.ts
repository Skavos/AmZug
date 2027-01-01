import type { Chess } from 'chessops/chess';
import type { Role, Square } from 'chessops/types';
import { castlingSide } from 'chessops/chess';
import { kingCastlesTo, makeSquare } from 'chessops/util';
import { after, moveOf } from './chess.ts';

/**
 * Moves in plain words. Signs like `Sxe6` are only read by people who have learned them, so the app never shows them:
 * in a text a move has a piece, a verb and a square, on a button it is the piece itself.
 */
export type Words = Record<Role, string>;
export const NOUN: Words = { pawn: 'Bauer', knight: 'Springer', bishop: 'Läufer', rook: 'Turm', queen: 'Dame', king: 'König' };
export const DER: Words = { pawn: 'der Bauer', knight: 'der Springer', bishop: 'der Läufer', rook: 'der Turm', queen: 'die Dame', king: 'der König' };
export const DEN: Words = { pawn: 'den Bauern', knight: 'den Springer', bishop: 'den Läufer', rook: 'den Turm', queen: 'die Dame', king: 'den König' };
export const DEIN: Words = { pawn: 'dein Bauer', knight: 'dein Springer', bishop: 'dein Läufer', rook: 'dein Turm', queen: 'deine Dame', king: 'dein König' };
export const DEINEN: Words = { pawn: 'deinen Bauern', knight: 'deinen Springer', bishop: 'deinen Läufer', rook: 'deinen Turm', queen: 'deine Dame', king: 'deinen König' };
const DEM: Words = { pawn: 'dem Bauern', knight: 'dem Springer', bishop: 'dem Läufer', rook: 'dem Turm', queen: 'der Dame', king: 'dem König' };
export const SEIN: Words = { pawn: 'sein Bauer', knight: 'sein Springer', bishop: 'sein Läufer', rook: 'sein Turm', queen: 'seine Dame', king: 'sein König' };
export const SEINEN: Words = { pawn: 'seinen Bauern', knight: 'seinen Springer', bishop: 'seinen Läufer', rook: 'seinen Turm', queen: 'seine Dame', king: 'seinen König' };
export const EINEN: Words = { pawn: 'einen Bauern', knight: 'einen Springer', bishop: 'einen Läufer', rook: 'einen Turm', queen: 'eine Dame', king: 'einen König' };
const ZUR: Words = { pawn: '', knight: 'zum Springer', bishop: 'zum Läufer', rook: 'zum Turm', queen: 'zur Dame', king: '' };
export const up = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

/** What a move does, read off the board. `from` is only named when another piece of the same kind could go there too. */
export interface Deed { role: Role; from: Square; to: Square; /** The piece it takes, and where that stood. */ took: Role | null; at: Square; /** What the pawn becomes. */ grows: Role | null; castles: 'kurz' | 'lang' | null; twin: boolean; mate: boolean }
export function deed(pos: Chess, uci: string): Deed {
  const m = moveOf(pos, uci), role = pos.board.getRole(m.from)!, side = castlingSide(pos, m), us = pos.turn;
  const passing = role === 'pawn' && (m.from & 7) !== (m.to & 7) && !pos.board.occupied.has(m.to), at = passing ? (m.from & 56) | (m.to & 7) : m.to;
  const twin = role !== 'pawn' && role !== 'king' && [...pos.board.pieces(us, role)].some((sq) => sq !== m.from && pos.dests(sq).has(m.to));
  return { role, from: m.from, to: side ? kingCastlesTo(us, side) : m.to, took: side ? null : passing ? 'pawn' : pos.board.getRole(m.to) ?? null, at, grows: m.promotion ?? null, castles: side ? (side === 'h' ? 'kurz' : 'lang') : null, twin, mate: after(pos, uci).isCheckmate() };
}
/** As a heading: `Springer nach f3`, `Dame schlägt auf d5`. */
export function tell(pos: Chess, uci: string): string {
  const d = deed(pos, uci);
  if (d.castles) return d.castles === 'kurz' ? 'Kurze Rochade' : 'Lange Rochade';
  const who = d.twin ? `${NOUN[d.role]} von ${makeSquare(d.from)}` : NOUN[d.role];
  return `${who} ${d.took ? 'schlägt auf' : 'nach'} ${makeSquare(d.to)}${d.grows ? ` und wird ${ZUR[d.grows]}` : ''}`;
}
/** After a word like `dann`: `zieht der Springer nach f3`, `schlägt dein Turm die Dame auf d5`. `mine`: the player moves. */
export function verb(d: Deed, mine: boolean): string {
  const who = `${(mine ? DEIN : DER)[d.role]}${d.twin ? ` von ${makeSquare(d.from)}` : ''}`, to = makeSquare(d.to);
  if (d.castles) return `${mine ? 'rochierst du' : 'rochiert der Gegner'}`;
  if (d.grows) return `${d.took ? 'schlägt' : 'zieht'} ${who} ${d.took ? 'auf' : 'nach'} ${to} und wird ${ZUR[d.grows]}`;
  return d.took ? `schlägt ${who} ${(mine ? DEN : DEINEN)[d.took]} auf ${makeSquare(d.at)}` : `zieht ${who} nach ${to}`;
}
/** A sentence of its own: `Der Springer schlägt deinen Turm auf e5.` */
export function does(pos: Chess, uci: string, mine: boolean): string {
  const d = deed(pos, uci), x = verb(d, mine), i = x.indexOf(' ');
  if (d.castles) return mine ? 'Du rochierst.' : 'Der Gegner rochiert.';
  // `schlägt der Springer deinen …` becomes `Der Springer schlägt deinen …`.
  const who = `${(mine ? DEIN : DER)[d.role]}${d.twin ? ` von ${makeSquare(d.from)}` : ''}`;
  return `${up(who)} ${x.slice(0, i)}${x.slice(i + 1 + who.length)}.`;
}
/** To advise against it: `Den König nach d2 zu ziehen`, `Mit dem König den Turm auf d2 zu schlagen`. */
export function doing(d: Deed): string {
  if (d.castles) return 'Hier zu rochieren';
  const from = d.twin ? ` von ${makeSquare(d.from)}` : '';
  return d.took ? `Mit ${DEM[d.role]}${from} ${DEN[d.took]} auf ${makeSquare(d.at)} zu schlagen` : `${up(DEN[d.role])}${from} nach ${makeSquare(d.to)} zu ziehen`;
}
/** Texts that were stored before moves were written out still hold signs like these. */
export const SIGNS = /(?<![\wäöüß])(?:O-O(?:-O)?|[SLTDK][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])(?:=[SLTD])?(?!\w)/;
