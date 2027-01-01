import { attacks } from 'chessops/attacks';
import type { Board } from 'chessops/board';
import type { Role, Square } from 'chessops/types';
import type { Chess } from 'chessops/chess';
import { after, makeSquare, moveOf, other, type Color } from './chess.ts';
import { attackers, between, capturesOn, exchange, loose, passed, VALUE } from './facts.ts';
import { marks, type Mark } from './marks.ts';
import { deed } from './tell.ts';
import { achieves, type Claim, DEIN, DEINEN, DER, EINEN, explain, list, type Motif, up } from './why.ts';

/**
 * The basics: small lessons in chapters. Every lesson is one idea that can be checked on the board. `see` looks whether a
 * move carries it out and says so in a sentence made from the position alone, so no sentence can be wrong about it. The
 * positions come from games of people and lie in `public/grundlagen.tsv`, found and checked by `tools/basics.ts`.
 */
export interface Seen { text: string; /** To be drawn once the move is on the board. */ marks: Mark[]; /** It goes on from here, and the moves after it show what comes of it. */ on?: true }
export interface Lesson { id: string; name: string; /** From which strength it is worth learning. */ from: number; rules: string[]; /** `line` starts with the move and says how it goes on, where that is known. `before` is the position before the opponent's last move. */ see: (pos: Chess, line: readonly string[], before?: Chess | null) => Seen | null }
/** A position to solve. `good` are all moves that are about as good, the first one is the idea of the lesson. */
export interface Place { lesson: string; fen: string; last: string; good: string[]; line: string[]; level: number }
export const readPlaces = (text: string): Place[] => text.trim().split('\n').map((l) => { const [lesson, fen, last, good, line, level] = l.split('\t') as [string, string, string, string, string, string]; return { lesson, fen, last, good: good.split(' '), line: line.split(' '), level: Number(level) }; });
export interface Chapter { id: string; name: string; about: string; lessons: Lesson[] }

// ---- What can be read off the pawns ----
const FILES = 'abcdefgh', file = (s: Square): number => s & 7, ahead = (c: Color): number => (c === 'white' ? 8 : -8);
/** 0 is the own first rank, 7 the last. */
const rank = (s: Square, c: Color): number => (c === 'white' ? s >> 3 : 7 - (s >> 3));
const pawns = (b: Board, c: Color): Square[] => [...b.pawn.intersect(b[c])];
/** No enemy pawn in front, neither on this file nor beside it, and no own one in the way. */
export const isPassed = (b: Board, s: Square, c: Color): boolean =>
  !pawns(b, other(c)).some((p) => Math.abs(file(p) - file(s)) <= 1 && rank(p, c) > rank(s, c)) && !pawns(b, c).some((p) => file(p) === file(s) && rank(p, c) > rank(s, c));
/** No own pawn on the files beside it. */
export const isAlone = (b: Board, s: Square, c: Color): boolean => !pawns(b, c).some((p) => Math.abs(file(p) - file(s)) === 1);
/** No enemy pawn beside this file could ever come and attack the square, unless it changes files by taking. */
export const isFirm = (b: Board, s: Square, c: Color): boolean => !pawns(b, other(c)).some((p) => Math.abs(file(p) - file(s)) === 1 && rank(p, c) > rank(s, c));
/** Squares a piece reaches that no own piece stands on. */
const reach = (b: Board, s: Square): Square[] => { const p = b.get(s)!; return [...attacks(p, s, b.occupied).diff(b[p.color])]; };
const NUMBER = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const times = (n: number): string => (n === 1 ? 'einmal' : n === 2 ? 'zweimal' : `${NUMBER[n] ?? n}mal`);
const squares = (n: number): string => (n === 1 ? 'ein Feld' : `${NUMBER[n] ?? n} Felder`);
const it = (r: Role): string => (r === 'queen' ? 'sie' : 'er');

