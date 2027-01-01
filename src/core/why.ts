import { attacks } from 'chessops/attacks';
import { SquareSet } from 'chessops/squareSet';
import type { Chess } from 'chessops/chess';
import type { Role, Square } from 'chessops/types';
import { makeSquare, moveOf, other } from './chess.ts';
import type { Cause } from './aim.ts';
import { attackers, between, capturesOn, exchange, loose, material, passed, pinnedTo, play, settle, trapped, VALUE, type Run } from './facts.ts';
import { deed, DEIN, DEINEN, DEN, DER, doing, EINEN, SEIN, SEINEN, up, verb, type Deed, type Words } from './tell.ts';

/**
 * Why a move is strong or loses. First plain claims are read off the board, each of which can be checked on its own
 * (`tests/why.test.ts` does so with a different chess library), only then they become sentences. No claim, no sentence.
 */
export type Claim =
  | { k: 'mate'; n: number }
  | { k: 'mating' }
  | { k: 'backRank'; king: Square }
  | { k: 'smothered'; king: Square }
  | { k: 'free'; role: Role; sq: Square }
  | { k: 'dear'; role: Role; sq: Square; by: Role }
  | { k: 'fork'; by: Square; role: Role; targets: { sq: Square; role: Role }[] }
  | { k: 'pin'; by: Square; role: Role; front: Square; frontRole: Role; back: Square; backRole: Role }
  | { k: 'skewer'; by: Square; role: Role; front: Square; frontRole: Role; back: Square; backRole: Role }
  | { k: 'tied'; guard: Square; role: Role; back: Role; target: Square }
  | { k: 'discovered'; by: Square; role: Role; target: Square; targetRole: Role }
  | { k: 'double' }
  | { k: 'guardGone'; role: Role; target: Square; targetRole: Role }
  | { k: 'trapped'; role: Role; sq: Square }
  | { k: 'promotes'; role: Role; /** How many own moves from now, 0 is this one. */ in: number }
  | { k: 'offer'; role: Role; /** Who takes it, and what comes then. */ take: Role; next: Deed; /** That very piece is taken in turn. */ back: boolean }
  | { k: 'wins'; won: Role[]; lost: Role[]; /** Other pieces of the same worth were traded on the way. */ net: boolean; /** After how many half moves this stands beside the board. */ at: number }
  | { k: 'stepped'; role: Role; sq: Square; by: Role }
  | { k: 'left'; role: Role; target: Square; targetRole: Role }
  | { k: 'ignored'; role: Role; sq: Square; by: Role };

export type Motif = 'mate' | 'backRank' | 'smothered' | 'free' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'double' | 'guardGone' | 'trapped' | 'promotes' | 'offer';

