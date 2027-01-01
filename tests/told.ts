import { Chess as Other, type Color as C, type PieceSymbol, type Square as Sq } from 'chess.js';
import { SIGNS } from '../src/core/tell.ts';

/**
 * Reads a German sentence about a position and compares it with the board, using another chess library. It knows how the
 * app speaks: `dein` is the player, `der` and `sein` are the opponent, a move has a piece, a verb and a square.
 */
const ROLE: Record<string, PieceSymbol> = { Bauer: 'p', Bauern: 'p', Springer: 'n', Läufer: 'b', Turm: 'r', Dame: 'q', König: 'k' };
const A = '(dein(?:en?|em|er)?|sein(?:en?)?|de[rnm]|die)', F = '(Bauern?|Springer|Läufer|Turm|Dame|König)', S = '([a-h][1-8])';
const flip = (c: C): C => (c === 'w' ? 'b' : 'w');
export interface Played { was: Other; is: Other; role: PieceSymbol; by: C; from: Sq; to: Sq; took?: PieceSymbol; at: Sq; grows?: PieceSymbol; castles: boolean }

/** The line as the other library plays it. */
export function replay(fen: string, line: readonly string[]): Played[] {
  const g = new Other(fen);
  return line.map((u) => {
    const was = new Other(g.fen()), m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), ...(u[4] ? { promotion: u[4] } : {}) });
    return { was, is: new Other(g.fen()), role: m.piece, by: m.color, from: m.from, to: m.to, ...(m.captured ? { took: m.captured } : {}), at: (m.isEnPassant() ? `${m.to[0]}${m.from[1]}` : m.to) as Sq, ...(m.promotion ? { grows: m.promotion } : {}), castles: m.isKingsideCastle() || m.isQueensideCastle() };
  });
}
/**
 * What is wrong with this text, seen by `mine`. `now` is the move it stands beside, `all` the whole line: words like
 * `danach` or `dann` may speak of what comes later, everything else only of this move.
 */
export function untrue(text: string, all: readonly Played[], now: number, mine: C): { bad: string[]; pieces: number; moves: number } {
  const bad: string[] = []; let pieces = 0, moves = 0;
  if (SIGNS.test(text)) bad.push(`${text}: Zug in Zeichen`);
  for (const sentence of text.split(/(?<=[.!?]) /).filter(Boolean)) {
    const ahead = /\b(?:danach|dann|später|noch|durch|du (?:gewinnst|verlierst)|(?:gewinnst|verlierst) du)\b|^Schlägt /i.test(sentence) || /^(?:Danach|Später)/.test(text), own = (x: string): C => (/^dein/i.test(x) ? mine : flip(mine));
    const near = ahead ? all.slice(now) : all.slice(now, now + 1);
    for (const m of sentence.matchAll(new RegExp(`${A} ${F}(?! von)(?: auf ${S})?`, 'gi'))) {
      pieces++;
      const c = own(m[1]!), role = ROLE[m[2]!]!, on = m[3] as Sq | undefined, is = (b: Other): boolean => (on ? b.get(on)?.type === role && b.get(on)?.color === c : b.board().flat().some((x) => x?.type === role && x.color === c));
      // `Den König nach f2 zu ziehen` is what the player could do, and is looked at below.
      if (m.index < 5 && / zu (?:schlagen|ziehen)\b/.test(sentence)) continue;
      if (on && new RegExp(`auf ${on} und wird`).test(sentence)) continue;
      if (!near.some((x) => is(x.was) || is(x.is))) bad.push(`${sentence}: ${m[0]}`);
    }
    const said = (what: string, fits: (x: Played) => boolean): void => { moves++; if (!near.some(fits)) bad.push(`${sentence}: ${what}`); };
    for (const m of sentence.matchAll(new RegExp(`(?:Du schlägst|schlägst du|Der Gegner schlägt) ${A} ${F}(?: auf ${S})?`, 'g'))) said(m[0], (x) => x.by !== own(m[1]!) && x.took === ROLE[m[2]!] && (!m[3] || x.at === m[3]));
    // `zieht der Springer nach f3` and `Der Springer zieht nach f3`, with or without the piece that is taken.
    const verb = new RegExp(`(?:(schlägt|zieht) ${A} ${F}|${A} ${F}(?: von ${S})? (schlägt|zieht))(?: von ${S})?(?: ${A} ${F})? (?:auf|nach) ${S}`, 'gi');
    for (const m of sentence.matchAll(verb)) {
      const takes = (m[1] ?? m[7])!.toLowerCase() === 'schlägt', who = (m[2] ?? m[4])!, f = m[6] ?? m[8];
      if (/Gegner $/.test(sentence.slice(0, m.index))) continue;
      said(m[0], (x) => x.role === ROLE[(m[3] ?? m[5])!] && x.by === own(who) && Boolean(x.took) === takes && (x.to === m[11] || x.at === m[11]) && (!f || x.from === f) && (!m[10] || (x.took === ROLE[m[10]] && own(m[9]!) !== x.by)));
    }
    for (const m of sentence.matchAll(new RegExp(`^Schlägt ${A} ${F} zu(?:, schlägt ${A} ${F} zurück)?`, 'g'))) {
      const i = now + 1, x = all[i], y = all[i + 1];
      said(m[0], () => x !== undefined && x.role === ROLE[m[2]!] && Boolean(x.took) && x.by === own(m[1]!) && (!m[4] || (y?.at === x.to && y.role === ROLE[m[4]] && y.by === own(m[3]!))));
    }
    for (const m of sentence.matchAll(new RegExp(`^Auf ${S} schlägt ${A} ${F} ${A} ${F}`, 'g'))) said(m[0], (x) => x.at === m[1] && x.role === ROLE[m[3]!] && x.by === own(m[2]!) && x.took === ROLE[m[5]!] && x.by !== own(m[4]!));
    for (const m of sentence.matchAll(new RegExp(`^(?:Mit )?${A} ${F}(?: von ${S})?(?: ${A} ${F})? (?:auf|nach) ${S} zu (ziehen|schlagen)`, 'gi'))) said(m[0], (x) => x.role === ROLE[m[2]!] && x.by === mine && (x.took ? x.at : x.to) === m[6] && (!m[3] || x.from === m[3]) && x.took === (m[5] && ROLE[m[5]]) && Boolean(x.took) === (m[7] === 'schlagen'));
    if (/rochier/i.test(sentence)) said('Rochade', (x) => x.castles);
    if (/\bwird (?:und )?zu[rm]\b|wird zu[rm] /.test(sentence)) said('Umwandlung', (x) => Boolean(x.grows));
  }
  return { bad, pieces, moves };
}