/** Everything a lesson needs to know about a move. */
interface Look { pos: Chess; next: Chess; b: Board; from: Square; to: Square; role: Role; us: Color; them: Color; took: Role | null }
function look(pos: Chess, uci: string): Look {
  const { from, to } = moveOf(pos, uci), next = after(pos, uci), role = pos.board.getRole(from)!, taken = pos.board.get(to);
  return { pos, next, b: next.board, from, to, role, us: pos.turn, them: other(pos.turn), took: taken && taken.color !== pos.turn ? taken.role : null };
}
/** The idea only counts when the piece can stay there. */
const stays = (x: Look): boolean => exchange(x.next, x.to) === 0;
const idea = (f: (x: Look, before: Chess | null) => Seen | null): Lesson['see'] => (pos, line, before = null) => f(look(pos, line[0]!), before);
const points = (b: Board, c: Color): number => (['pawn', 'knight', 'bishop', 'rook', 'queen'] as const).reduce((s, r) => s + VALUE[r] * b[r].intersect(b[c]).size(), 0);
/** Lessons about a motif: the sentence is the one that tasks get as well, see `why.ts`. */
const trick = <K extends Motif>(k: K, fit: (c: Claim & { k: K }) => boolean = () => true): Lesson['see'] => (pos, line) => {
  const x = explain(pos, line), about = x.about?.[0], { to } = moveOf(pos, line[0]!); if (x.motif !== k || about?.k !== k || !x.text || !fit(about as Claim & { k: K })) return null;
  const drawn = marks([about], after(pos, line[0]!), pos.turn); return { text: x.why, marks: drawn.length ? drawn : [{ at: to }], on: true };
};
const LONG: Record<string, string> = { pawn: 'Bauern', knight: 'Springer', bishop: 'Läufer', rook: 'Türme', queen: 'Damen' };