/** What the side to move achieves with this line. `mate` is the engine's promise in moves, if there is one. `paid` is what it lost the move before, `grew` that a pawn became a piece there: taking that piece is not worth what it looks. `least` half moves belong to the idea in any case, and `prize` is what it is about when that is known from elsewhere. */
export function achieves(pos: Chess, line: readonly string[], mate: number | null = null, paid: Role | null = null, grew = false, least = 1, prize: Role | null = null): Claim[] {
  const r = play(pos, line), out: Claim[] = [];
  if (!r.line.length) return out;
  const us = pos.turn, them = other(us), first = moveOf(pos, r.line[0]!), next = r.at[1]!, role = first.promotion ?? pos.board.getRole(first.from)!;
  const last = r.at.at(-1)!;
  const mated = last.isCheckmate() && last.turn === them;
  if (mated) {
    const king = last.board.kingOf(them)!;
    out.push({ k: 'mate', n: Math.ceil(r.line.length / 2) });
    if (smothered(last, king)) out.push({ k: 'smothered', king });
    else if (backRank(last, king)) out.push({ k: 'backRank', king });
  } else if (mate !== null && mate > 0) out.push({ k: 'mating' });

  const end = settle(r, least), stays = !(r.takes[1] && r.takes[1].at === first.to);
  const mover = first.to, b = next.board;
  /** Whether this square is collected soon, by the piece on `from` if given: with the first own move that takes something, and that piece must not have moved before. */
  const collects = (sq: Square, from?: Square): boolean => {
    for (let i = 2; i < Math.max(3, end); i += 2) {
      const at = r.line[i] && moveOf(r.at[i]!, r.line[i]!).from;
      if (r.takes[i]?.at === sq && r.at[i]!.board.getRole(sq) === b.getRole(sq) && (from === undefined || at === from)) return true;
      if (r.takes[i] || at === from) return false;
    }
    return false;
  };
  const worth = (sq: Square, by: Role): boolean => { const t = b.getRole(sq)!; return t === 'king' || VALUE[t] > VALUE[by] || attackers(b, sq, them).isEmpty(); };

  // The first capture itself.
  const took = r.takes[0];
  if (took) {
    if (!capturesOn(next, first.to).length) {
      const guards = attackers(pos.board, first.to, them, pos.board.occupied.without(first.from)), tied = [...guards].find((g) => { const p = pinnedTo(pos.board, g); return p !== null && pos.board.getRole(p.behind) === 'king'; });
      if (guards.isEmpty() && took.at === first.to) out.push({ k: 'free', role: took.role, sq: took.at });
      else if (tied !== undefined && guards.size() === 1 && took.at === first.to) out.push({ k: 'tied', guard: tied, role: pos.board.getRole(tied)!, back: pos.board.getRole(pinnedTo(pos.board, tied)!.behind)!, target: took.at });
    } else if (VALUE[took.role] > VALUE[pos.board.getRole(first.from)!]) out.push({ k: 'dear', role: took.role, sq: took.at, by: pos.board.getRole(first.from)! });
  }
  // What the moved piece now hits.
  if (stays && b.get(mover)) {
    const hit = [...attacks({ role, color: us }, mover, b.occupied).intersect(b[them])].filter((sq) => worth(sq, role));
    if (hit.length >= 2 && role !== 'king' && hit.some((sq) => collects(sq, mover))) out.push({ k: 'fork', by: mover, role, targets: hit.map((sq) => ({ sq, role: b.getRole(sq)! })).sort((x, y) => VALUE[y.role] - VALUE[x.role]) });
    if (role === 'bishop' || role === 'rook' || role === 'queen') for (const front of attacks({ role, color: us }, mover, b.occupied).intersect(b[them])) {
      const behind = attacks({ role, color: us }, mover, b.occupied.without(front)).diff(attacks({ role, color: us }, mover, b.occupied)).intersect(b[them]);
      for (const back of behind) {
        const f = b.getRole(front)!, k = b.getRole(back)!;
        if (!between(mover, back).has(front)) continue;
        if (VALUE[k] > VALUE[f] && collects(front) && !took) out.push({ k: 'pin', by: mover, role, front, frontRole: f, back, backRole: k });
        else if (VALUE[f] > VALUE[k] && (f === 'king' || worth(front, role)) && r.line[1] && moveOf(next, r.line[1]).from === front && collects(back, mover)) out.push({ k: 'skewer', by: mover, role, front, frontRole: f, back, backRole: k });
      }
    }
    // Taken where it stands, or on the square it runs to.
    const run = r.line[1] ? moveOf(next, r.line[1]) : null;
    for (const sq of hit) if ((collects(sq) || (run?.from === sq && r.takes[2]?.at === run.to)) && trapped(next, sq)) out.push({ k: 'trapped', role: b.getRole(sq)!, sq });
  }
  // What stood behind the moved piece.
  const checkers = attackers(b, b.kingOf(them)!, us);
  if (checkers.size() >= 2) out.push({ k: 'double' });
  for (const by of b[us].intersect(b.rooksAndQueens().union(b.bishopsAndQueens())).without(mover)) {
    const p = b.get(by)!, fresh = attacks(p, by, b.occupied).diff(attacks(p, by, pos.board.occupied)).intersect(b[them]);
    for (const sq of fresh) if (between(by, sq).has(first.from) && (b.getRole(sq) === 'king' ? checkers.size() === 1 : collects(sq, by) && worth(sq, p.role))) out.push({ k: 'discovered', by, role: p.role, target: sq, targetRole: b.getRole(sq)! });
  }
  // Taking the guard away, then what it guarded.
  if (took && r.takes[2] && r.takes[2].at !== took.at && pos.board.get(r.takes[2].at)?.color === them && attacks({ role: took.role, color: them }, took.at, pos.board.occupied).has(r.takes[2].at))
    out.push({ k: 'guardGone', role: took.role, target: r.takes[2].at, targetRole: r.takes[2].role });
  const gain = material(r.at[end]!.board, us) - material(pos.board, us) - (paid ? VALUE[paid] : 0);
  // Giving something to get more.
  if (!stays && r.line[2] && (mated || mate !== null && mate > 0 || gain > 0) && VALUE[r.takes[1]!.role] > VALUE[took?.role ?? 'pawn'] - (took ? 0 : 1)) out.push({ k: 'offer', role: r.takes[1]!.role, take: deed(next, r.line[1]!).role, next: deed(r.at[2]!, r.line[2]), back: r.takes[2]?.at === moveOf(next, r.line[1]!).to });
  const queen = r.promotes.findIndex((x, i) => i % 2 === 0 && x !== null && i <= end);
  if (queen >= 0) out.push({ k: 'promotes', role: r.promotes[queen]!, in: queen / 2 });
  if (mated || grew || gain <= 0) return out;
  const w = balance(r, end, paid);
  // A true sentence is no reason yet. It only counts when what it names is what is won in the end.
  const kept = out.filter((c) => (mate !== null && mate > 0) || !w || promised(c).some((x) => x === null || w.won.includes(x))), top = main(kept);
  const [about, from] = prize ? [[prize], 1] : top?.k === 'tied' ? [[took!.role], 1] : top ? [promised(top), LATER.includes(top.k) ? 3 : 1] : [[null], 1], at = stands(r, end, paid, about, Math.max(least, from));
  // The whole may be too much for one sentence and what the idea itself wins is not. Only what has a name counts then.
  const all = at === end ? w : w || !about.includes(null) ? balance(r, at, paid) : null;
  return all ? [...kept, { k: 'wins', ...all, at }] : kept;
}
/** These threaten something that is taken with the next own move at the earliest. */
const LATER: Claim['k'][] = ['fork', 'pin', 'skewer', 'discovered', 'trapped', 'guardGone'];
/**
 * After how many half moves the win stands that an idea is about. What comes later in the line belongs to other moves:
 * who has lost a knight may give up a rook on top, but that is not what taking the knight has won. Nothing is cut off
 * when the opponent gets something back in the end.
 */