export const CHAPTERS: Chapter[] = [
  { id: 'figuren', name: 'Figuren', about: 'Erst nichts verlieren, dann alle Figuren ins Spiel bringen.', lessons: [
    { id: 'wert', name: 'Was eine Figur wert ist', from: 400, rules: ['Ein Bauer zählt 1, Springer und Läufer 3, ein Turm 5, die Dame 9.', 'Zähl vor jedem Schlagen: Was bekommst du, was gibst du her?'],
      see: idea((x) => {
        if (!x.took || x.role === 'king' || x.role === 'pawn' || VALUE[x.took] - VALUE[x.role] < 2 || !capturesOn(x.next, x.to).length) return null;
        return { text: `Du gibst ${EINEN[x.role]} für ${EINEN[x.took]}. Das sind ${VALUE[x.role]} Punkte für ${VALUE[x.took]}.`, marks: [{ at: x.to }] };
      }) },
    { id: 'gedeckt', name: 'Genug gedeckt?', from: 400, rules: ['Zähl, wie oft eine Figur angegriffen und wie oft sie gedeckt ist.', 'Sind es mehr Angreifer als Verteidiger, fehlt eine Deckung.', 'Weggehen oder den Angreifer schlagen hilft auch.'],
      see: idea((x) => {
        if (x.role === 'king' || !stays(x)) return null;
        const before = passed(x.pos); if (!before) return null;
        const sq = loose(before, x.us).find((s) => s !== x.from && s !== x.to && exchange(x.next, s) === 0 && attacks(x.b.get(x.to)!, x.to, x.b.occupied).has(s) && !attacks(x.pos.board.get(x.from)!, x.from, x.pos.board.occupied).has(s));
        if (sq === undefined || loose(x.next, x.us).length) return null;
        const r = x.b.getRole(sq)!, a = attackers(x.b, sq, x.them).size(), d = attackers(x.b, sq, x.us).size();
        return a ? { text: `${up(DEIN[x.role])} deckt ${DEINEN[r]} auf ${makeSquare(sq)}. ${up(DER[r])} ist jetzt ${times(a)} angegriffen und ${times(d)} gedeckt.`, marks: [{ from: x.to, at: sq }] } : null;
      }) },
    { id: 'ungedeckt', name: 'Ungedeckte Figuren schlagen', from: 400, rules: ['Sieh nach jedem Zug nach, welche Figur des Gegners niemand deckt.', 'Was niemand deckt, kannst du schlagen, ohne etwas herzugeben.', 'Oft ist es die Figur, die gerade gezogen hat, oder eine, die sie vorher gedeckt hat.'], see: trick('free', (c) => c.role !== 'pawn') },
    { id: 'spiel', name: 'Alle Figuren ins Spiel', from: 400, rules: ['Zuerst Springer und Läufer, dann die Rochade, dann die Türme.', 'Zieh am Anfang keine Figur zweimal, solange andere noch zu Hause stehen.', 'Die Dame wartet. Früh draußen wird sie nur angegriffen.'],
      see: idea((x) => {
        const home = (s: Square, r: Role): boolean => rank(s, x.us) === 0 && (r === 'knight' ? [1, 6] : [2, 5]).includes(file(s));
        if (x.pos.fullmoves > 12 || x.took || (x.role !== 'knight' && x.role !== 'bishop') || !home(x.from, x.role) || home(x.to, x.role) || !stays(x)) return null;
        const left = (['knight', 'bishop'] as const).reduce((n, r) => n + [...x.b[r].intersect(x.b[x.us])].filter((s) => home(s, r)).length, 0);
        return { text: `${up(DEIN[x.role])} kommt ins Spiel. ${left === 0 ? 'Jetzt sind alle Springer und Läufer draußen.' : left === 1 ? 'Von Springern und Läufern steht noch einer zu Hause.' : `Von Springern und Läufern stehen noch ${NUMBER[left]} zu Hause.`}`, marks: [{ at: x.to }] };
      }) },
  ] },
  { id: 'motive', name: 'Motive', about: 'Muster, mit denen man Figuren gewinnt.', lessons: [
    { id: 'gabel', name: 'Die Gabel', from: 400, rules: ['Eine Figur greift zwei auf einmal an. Meist lässt sich nur eine retten.', 'Springer eignen sich besonders: Dame, Turm und Läufer können sie dabei nicht zurückschlagen.', 'Such ein Feld, von dem aus du den König und noch eine Figur triffst.'], see: trick('fork') },
    { id: 'fesselung', name: 'Die Fesselung', from: 500, rules: ['Eine Figur ist gefesselt, wenn hinter ihr etwas Wertvolleres steht.', 'Steht dahinter der König, darf sie die Linie nicht verlassen.', 'Greif die gefesselte Figur noch einmal an, am besten mit einem Bauern.'], see: trick('pin', (c) => c.frontRole !== 'pawn') },
    { id: 'spiess', name: 'Der Spieß', from: 600, rules: ['Beim Spieß steht das Wertvollere vorn. Es muss weg, und die Figur dahinter fällt.', 'Das können nur Läufer, Turm und Dame.', 'Achte darauf, wenn König und Dame auf einer Linie oder Diagonale stehen.'], see: trick('skewer') },
    { id: 'abzug', name: 'Der Abzug', from: 700, rules: ['Eine Figur zieht weg und macht der Figur dahinter den Weg frei.', 'So entstehen mit einem Zug zwei Drohungen.', 'Am stärksten ist ein Abzug mit Schach: Dann muss der Gegner sich zuerst um den König kümmern.'], see: trick('discovered') },
    { id: 'verteidiger', name: 'Den Verteidiger schlagen', from: 700, rules: ['Frag bei jeder gedeckten Figur: Wer deckt sie?', 'Schlägst du den Verteidiger, ist sie ungedeckt.', 'Besonders lohnt es sich, wenn eine Figur zwei andere decken muss.'], see: trick('guardGone') },
    { id: 'gefangen', name: 'Eine Figur fangen', from: 800, rules: ['Manche Figur hat kein sicheres Feld mehr. Dann reicht ein Angriff.', 'Zähl ihre Fluchtfelder, bevor du sie angreifst.', 'Am Rand sitzen Figuren leichter fest als in der Mitte.'], see: trick('trapped', (c) => c.role !== 'pawn') },
    { id: 'opfer', name: 'Das Opfer', from: 900, rules: ['Du gibst etwas her und bekommst mehr zurück.', 'Sieh zuerst nach Zügen, auf die der Gegner antworten muss, vor allem nach Schachs.', 'Rechne bis zum Ende: Was hast du gegeben, was bekommen?'], see: trick('offer') },
  ] },
  { id: 'bauern', name: 'Bauern', about: 'Bauern ziehen nie zurück. Überleg dir darum jeden Bauernzug gut.', lessons: [
    { id: 'laufen', name: 'Den Freibauern vorrücken', from: 600, rules: ['Ein Freibauer hat keinen gegnerischen Bauern vor sich, auch nicht auf den Linien daneben.', 'Je weiter er kommt, desto mehr Figuren muss der Gegner gegen ihn abstellen.', 'Ein Turm steht am besten hinter dem Freibauern.'],
      see: idea((x) => {
        const left = 7 - rank(x.to, x.us);
        if (x.role !== 'pawn' || x.took || file(x.from) !== file(x.to) || left < 1 || !isPassed(x.pos.board, x.from, x.us) || !stays(x) || rank(x.to, x.us) < 4) return null;
        return { text: `Auf der ${FILES[file(x.to)]}-Linie und daneben steht kein gegnerischer Bauer mehr im Weg. Bis zur Umwandlung ${left === 1 ? 'fehlt noch ein Feld' : `fehlen noch ${squares(left)}`}.`, marks: [{ from: x.to, at: x.to + ahead(x.us) * left }] };
      }) },
    { id: 'schaffen', name: 'Einen Freibauern schaffen', from: 700, rules: ['Wo du mehr Bauern hast als der Gegner, kann ein Freibauer entstehen.', 'Der Bauer ohne Gegenüber geht zuerst vor.', 'Oft hilft ein Tausch: Danach ist die Linie frei.'],
      see: idea((x) => (x.role !== 'pawn' || rank(x.to, x.us) > 6 || isPassed(x.pos.board, x.from, x.us) || !isPassed(x.b, x.to, x.us) || !stays(x) ? null
        : { text: `Dein Bauer auf ${makeSquare(x.to)} ist jetzt ein Freibauer. Vor ihm steht kein gegnerischer Bauer mehr, auch nicht daneben.`, marks: [{ from: x.to, at: x.to + ahead(x.us) * (7 - rank(x.to, x.us)) }] })) },
    { id: 'aufhalten', name: 'Einen Freibauern aufhalten', from: 700, rules: ['Stell eine Figur direkt vor den Freibauern.', 'Am besten einen Springer: Er wirkt auch von dort nach allen Seiten.', 'Dame und Turm sind zum Bewachen eines Bauern zu schade.'],
      see: idea((x) => {
        const p = x.to + ahead(x.us);
        if (x.role === 'pawn' || x.took || p < 0 || p > 63 || x.b.getRole(p) !== 'pawn' || x.b.getColor(p) !== x.them || rank(p, x.them) < 3 || !isPassed(x.b, p, x.them) || !stays(x)) return null;
        if (attacks({ role: 'pawn', color: x.them }, p, x.b.occupied).intersects(x.b[x.us])) return null;
        return { text: `${up(DEIN[x.role])} steht jetzt direkt vor dem Freibauern auf ${makeSquare(p)}. Solange ${it(x.role)} dort bleibt, kommt der Bauer nicht weiter.`, marks: [{ at: p }] };
      }) },
    { id: 'schwach', name: 'Schwache Bauern angreifen', from: 800, rules: ['Ein Bauer ohne Nachbarn kann nur von Figuren gedeckt werden.', 'Greif ihn mehrmals an. Dann müssen die Figuren des Gegners ihn bewachen.', 'Am besten steht vor ihm eine deiner Figuren, damit er nicht wegläuft.'],
      see: idea((x) => {
        if (x.took || x.role === 'pawn' || x.role === 'king' || !stays(x)) return null;
        const hit = attacks(x.b.get(x.to)!, x.to, x.b.occupied), was = attacks(x.pos.board.get(x.from)!, x.from, x.pos.board.occupied);
        const p = pawns(x.b, x.them).filter((s) => hit.has(s) && !was.has(s) && isAlone(x.b, s, x.them)).sort((a, b) => attackers(x.b, b, x.us).size() - attackers(x.b, a, x.us).size())[0];
        if (p === undefined) return null;
        const n = attackers(x.b, p, x.us).size();
        return { text: `Der Bauer auf ${makeSquare(p)} hat keinen Nachbarn, der ihn decken könnte. ${n === 1 ? `${up(DEIN[x.role])} greift ihn an.` : `Du greifst ihn jetzt ${times(n)} an.`}`, marks: [{ from: x.to, at: p }] };
      }) },
    { id: 'kette', name: 'Die Bauernkette angreifen', from: 1000, rules: ['In einer Kette deckt ein Bauer schräg den nächsten.', 'Greif den hintersten Bauern an. Ihn deckt kein anderer Bauer.', 'Fällt er, verlieren die vorderen ihren Halt.'],
      see: idea((x) => {
        if (x.role !== 'pawn' || x.took) return null;
        for (const q of attacks({ role: 'pawn', color: x.us }, x.to, x.b.occupied).intersect(x.b.pawn).intersect(x.b[x.them])) {
          const by = (s: Square): Square[] => pawns(x.b, x.them).filter((p) => attacks({ role: 'pawn', color: x.them }, p, x.b.occupied).has(s));
          const front = [...attacks({ role: 'pawn', color: x.them }, q, x.b.occupied).intersect(x.b.pawn).intersect(x.b[x.them])].find((s) => by(s).length === 1);
          if (by(q).length || front === undefined) continue;
          return { text: `${up(DEIN[x.role])} greift den Bauern auf ${makeSquare(q)} an. Kein anderer Bauer deckt den Bauern auf ${makeSquare(front)}.`, marks: [{ from: x.to, at: q }, { at: front }] };
        }
        return null;
      }) },
    { id: 'umwandeln', name: 'Einen Bauern umwandeln', from: 500, rules: ['Auf der letzten Reihe wird ein Bauer zu einer neuen Figur, fast immer zur Dame.', 'Zähl die Züge bis dorthin und sieh nach, wer ihn noch aufhalten kann.', 'Manchmal lohnt sich ein Opfer, damit der Weg frei wird.'], 
      see: (pos, line) => {
        const x = trick('promotes')(pos, line), end = line.find((m, i) => i % 2 === 0 && m.length === 5), { from, to } = moveOf(pos, line[0]!); if (!x || !end || pos.board.getRole(from) !== 'pawn') return null;
        const goal = FILES.indexOf(end[2]!) + 8 * (Number(end[3]) - 1);
        return { ...x, marks: [goal === to ? { at: to } : { from: to, at: goal }] };
      } },
  ] },
  { id: 'platz', name: 'Figuren gut stellen', about: 'Eine Figur ist so stark wie die Felder, die sie erreicht.', lessons: [
    { id: 'springer', name: 'Ein fester Platz für den Springer', from: 700, rules: ['Such ein Feld in der gegnerischen Hälfte, das kein Bauer mehr angreifen kann.', 'Dort soll ihn ein eigener Bauer decken.', 'Am Rand hat ein Springer nur halb so viele Felder wie in der Mitte.'],
      see: idea((x) => {
        const p = pawns(x.b, x.us).find((s) => attacks({ role: 'pawn', color: x.us }, s, x.b.occupied).has(x.to));
        if (x.role !== 'knight' || x.took || rank(x.to, x.us) < 3 || rank(x.to, x.us) > 5 || p === undefined || !isFirm(x.b, x.to, x.us) || !stays(x)) return null;
        return { text: `Neben der ${FILES[file(x.to)]}-Linie steht kein Bauer mehr, der den Springer von ${makeSquare(x.to)} vertreiben kann. Dein Bauer auf ${makeSquare(p)} deckt ihn.`, marks: [{ at: x.to }] };
      }) },
    { id: 'linie', name: 'Der Turm auf der offenen Linie', from: 600, rules: ['Eine Linie ohne Bauern heißt offen. Nur dort kommt ein Turm weit.', 'Fehlt nur der eigene Bauer, drückt der Turm auf den gegnerischen.', 'Hat der Gegner dort schon einen Turm, stell ihm deinen entgegen.'],
      see: idea((x) => {
        if (x.role !== 'rook' || x.took || file(x.from) === file(x.to) || !stays(x)) return null;
        const f = file(x.to), on = (c: Color): Square[] => pawns(x.b, c).filter((s) => file(s) === f), line = reach(x.b, x.to).filter((s) => file(s) === f && rank(s, x.us) > rank(x.to, x.us));
        if (on(x.us).length || pawns(x.pos.board, x.us).concat(pawns(x.pos.board, x.them)).every((s) => file(s) !== file(x.from))) return null;
        const p = on(x.them)[0];
        if (p === undefined) return line.length < 4 ? null : { text: `Auf der ${FILES[f]}-Linie steht kein Bauer mehr. Von ${makeSquare(x.to)} aus erreicht der Turm nach vorn ${squares(line.length)}.`, marks: [{ from: x.to, at: line.sort((a, b) => rank(b, x.us) - rank(a, x.us))[0]! }] };
        return line.includes(p) ? { text: `Auf der ${FILES[f]}-Linie steht dem Turm kein eigener Bauer im Weg. Er greift den Bauern auf ${makeSquare(p)} an.`, marks: [{ from: x.to, at: p }] } : null;
      }) },
    { id: 'siebte', name: 'Der Turm auf der vorletzten Reihe', from: 700, rules: ['Auf der vorletzten Reihe stehen die Bauern des Gegners, die noch nicht gezogen haben.', 'Oft ist auch der König auf seiner Grundreihe eingesperrt.', 'Für Weiß ist das die siebte Reihe, für Schwarz die zweite.'],
      see: idea((x) => {
        if (x.role !== 'rook' || rank(x.to, x.us) !== 6 || rank(x.from, x.us) === 6 || !stays(x)) return null;
        const hit = pawns(x.b, x.them).filter((s) => rank(s, x.us) === 6 && attacks(x.b.get(x.to)!, x.to, x.b.occupied).has(s)).sort((a, b) => a - b), king = x.b.kingOf(x.them)!;
        if (!hit.length) return null;
        const shut = rank(king, x.us) === 7 && !x.next.isCheck() && ![...x.next.dests(king)].some((s) => rank(s, x.us) === 6);
        return { text: `Auf ${makeSquare(x.to)} greift der Turm ${hit.length === 1 ? `den Bauern auf ${makeSquare(hit[0]!)}` : `die Bauern auf ${list(hit.map(makeSquare))}`} an.${shut ? ' Der König kommt nicht von der Grundreihe weg.' : ''}`, marks: hit.map((s) => ({ from: x.to, at: s })) };
      }) },
    { id: 'laeufer', name: 'Lange Wege für den Läufer', from: 700, rules: ['Ein Läufer braucht freie Diagonalen.', 'Stell deine Bauern eher auf die andere Farbe, dann stehen sie ihm nicht im Weg.', 'Bleibt er eingesperrt, tausch ihn ab.'],
      see: idea((x) => {
        if (x.role !== 'bishop' || x.took || !stays(x)) return null;
        const a = reach(x.pos.board, x.from).length, b = reach(x.b, x.to), far = b.filter((s) => Math.abs(file(s) - file(x.to)) >= 3).sort((p, q) => Math.abs(file(q) - file(x.to)) - Math.abs(file(p) - file(x.to)))[0];
        return a > 4 || b.length < 7 || b.length < a + 4 || far === undefined ? null : { text: `Auf ${makeSquare(x.to)} hat der Läufer ${squares(b.length)}. Auf ${makeSquare(x.from)} ${a === 1 ? 'war es' : 'waren es'} nur ${a ? NUMBER[a]!.replace(/^ein$/, 'eins') : 'null'}.`, marks: [{ from: x.to, at: far }] };
      }) },
    { id: 'schlechteste', name: 'Die schlechteste Figur verbessern', from: 900, rules: ['Weißt du nicht weiter, such die Figur mit den wenigsten Feldern.', 'Gib ihr einen besseren Platz, auch wenn das zwei oder drei Züge dauert.', 'Frag umgekehrt: Welche Figur des Gegners steht am besten? Tausch sie ab.'],
      see: idea((x) => {
        if (!['knight', 'bishop', 'rook'].includes(x.role) || x.took || x.pos.fullmoves < 10 || !stays(x)) return null;
        const all = [...x.pos.board.knight.union(x.pos.board.bishop).union(x.pos.board.rook).union(x.pos.board.queen).intersect(x.pos.board[x.us])], n = (s: Square): number => reach(x.pos.board, s).length;
        const a = n(x.from), b = reach(x.b, x.to).length;
        if (all.length < 4 || a > 3 || b < a + 3 || all.some((s) => s !== x.from && n(s) <= a)) return null;
        return { text: `${up(DER[x.role])} auf ${makeSquare(x.from)} hatte ${a ? `nur ${squares(a)}` : 'kein Feld'}, weniger als jede andere deiner Figuren. Auf ${makeSquare(x.to)} sind es ${NUMBER[b] ?? b}.`, marks: [{ at: x.to }] };
      }) },
  ] },
  { id: 'koenig', name: 'König und Angriff', about: 'Den eigenen König sichern, den anderen angreifen.', lessons: [
    { id: 'rochade', name: 'Rechtzeitig rochieren', from: 400, rules: ['Rochiere früh, meist in den ersten zehn Zügen.', 'Die Bauern vor dem König bleiben danach stehen.', 'Greif erst an, wenn dein eigener König sicher ist.'],
      see: idea((x) => {
        const king = x.b.kingOf(x.us)!; if (x.role !== 'king' || Math.abs(file(king) - file(x.from)) !== 2) return null;
        const cover = [-1, 0, 1].map((d) => king + ahead(x.us) + d).filter((s) => Math.abs(file(s) - file(king)) <= 1 && x.b.pawn.has(s) && x.b[x.us].has(s)).length;
        return cover < 2 ? null : { text: `Der König steht jetzt hinter ${cover === 3 ? 'drei' : 'zwei'} Bauern auf ${makeSquare(king)}. Der Turm ist aus der Ecke heraus.`, marks: [{ at: king }] };
      }) },
    { id: 'luft', name: 'Ein Fluchtfeld für den König', from: 600, rules: ['Stehen alle drei Bauern noch vor dem König, fehlt ihm ein Ausweg.', 'Ein kleiner Bauernzug schützt vor dem Matt auf der Grundreihe.', 'Zieh ihn, wenn gerade nichts Wichtigeres ansteht, nicht erst im Notfall.'],
      see: idea((x) => {
        const king = x.b.kingOf(x.us)!; if (x.role !== 'pawn' || x.took || rank(king, x.us) !== 0 || file(king) === 3 || file(king) === 4 || Math.abs(file(x.to) - file(king)) > 1) return null;
        const free = (b: Board): Square[] => [-1, 0, 1].map((d) => king + ahead(x.us) + d).filter((s) => Math.abs(file(s) - file(king)) <= 1 && !b[x.us].has(s) && attackers(b, s, x.them).isEmpty());
        if (free(x.pos.board).length || !x.b.rooksAndQueens().intersects(x.b[x.them])) return null;
        const f = free(x.b)[0];
        return f === undefined ? null : { text: `Jetzt hat dein König das Feld ${makeSquare(f)}. Vorher kam er von der Grundreihe nicht weg.`, marks: [{ from: king, at: f }] };
      }) },
    { id: 'mitte', name: 'Der König in der Mitte', from: 800, rules: ['Solange der König nicht rochiert hat, sind offene Linien in der Mitte gefährlich für ihn.', 'Stell Türme und Dame auf die Linie, auf der er steht.', 'Tausch Bauern in der Mitte, damit die Linien aufgehen.'],
      see: idea((x) => {
        const king = x.b.kingOf(x.them)!; if ((x.role !== 'rook' && x.role !== 'queen') || x.took || ![3, 4].includes(file(king)) || rank(king, x.them) !== 0 || file(x.to) !== file(king) || file(x.from) === file(king) || !x.b.queen.intersects(x.b[x.us]) || !stays(x)) return null;
        const mid = [...between(x.to, king).intersect(x.b.occupied)]; if (mid.length > 1 || mid.some((s) => x.b[x.us].has(s))) return null;
        return { text: `Der König steht noch auf ${makeSquare(king)}, und ${DER[x.role]} jetzt auf derselben Linie. Dazwischen ist ${mid[0] === undefined ? 'nichts mehr' : `nur noch ${DER[x.b.getRole(mid[0])!]} auf ${makeSquare(mid[0])}`}.`, marks: [{ from: x.to, at: king }] };
      }) },
    { id: 'angreifer', name: 'Angreifer heranholen', from: 900, rules: ['Mit einer oder zwei Figuren gelingt ein Angriff selten.', 'Hol eine Figur mehr heran, als der Gegner zum Verteidigen hat.', 'Erst wenn alle da sind, lohnt sich ein Opfer.'],
      see: idea((x) => {
        const king = x.b.kingOf(x.them)!; if (x.took || x.role === 'pawn' || x.role === 'king' || rank(king, x.them) > 1 || [3, 4].includes(file(king)) || !stays(x)) return null;
        const ring = attacks({ role: 'king', color: x.them }, king, x.b.occupied).with(king), aim = (b: Board): Square[] => [...b[x.us].diff(b.pawn).diff(b.king)].filter((s) => attacks(b.get(s)!, s, b.occupied).intersects(ring));
        const a = aim(x.pos.board).length, now = aim(x.b);
        return now.length < 3 || now.length <= a || !now.includes(x.to) ? null : { text: `Jetzt zielen ${NUMBER[now.length]} deiner Figuren auf Felder am König. Vorher ${a === 1 ? 'war es eine' : `waren es ${a ? NUMBER[a] : 'null'}`}.`, marks: now.map((s) => ({ from: s, at: [...attacks(x.b.get(s)!, s, x.b.occupied).intersect(ring)].sort((p, q) => +(q === king) - +(p === king))[0]! })) };
      }) },
    { id: 'helfer', name: 'Matt mit der Dame und einem Helfer', from: 400, rules: ['Die Dame geht direkt neben den König.', 'Eine zweite Figur deckt sie, dann kann der König sie nicht schlagen.', 'Such zuerst das Feld, auf das zwei deiner Figuren zielen.'],
      see: idea((x) => {
        if (x.role !== 'queen' || !x.next.isCheckmate()) return null;
        const king = x.b.kingOf(x.them)!, by = attackers(x.b, x.to, x.us).first();
        return by === undefined || !attacks({ role: 'king', color: x.them }, king, x.b.occupied).has(x.to) ? null : { text: `Das ist matt. Der König kann die Dame nicht schlagen, weil ${DEIN[x.b.getRole(by)!]} auf ${makeSquare(by)} sie deckt.`, marks: [{ from: by, at: x.to }] };
      }) },
    { id: 'grundreihe', name: 'Matt auf der Grundreihe', from: 500, rules: ['Die Grundreihe ist die Reihe, auf der der König am Anfang steht.', 'Kann er wegen seiner eigenen Bauern nicht nach vorn, reicht dort ein Schach mit Turm oder Dame.', 'Achte darauf, ob noch jemand diese Reihe bewacht.'],
      see: idea((x) => {
        const uci = `${makeSquare(x.from)}${makeSquare(x.to)}`; if (!x.next.isCheckmate() || !['rook', 'queen'].includes(x.role)) return null;
        const c = achieves(x.pos, [uci]); if (!c.some((y) => y.k === 'backRank')) return null;
        return { text: explain(x.pos, [uci]).text, marks: [{ from: x.to, at: x.b.kingOf(x.them)! }] };
      }) },
    { id: 'gespann', name: 'Matt mit Turm und Springer', from: 700, rules: ['Der König steht am Rand oder in der Ecke.', 'Der Turm gibt direkt neben ihm Schach, der Springer deckt den Turm.', 'Der Springer nimmt dem König auch noch ein Feld.'],
      see: idea((x) => {
        if (x.role !== 'rook' || !x.next.isCheckmate()) return null;
        const king = x.b.kingOf(x.them)!, ring = attacks({ role: 'king', color: x.them }, king, x.b.occupied), n = [...attackers(x.b, x.to, x.us)].find((s) => x.b.getRole(s) === 'knight');
        if (n === undefined || !ring.has(x.to)) return null;
        const f = [...ring.intersect(attacks({ role: 'knight', color: x.us }, n, x.b.occupied))].find((s) => s !== x.to && !x.b[x.them].has(s));
        return f === undefined ? null : { text: `Das ist matt. Der Springer auf ${makeSquare(n)} deckt den Turm und nimmt dem König das Feld ${makeSquare(f)}.`, marks: [{ from: n, at: x.to }, { from: n, at: f }] };
      }) },
  ] },
  { id: 'planen', name: 'Planen', about: 'Woran du vor einem Zug denken kannst.', lessons: [
    { id: 'drohung', name: 'Was will der Gegner?', from: 400, rules: ['Frag nach jedem Zug des Gegners: Was könnte er jetzt schlagen?', 'Sieh auch nach, was sein Zug aufgemacht oder ungedeckt gelassen hat.', 'Erst danach kommt dein eigener Plan.'],
      see: idea((x, before) => {
        const then = passed(x.pos); if (!then || !before || x.took || loose(x.next, x.us).length) return null;
        const sq = loose(then, x.us).find((s) => exchange(before, s) === 0); if (sq === undefined) return null;
        const take = capturesOn(then, sq)[0]!;
        return { text: `Der Gegner wollte ${DEINEN[deed(then, take).took!]} auf ${makeSquare(deed(then, take).at)} schlagen. Jetzt kann er nichts mehr einfach so nehmen.`, marks: [{ at: x.from === sq ? x.to : sq }] };
      }) },
    { id: 'forcieren', name: 'Schach, Schlagen, Angreifen', from: 500, rules: ['Sieh dir vor jedem Zug zuerst alle Schachs an, dann alles, was du schlagen kannst.', 'Dann alles, was etwas angreift.', 'Auf solche Züge kann der Gegner am wenigsten frei antworten.'],
      see: (pos, line) => {
        const x = look(pos, line[0]!), said = explain(pos, line); if (!x.next.isCheck() || x.next.isCheckmate() || !said.text) return null;
        return { text: said.why || 'Du gibst Schach.', marks: marks(said.about ?? [], x.next, x.us), on: true };
      } },
    { id: 'abtausch', name: 'Tauschen, wenn du vorn liegst', from: 600, rules: ['Hast du mehr Figuren, tausch Figuren, am liebsten die Damen.', 'Bauern behältst du dabei besser. Aus ihnen wird später eine Dame.', 'Liegst du hinten, mach es umgekehrt.'],
      see: idea((x) => {
        const mine = points(x.pos.board, x.us), his = points(x.pos.board, x.them), lead = mine - his;
        if (!x.took || x.role === 'pawn' || x.role === 'king' || VALUE[x.took] !== VALUE[x.role] || lead < 3 || lead > 9) return null;
        // Only a clean trade: it is taken back, and nobody wins anything.
        if (exchange(x.next, x.to) !== VALUE[x.role] || loose(x.pos, x.them).includes(x.to)) return null;
        return { text: `In Punkten steht es ${mine} zu ${his}. Nach dem Tausch ${x.role === x.took ? `der ${LONG[x.role]}` : `auf ${makeSquare(x.to)}`} steht es ${mine - VALUE[x.role]} zu ${his - VALUE[x.took]}, dein Vorsprung wiegt also mehr.`, marks: [{ at: x.to }] };
      }) },
    { id: 'mitkaempfen', name: 'Im Endspiel hilft der König mit', from: 700, rules: ['Sind die Damen weg, ist der König kaum noch in Gefahr.', 'Geh mit ihm in die Mitte oder zu den Bauern.', 'Warte damit nicht. Wer zuerst da ist, ist meist im Vorteil.'],
      see: idea((x) => {
        const off = (s: Square): number => Math.max(Math.abs(file(s) - 3.5), Math.abs((s >> 3) - 3.5)) - 0.5;
        if (x.role !== 'king' || x.took || Math.abs(file(x.to) - file(x.from)) > 1 || x.b.queen.nonEmpty() || points(x.b, 'white') + points(x.b, 'black') > 34 || off(x.to) >= off(x.from)) return null;
        const left = off(x.to);
        return { text: `Die Damen sind weg, da kann der König nach vorn. Auf ${makeSquare(x.to)} ${left === 0 ? 'steht er in der Mitte' : `ist er noch ${left === 1 ? 'einen Schritt' : `${NUMBER[left]} Schritte`} von der Mitte entfernt`}.`, marks: [{ from: x.from, at: x.to }] };
      }) },
  ] },
];
export const LESSONS: Lesson[] = CHAPTERS.flatMap((c) => c.lessons);
export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