function stands(r: Run, end: number, paid: Role | null, about: (Role | null)[], from: number): number {
  const us = r.at[0]!.turn, gain = (n: number): number => material(r.at[n]!.board, us) - material(r.at[0]!.board, us) - (paid ? VALUE[paid] : 0), total = gain(end);
  for (let i = 1; i < end; i += 2) {
    if (i < from || !r.takes[i - 1]) continue;
    // Taken back on the same square is still the same exchange.
    const on = moveOf(r.at[i - 1]!, r.line[i - 1]!).to;
    let n = i;
    while (n < end && r.takes[n]?.at === on) n++;
    const have = gain(n) > 0 && gain(n) <= total ? balance(r, n, paid) : null;
    if (!have) continue;
    // Without a name for what is won the idea goes on until the opponent starts an exchange of his own.
    if (about.includes(null) ? n % 2 === 1 && r.takes[n] : about.some((x) => x !== null && have.won.includes(x))) return n;
  }
  return end;
}
/** What this claim promises to win. Null: nothing it could be measured by. */
function promised(c: Claim): (Role | null)[] {
  switch (c.k) {
    case 'free': case 'dear': case 'trapped': case 'stepped': case 'ignored': return [c.role];
    case 'fork': return c.targets.map((t) => t.role);
    case 'pin': return [c.frontRole];
    case 'skewer': return [c.backRole];
    case 'guardGone': case 'left': return [c.targetRole];
    case 'discovered': return [c.targetRole === 'king' ? null : c.targetRole];
    default: return [null];
  }
}

/** Everything taken in the first `end` half moves, equal pieces struck off against each other. Null when it is too much for one sentence. */
export function balance(r: Run, end: number, paid: Role | null): { won: Role[]; lost: Role[]; net: boolean } | null {
  const us = r.at[0]!.turn, won: Role[] = [], lost: Role[] = paid ? [paid] : [];
  for (const t of r.takes.slice(0, end)) if (t) (t.by === us ? won : lost).push(t.role);
  const strike = (same: (a: Role, b: Role) => boolean): void => { for (let i = won.length - 1; i >= 0; i--) { const j = lost.findIndex((x) => same(won[i]!, x)); if (j >= 0) { won.splice(i, 1); lost.splice(j, 1); } } };
  strike((a, b) => a === b);
  strike((a, b) => VALUE[a] === VALUE[b]);
  const by = (a: Role, b: Role): number => VALUE[b] - VALUE[a], net = won.length + lost.length < r.takes.slice(0, end).filter(Boolean).length + (paid ? 1 : 0);
  // A promotion changes the count without a capture, so it is not told as a trade.
  if (!won.length || won.length > 2 || lost.length > 2 || r.promotes.slice(0, end).some(Boolean)) return null;
  return { won: won.sort(by), lost: lost.sort(by), net };
}
function smothered(pos: Chess, king: Square): boolean {
  const c = attackers(pos.board, king, other(pos.turn));
  if (c.size() !== 1 || pos.board.getRole(c.first()!) !== 'knight') return false;
  return attacks({ role: 'king', color: pos.turn }, king, SquareSet.empty()).diff(pos.board[pos.turn]).isEmpty();
}
function backRank(pos: Chess, king: Square): boolean {
  const home = pos.turn === 'white' ? 0 : 7, up = pos.turn === 'white' ? 8 : -8, c = attackers(pos.board, king, other(pos.turn));
  if (king >> 3 !== home || c.size() !== 1 || c.first()! >> 3 !== home || !['rook', 'queen'].includes(pos.board.getRole(c.first()!)!)) return false;
  const doors = [-1, 0, 1].filter((d) => (king & 7) + d >= 0 && (king & 7) + d < 8).map((d) => king + up + d);
  return doors.every((s) => pos.board[pos.turn].has(s)) && doors.filter((s) => pos.board.pawn.has(s)).length >= 2;
}

/** What went wrong: what the answer achieves, and what the move itself had to do with it. `line` starts with the answer. */
export function fails(pos: Chess, uci: string, line: readonly string[], mate: number | null = null): Claim[] {
  const move = moveOf(pos, uci), r = play(pos, [uci]), next = r.at[1]!, us = pos.turn, answer = line[0], out: Claim[] = [];
  if (!answer) return out;
  const hit = moveOf(next, answer), role = next.board.getRole(hit.to), by = next.board.getRole(hit.from)!, loses = role && next.board.getColor(hit.to) === us && exchange(next, hit.to) > 0;
  let did = achieves(next, line, mate, r.takes[0]?.role ?? null, Boolean(move.promotion));
  if (loses && did.some((c) => c.k === 'wins')) {
    const quiet = passed(pos), before = pos.board.getRole(hit.to) === role && pos.board.getColor(hit.to) === us;
    const guarded = before && attacks(pos.board.get(move.from)!, move.from, pos.board.occupied).has(hit.to);
    const stillGuards = next.board.get(move.to)?.color === us && attacks(next.board.get(move.to)!, move.to, next.board.occupied).has(hit.to);
    if (hit.to === move.to) out.push({ k: 'stepped', role, sq: hit.to, by });
    else if (before && quiet && exchange(quiet, hit.to) > 0) out.push({ k: 'ignored', role, sq: hit.to, by });
    else if (guarded && !stillGuards) out.push({ k: 'left', role: pos.board.getRole(move.from)!, target: hit.to, targetRole: role });
  }
  // Whoever loses a pawn in the end did not lose it because the queens were traded.
  const w = did.find((c) => c.k === 'wins'), own = out.filter((c) => w?.k !== 'wins' || promised(c).some((x) => x !== null && w.won.includes(x)));
  if (own.length) did = achieves(next, line, mate, r.takes[0]?.role ?? null, Boolean(move.promotion), 1, role!);
  return [...own, ...did];
}
/** Own pieces that hang after this move although nothing forces it. For the hint before a mistake is shown. */
export const hanging = (pos: Chess): Square[] => loose(pos, other(pos.turn));

// ---- Sentences ----
export { DEIN, DEINEN, DEN, DER, EINEN, up };
const ZWEI: Words = { pawn: 'zwei Bauern', knight: 'zwei Springer', bishop: 'zwei Läufer', rook: 'zwei Türme', queen: 'zwei Damen', king: '' };
const who = (r: Role): string => (r === 'queen' ? 'die' : 'der');
export const list = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}`);
export function several(roles: Role[], one: Words): string {
  const seen = [...new Set(roles)];
  return list(seen.map((r) => { const n = roles.filter((x) => x === r).length; return n === 1 ? one[r] : n === 2 ? ZWEI[r] : `${n} ${ZWEI[r].slice(5)}`; }));
}

export const NAME: Record<Motif, string> = {
  mate: 'Matt', backRank: 'Grundreihe', smothered: 'Ersticktes Matt', free: 'Ungedeckt', fork: 'Gabel', pin: 'Fesselung', skewer: 'Spieß', discovered: 'Abzug',
  double: 'Doppelschach', guardGone: 'Verteidiger weg', trapped: 'Gefangen', promotes: 'Umwandlung', offer: 'Opfer',
};
/** What a motif is, in one or two sentences. */
export const MEANS: Record<Motif, string> = {
  mate: 'Der König ist angegriffen und kommt nicht mehr weg.', backRank: 'Der König steht hinter seinen eigenen Bauern fest. Turm oder Dame setzt ihn auf der letzten Reihe matt.',
  smothered: 'Der Springer setzt matt, weil dem König die eigenen Figuren im Weg stehen.', free: 'Eine Figur ist nicht oder zu wenig gedeckt. Wer sie schlägt, gewinnt etwas.',
  fork: 'Eine Figur greift zwei oder mehr auf einmal an. Meist lässt sich nur eine retten.', pin: 'Eine Figur kann nicht weg, weil dahinter etwas Wertvolleres steht.',
  skewer: 'Eine wertvolle Figur muss weg, und dahinter steht noch eine.', discovered: 'Eine Figur zieht weg und macht der Figur dahinter den Weg frei.',
  double: 'Zwei Figuren geben gleichzeitig Schach. Dann hilft nur ein Zug mit dem König.', guardGone: 'Eine Figur, die etwas deckt, wird geschlagen. Danach ist es ungedeckt.',
  trapped: 'Eine Figur wird angegriffen und hat kein sicheres Feld mehr.', promotes: 'Ein Bauer kommt durch und wird zu einer neuen Figur.', offer: 'Du gibst etwas her und bekommst mehr zurück.',
};
const RANK: Claim['k'][] = ['smothered', 'backRank', 'fork', 'skewer', 'pin', 'tied', 'double', 'discovered', 'trapped', 'guardGone', 'promotes', 'offer', 'free', 'dear', 'mate', 'mating', 'wins'];
const FOR_MATE: Claim['k'][] = ['smothered', 'backRank', 'tied', 'double', 'offer', 'mate', 'mating'];
/** The claim that says most, and the name it goes by. */
export function main(claims: readonly Claim[]): Claim | null {
  // When it is mate, only what makes the mate possible matters. That the queen also hits a pawn does not.
  if (claims.some((c) => c.k === 'mate' || c.k === 'mating')) claims = claims.filter((c) => FOR_MATE.includes(c.k));
  return RANK.map((k) => claims.find((c) => c.k === k)).find(Boolean) ?? null;
}
export function motif(claims: readonly Claim[]): Motif | null {
  const c = main(claims);
  if (!c || c.k === 'wins') return null;
  if (c.k === 'tied') return 'pin';
  if (c.k === 'dear') return 'free';
  if (c.k === 'mating') return 'mate';
  return c.k as Motif;
}

/** Nobody counts further ahead than this, so a mate beyond it goes without a number. */
const FORESEEN = 4;
const GROWN = { queen: 'zur Dame', knight: 'zum Springer', bishop: 'zum Läufer', rook: 'zum Turm' };
const er = (r: Role): string => (r === 'queen' ? 'sie' : 'er');
/** What the moves still to come look like: the move that is explained stands on the board already. */
const until = (n: number): string => (n - 1 === 1 ? 'Noch ein Zug' : `Noch ${n - 1} Züge`);
/**
 * Every sentence describes what stands on the board right after the move, and whoever shows it has that position on the
 * board. So no move is named: the piece has just arrived there. Whose piece it is always shows, the player's own are
 * "dein", those of the opponent never. `mine`: the player made this move.
 */
function sentence(c: Claim, mine: boolean): string {
  const [our, ourA, their, theirA] = mine ? [DEIN, DEINEN, DER, DEN] : [DER, SEINEN, DEIN, DEINEN], takes = mine ? 'Du schlägst' : 'Der Gegner schlägt';
  switch (c.k) {
    case 'mate': return c.n === 1 ? 'Das ist matt.' : c.n <= FORESEEN ? `${until(c.n)}, dann ${mine ? 'ist es' : 'bist du'} matt.` : `Das führt zum Matt.`;
    case 'mating': return mine ? 'Das führt zum Matt.' : 'So setzt dich der Gegner matt.';
    case 'backRank': return mine ? 'Dem König versperren seine eigenen Bauern die Flucht.' : 'Deine eigenen Bauern versperren deinem König die Flucht.';
    case 'smothered': return mine ? 'Dem König versperren seine eigenen Figuren jedes Feld.' : 'Deine eigenen Figuren versperren deinem König jedes Feld.';
    case 'free': return `${takes} ${theirA[c.role]} auf ${makeSquare(c.sq)}. ${up(er(c.role))} war nicht gedeckt.`;
    case 'dear': return `${takes} ${theirA[c.role]} auf ${makeSquare(c.sq)}. ${up(er(c.role))} ist mehr wert als ${(mine ? DEIN : SEIN)[c.by]}.`;
    case 'fork': return `${up(our[c.role])} greift ${several(c.targets.slice(0, 3).map((t) => t.role), theirA)} gleichzeitig an.`;
    case 'pin': return `${up(their[c.frontRole])} auf ${makeSquare(c.front)} ist gefesselt: Dahinter steht ${their[c.backRole]}.`;
    case 'skewer': return `${up(their[c.frontRole])} muss weg, dahinter steht ${their[c.backRole]}.`;
    case 'tied': return `${up(their[c.role])} auf ${makeSquare(c.guard)} kann nicht zurückschlagen, weil ${er(c.role)} an ${theirA[c.back]} gefesselt ist.`;
    case 'discovered': return `Die Linie ist frei: ${up(our[c.role])} ${c.targetRole === 'king' ? 'gibt Schach' : `greift ${theirA[c.targetRole]} an`}.`;
    case 'double': return 'Zwei Figuren geben gleichzeitig Schach.';
    case 'guardGone': return `${takes} ${theirA[c.role]}, ${who(c.role)} ${theirA[c.targetRole]} auf ${makeSquare(c.target)} gedeckt hat.`;
    case 'trapped': return `${up(their[c.role])} auf ${makeSquare(c.sq)} hat kein sicheres Feld mehr.`;
    case 'promotes': return c.in ? `${up(our.pawn)} läuft durch und wird ${GROWN[c.role as 'queen']}.` : `${up(our.pawn)} wird ${GROWN[c.role as 'queen']}.`;
    case 'offer': return `${mine ? 'Du gibst' : 'Der Gegner gibt'} ${ourA[c.role]} her. Schlägt ${their[c.take]} zu, ${c.next.mate ? (mine ? 'setzt du matt' : 'bist du matt') : c.back ? `schlägt ${our[c.next.role]} zurück` : verb(c.next, mine)}.`;
    case 'wins': return '';
    // What the player's own move had to do with it. These name his pieces, whoever moved.
    case 'stepped': return `Auf ${makeSquare(c.sq)} schlägt ${DER[c.by]} ${DEINEN[c.role]}.`;
    case 'left': return `${up(DEIN[c.role])} deckt ${DEINEN[c.targetRole]} auf ${makeSquare(c.target)} nicht mehr.`;
    case 'ignored': return `${up(DEIN[c.role])} auf ${makeSquare(c.sq)} war schon angegriffen.`;
  }
}
/** `du verlierst den Turm`, or what is left of a longer trade: `du verlierst unterm Strich einen Turm`. */
const deal = (c: Loot, verb: string, mine: boolean): string =>
  `${verb} ${c.net ? 'unterm Strich ' : ''}${several(c.won, c.net ? EINEN : mine ? DEN : DEINEN)}${c.lost.length ? ` gegen ${several(c.lost, EINEN)}` : ''}`;
/** What changes hands, seen from whoever gains by it, and after how many half moves it stands beside the board. */
export interface Loot { won: Role[]; lost: Role[]; net: boolean; at: number }
/** Right after the move it is won, a few moves later it is what the reason leads to. */
const result = (c: Loot, verb: string, mine: boolean, why: string): string => `${why && c.at > 1 ? `So ${deal(c, `${verb} du`, mine)}` : up(deal(c, `du ${verb}`, mine))}.`;

export interface Said {
  motif: Motif | null;
  /** All of it, for where there is nothing but text. */
  text: string;
  /** The reason alone. What is won or lost stands in `loot` and can be shown as pieces. */
  why: string;
  loot: Loot | null;
  /** For a mistake: which look would have stopped it, and the most valuable thing it costs. */
  cause?: Cause; costs?: Role | null;
  /** What the sentences are about, to be drawn. */
  about: Claim[];
}
const NOTHING: Said = { motif: null, text: '', why: '', loot: null, about: [] };
/** The reason as it shows right after the move. How the king is caught at the end only shows at the end. */
function reason(claims: readonly Claim[], mine: boolean): { why: string; top: Claim | null } {
  const m = claims.find((c) => c.k === 'mate'), now = m?.k === 'mate' && m.n > 1 ? claims.filter((c) => c.k !== 'smothered' && c.k !== 'backRank') : claims, top = main(now);
  if (!top || top.k === 'wins') return { why: '', top: null };
  return { why: [m && top !== m && m.k === 'mate' && m.n === 1 ? sentence(m, mine) : '', sentence(top, mine), m && top !== m && m.k === 'mate' && m.n > 1 ? sentence(m, mine) : ''].filter(Boolean).join(' '), top };
}
const lootOf = (claims: readonly Claim[]): Loot | null => { const w = claims.find((c) => c.k === 'wins'); return w?.k === 'wins' ? { won: w.won, lost: w.lost, net: w.net, at: w.at } : null; };
/** Whether the reason has already said what is won. */
const told = (top: Claim | null, w: Loot): boolean => (top?.k === 'free' || top?.k === 'dear') && w.won.length === 1 && w.won[0] === top.role && !w.lost.length && !w.net;

/** The later own move that explains the win, when nothing certain can be said about the first. */
export function later(pos: Chess, line: readonly string[], claims: readonly Claim[]): { claims: Claim[]; at: number; pos: Chess; line: string[] } | null {
  const w = claims.find((c) => c.k === 'wins');
  if (claims.length !== 1 || w?.k !== 'wins') return null;
  const r = play(pos, line);
  for (let at = 2; at < Math.min(r.line.length, 7); at += 2) {
    const c = achieves(r.at[at]!, r.line.slice(at)), good = c.filter((x) => promised(x).some((p) => p !== null && w.won.includes(p)));
    if (good.length) return { claims: good, at, pos: r.at[at]!, line: r.line.slice(at) };
  }
  return null;
}
/** Why this move is strong, `line` starts with it. `least` half moves of it are one idea. */
export function explain(pos: Chess, line: readonly string[], mate: number | null = null, least = 1): Said {
  if (!line[0]) return NOTHING;
  const claims = achieves(pos, line, mate, null, false, least), { why: now, top } = reason(claims, true), then = now ? null : later(pos, line, claims), loot = lootOf(claims);
  let why = now;
  if (then) {
    const when = then.at === 2 ? 'Danach' : 'Später', what = sentence(main(then.claims)!, true);
    why = /^Du schlägst/.test(what) ? what.replace(/^Du schlägst/, `${when} schlägst du`) : `${when} ${verb(deed(then.pos, then.line[0]!), true)}. ${what}`;
  }
  const end = loot && !told(then ? main(then.claims) : top, loot) ? result(loot, 'gewinnst', true, why) : '';
  return { motif: motif(claims), why, loot, text: [why, end].filter(Boolean).join(' '), about: top ? [top] : [] };
}
/** What this one move of a longer line does, for the moment it is on the board. The result is left out, it is still to come. */
export function glance(pos: Chess, line: readonly string[], mine = true): Said {
  const claims = achieves(pos, line).filter((c) => c.k !== 'wins'), { why, top } = reason(claims, mine);
  return top ? { ...NOTHING, motif: motif([top]), text: why, why, about: [top] } : NOTHING;
}
/** For a mistake, to be read with the answer on the board. `claims` come from `fails`. */
export function blame(claims: readonly Claim[]): Said {
  const cause = claims.find((c) => c.k === 'stepped' || c.k === 'left' || c.k === 'ignored'), m = claims.find((c) => c.k === 'mate' || c.k === 'mating'), loot = lootOf(claims);
  const { why: how, top } = reason(claims.filter((c) => !['stepped', 'left', 'ignored', 'free', 'dear', 'wins'].includes(c.k)), false);
  // The own part in it comes first. How the answer does it only stands there when there is none.
  const why = m ? how : cause ? sentence(cause, false) : how, end = !m && loot ? result(loot, 'verlierst', false, why) : '';
  const why0: Cause = m ? 'mate' : cause ? ({ stepped: 'offered', left: 'unguarded', ignored: 'overlooked' } as const)[cause.k as 'left'] : how || loot ? 'answer' : 'other';
  // Only what is really gone in the end, not a piece that was traded for one of the same worth.
  return { motif: motif(claims), why, loot: m ? null : loot, text: [why, end].filter(Boolean).join(' '), about: [cause && !m ? cause : null, !cause || m ? top : null].filter((c): c is Claim => Boolean(c)), cause: why0, costs: m ? 'king' : loot ? loot.won.find((r) => !loot.lost.some((x) => VALUE[x] >= VALUE[r])) ?? null : null };
}
/** The mistake somebody has just avoided, `line` starts with it. It is not on the board, so here the moves are named. */
export function warn(pos: Chess, line: readonly string[], mate: number | null = null): Said {
  const claims = fails(pos, line[0]!, line.slice(1), mate), m = claims.find((c) => c.k === 'mate' || c.k === 'mating'), loot = lootOf(claims), r = play(pos, line.slice(0, 2)), answer = line[1] ? deed(r.at[1]!, line[1]) : null;
  const then = m ? (answer?.mate ? 'bist du matt' : 'setzt dich der Gegner matt') : answer ? `${verb(answer, false)}${loot && !(loot.won.length === 1 && loot.won[0] === answer.took && !loot.lost.length) ? `, und ${deal(loot, 'du verlierst', false)}` : ''}` : 'steht der Gegner besser';
  const text = `${doing(deed(pos, line[0]!))} wäre ein Fehler. Dann ${then}.`;
  return { motif: motif(claims), text, why: text, loot, about: [] };
}
