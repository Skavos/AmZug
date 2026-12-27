import { attacks } from 'chessops/attacks';
import { SquareSet } from 'chessops/squareSet';
import type { Chess } from 'chessops/chess';
import type { Role, Square } from 'chessops/types';
import { makeSquare, moveOf, other, say } from './chess.ts';
import type { Cause } from './aim.ts';
import { attackers, between, capturesOn, exchange, loose, material, passed, pinnedTo, play, settle, trapped, VALUE, type Run } from './facts.ts';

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
  | { k: 'promotes'; role: Role }
  | { k: 'offer'; role: Role; take: string; next: string }
  | { k: 'wins'; won: Role[]; lost: Role[]; /** Other pieces of the same worth were traded on the way. */ net: boolean }
  | { k: 'stepped'; role: Role; sq: Square; by: Role }
  | { k: 'left'; role: Role; target: Square; targetRole: Role }
  | { k: 'ignored'; role: Role; sq: Square; by: Role };

export type Motif = 'mate' | 'backRank' | 'smothered' | 'free' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'double' | 'guardGone' | 'trapped' | 'promotes' | 'offer';

/** What the side to move achieves with this line. `mate` is the engine's promise in moves, if there is one. `paid` is what it lost the move before, `grew` that a pawn became a piece there: taking that piece is not worth what it looks. */
export function achieves(pos: Chess, line: readonly string[], mate: number | null = null, paid: Role | null = null, grew = false): Claim[] {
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

  const end = settle(r), stays = !(r.takes[1] && r.takes[1].at === first.to);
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
  if (!stays && r.line[2] && (mated || mate !== null && mate > 0 || gain > 0) && VALUE[r.takes[1]!.role] > VALUE[took?.role ?? 'pawn'] - (took ? 0 : 1)) out.push({ k: 'offer', role: r.takes[1]!.role, take: say(next, r.line[1]!), next: say(r.at[2]!, r.line[2]) });
  const queen = r.promotes.findIndex((x, i) => i % 2 === 0 && x !== null && i <= end);
  if (queen >= 0) out.push({ k: 'promotes', role: r.promotes[queen]! });
  const w = !mated && !grew && gain > 0 ? balance(r, end, paid) : null;
  if (!w) return out;
  // A true sentence is no reason yet. It only counts when what it names is what is won in the end.
  return [...out.filter((c) => (mate !== null && mate > 0) || prize(c).some((x) => x === null || w.won.includes(x))), { k: 'wins', ...w }];
}
/** What this claim promises to win. Null: nothing it could be measured by. */
function prize(c: Claim): (Role | null)[] {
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

/** Everything taken in the line, equal pieces struck off against each other. Null when it is too much for one sentence. */
function balance(r: Run, end: number, paid: Role | null): { won: Role[]; lost: Role[]; net: boolean } | null {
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
  const did = achieves(next, line, mate, r.takes[0]?.role ?? null, Boolean(move.promotion)), hit = moveOf(next, answer), role = next.board.getRole(hit.to), by = next.board.getRole(hit.from)!;
  if (role && next.board.getColor(hit.to) === us && exchange(next, hit.to) > 0 && did.some((c) => c.k === 'wins')) {
    const quiet = passed(pos), before = pos.board.getRole(hit.to) === role && pos.board.getColor(hit.to) === us;
    const guarded = before && attacks(pos.board.get(move.from)!, move.from, pos.board.occupied).has(hit.to);
    const stillGuards = next.board.get(move.to)?.color === us && attacks(next.board.get(move.to)!, move.to, next.board.occupied).has(hit.to);
    if (hit.to === move.to) out.push({ k: 'stepped', role, sq: hit.to, by });
    else if (before && quiet && exchange(quiet, hit.to) > 0) out.push({ k: 'ignored', role, sq: hit.to, by });
    else if (guarded && !stillGuards) out.push({ k: 'left', role: pos.board.getRole(move.from)!, target: hit.to, targetRole: role });
  }
  // Whoever loses a pawn in the end did not lose it because the queens were traded.
  const w = did.find((c) => c.k === 'wins');
  return [...out.filter((c) => w?.k !== 'wins' || prize(c).some((x) => x !== null && w.won.includes(x))), ...did];
}
/** Own pieces that hang after this move although nothing forces it. For the hint before a mistake is shown. */
export const hanging = (pos: Chess): Square[] => loose(pos, other(pos.turn));

// ---- Sentences ----
type Words = Record<Role, string>;
export const DER: Words = { pawn: 'der Bauer', knight: 'der Springer', bishop: 'der Läufer', rook: 'der Turm', queen: 'die Dame', king: 'der König' };
export const DEN: Words = { pawn: 'den Bauern', knight: 'den Springer', bishop: 'den Läufer', rook: 'den Turm', queen: 'die Dame', king: 'den König' };
export const DEIN: Words = { pawn: 'dein Bauer', knight: 'dein Springer', bishop: 'dein Läufer', rook: 'dein Turm', queen: 'deine Dame', king: 'dein König' };
export const DEINEN: Words = { pawn: 'deinen Bauern', knight: 'deinen Springer', bishop: 'deinen Läufer', rook: 'deinen Turm', queen: 'deine Dame', king: 'deinen König' };
export const EINEN: Words = { pawn: 'einen Bauern', knight: 'einen Springer', bishop: 'einen Läufer', rook: 'einen Turm', queen: 'eine Dame', king: 'einen König' };
const ZWEI: Words = { pawn: 'zwei Bauern', knight: 'zwei Springer', bishop: 'zwei Läufer', rook: 'zwei Türme', queen: 'zwei Damen', king: '' };
const who = (r: Role): string => (r === 'queen' ? 'die' : 'der');
export const up = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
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
/**
 * Every sentence says which move it is about, because the board may have moved on by the time it is read, and whose
 * piece it is: the player's own are always "dein", those of the opponent never. `mine`: the player made this move.
 * `after`: the sentence before has already named the move.
 */
function sentence(c: Claim, move: string, mine: boolean, after = false): string {
  const [our, ourA, their, theirA] = mine ? [DEIN, DEINEN, DER, DEN] : [DER, DEN, DEIN, DEINEN];
  switch (c.k) {
    case 'mate': return c.n === 1 ? `${move} setzt matt.` : c.n <= FORESEEN ? `${move} führt in ${c.n} Zügen zum Matt.` : `${move} führt zum Matt.`;
    case 'mating': return `${move} führt zum Matt.`;
    case 'backRank': return mine ? 'Dem König versperren seine eigenen Bauern die Flucht.' : 'Deine eigenen Bauern versperren deinem König die Flucht.';
    case 'smothered': return mine ? 'Dem König versperren seine eigenen Figuren jedes Feld.' : 'Deine eigenen Figuren versperren deinem König jedes Feld.';
    case 'free': return `${move} schlägt ${theirA[c.role]} auf ${makeSquare(c.sq)}, ${who(c.role)} nicht gedeckt war.`;
    case 'dear': return `${move} schlägt ${theirA[c.role]}, ${who(c.role)} mehr wert ist als ${our[c.by]}.`;
    case 'fork': return `Mit ${move} greift ${our[c.role]} ${several(c.targets.slice(0, 3).map((t) => t.role), theirA)} gleichzeitig an.`;
    case 'pin': return `Nach ${move} ist ${their[c.frontRole]} auf ${makeSquare(c.front)} gefesselt: Dahinter steht ${their[c.backRole]}.`;
    case 'skewer': return `Nach ${move} muss ${their[c.frontRole]} weg, dahinter steht ${their[c.backRole]}.`;
    case 'tied': return `${after ? `${up(their[c.role])} auf ${makeSquare(c.guard)} kann` : `Nach ${move} kann ${their[c.role]} auf ${makeSquare(c.guard)}`} nicht zurückschlagen, weil ${c.role === 'queen' ? 'sie' : 'er'} an ${theirA[c.back]} gefesselt ist.`;
    case 'discovered': return `${move} macht die Linie frei: ${up(our[c.role])} ${c.targetRole === 'king' ? 'gibt Schach' : `greift ${theirA[c.targetRole]} an`}.`;
    case 'double': return `${after ? 'Zwei Figuren geben' : `Mit ${move} geben zwei Figuren`} gleichzeitig Schach.`;
    case 'guardGone': return `${move} schlägt ${theirA[c.role]}, ${who(c.role)} ${theirA[c.targetRole]} auf ${makeSquare(c.target)} gedeckt hat.`;
    case 'trapped': return `Nach ${move} hat ${their[c.role]} auf ${makeSquare(c.sq)} kein sicheres Feld mehr.`;
    case 'promotes': return `${up(our.pawn)} wird ${c.role === 'queen' ? 'zur Dame' : `zum ${{ knight: 'Springer', bishop: 'Läufer', rook: 'Turm' }[c.role as 'rook']}`}.`;
    case 'offer': return `${after ? '' : `${move} gibt ${ourA[c.role]} her: `}Nach ${plain(c.take)} kommt ${plain(c.next)}.`;
    case 'wins': return '';
    // What the player's own move had to do with it. These name his pieces, whoever moved.
    case 'stepped': return `Auf ${makeSquare(c.sq)} schlägt ${DER[c.by]} ${DEINEN[c.role]}.`;
    case 'left': return `${up(DEIN[c.role])} deckt ${DEINEN[c.targetRole]} auf ${makeSquare(c.target)} nicht mehr.`;
    case 'ignored': return `${up(DEIN[c.role])} auf ${makeSquare(c.sq)} war schon angegriffen.`;
  }
}
/** `du verlierst den Turm`, or what is left of a longer trade: `du verlierst unterm Strich einen Turm`. */
const deal = (c: Claim & { k: 'wins' }, verb: string, mine: boolean): string =>
  `${verb} ${c.net ? 'unterm Strich ' : ''}${several(c.won, c.net ? EINEN : mine ? DEN : DEINEN)}${c.lost.length ? ` gegen ${several(c.lost, EINEN)}` : ''}`;
/** Signs for check and mate only get in the way inside a sentence. */
export const plain = (move: string): string => move.replace(/[+#]/g, '');

export interface Said { motif: Motif | null; text: string; /** For a mistake: which look would have stopped it, and the most valuable thing it costs. */ cause?: Cause; costs?: Role | null; /** What the sentences are about, to be drawn. */ about?: Claim[] }
/** For a strong move, `move` in words. `then`: the first later move that has a reason, when the first one only prepares it. */
export function praise(claims: readonly Claim[], move: string, then: { claims: readonly Claim[]; move: string } | null = null): Said {
  const later = then && main(then.claims), top = main(claims), w = claims.find((c) => c.k === 'wins'), m = claims.find((c) => c.k === 'mate'), name = plain(move);
  const said = w && top && (top.k === 'free' || top.k === 'dear') && w.won.length === 1 && w.won[0] === top.role && !w.lost.length && !w.net;
  const how = [m && top !== m ? sentence(m, name, true) : '', top && top.k !== 'wins' ? sentence(top, name, true, !!m && top !== m) : later ? sentence(later, plain(then.move), true) : ''].filter(Boolean);
  if (w && !said) how.push(how.length ? `${up(deal(w, 'du gewinnst', true))}.` : `Mit ${name} ${deal(w, 'gewinnst du', true)}.`);
  return { motif: motif(claims), text: how.join(' '), about: top ? [top] : [] };
}
/** The later own move that explains the win, when nothing certain can be said about the first. */
export function later(pos: Chess, line: readonly string[], claims: readonly Claim[]): { claims: Claim[]; move: string; at: number } | null {
  const w = claims.find((c) => c.k === 'wins');
  if (claims.length !== 1 || w?.k !== 'wins') return null;
  const r = play(pos, line);
  for (let at = 2; at < Math.min(r.line.length, 7); at += 2) {
    const c = achieves(r.at[at]!, r.line.slice(at)), good = c.filter((x) => prize(x).some((p) => p !== null && w.won.includes(p)));
    if (good.length) return { claims: good, move: say(r.at[at]!, r.line[at]!), at };
  }
  return null;
}
/** Why this move is strong, `line` starts with it. */
export function explain(pos: Chess, line: readonly string[], mate: number | null = null): Said {
  const claims = achieves(pos, line, mate);
  return line[0] ? praise(claims, say(pos, line[0]), later(pos, line, claims)) : { motif: null, text: '' };
}
/** What this one move of a longer line does, for the moment it is on the board. Only the result is left out, it is still to come. */
export function glance(pos: Chess, line: readonly string[]): Said {
  const top = main(achieves(pos, line).filter((c) => c.k !== 'wins'));
  return top ? { motif: motif([top]), text: sentence(top, plain(say(pos, line[0]!)), true), about: [top] } : { motif: null, text: '', about: [] };
}
/** For a mistake: `answer` is the move that punishes it, in words. */
export function blame(claims: readonly Claim[], answer: string): Said {
  const cause = claims.find((c) => c.k === 'stepped' || c.k === 'left' || c.k === 'ignored'), m = claims.find((c) => c.k === 'mate' || c.k === 'mating'), w = claims.find((c) => c.k === 'wins'), name = plain(answer);
  const how = main(claims.filter((c) => !['stepped', 'left', 'ignored', 'free', 'dear', 'wins', 'mate', 'mating'].includes(c.k)));
  const parts: string[] = [];
  if (m) {
    parts.push(sentence(m, name, false));
    if (how && !(m.k === 'mate' && m.n === 1 && !['backRank', 'smothered', 'double'].includes(how.k))) parts.push(sentence(how, name, false, true));
  } else {
    // The own part in it comes first. How the answer does it only stands there when there is none.
    if (cause) parts.push(sentence(cause, name, false)); else if (how) parts.push(sentence(how, name, false));
    if (w) parts.push(cause || how ? `${up(deal(w, 'du verlierst', false))}.` : `Nach ${name} ${deal(w, 'verlierst du', false)}.`);
  }
  const why: Cause = m ? 'mate' : cause ? ({ stepped: 'offered', left: 'unguarded', ignored: 'overlooked' } as const)[cause.k as 'left'] : how || w ? 'answer' : 'other';
  // Only what is really gone in the end, not a piece that was traded for one of the same worth.
  return { motif: motif(claims), text: parts.join(' '), about: [m && !how ? m : null, cause, !cause || m ? how : null].filter((c): c is Claim => Boolean(c)), cause: why, costs: m ? 'king' : w?.k === 'wins' ? w.won.find((r) => !w.lost.some((x) => VALUE[x] >= VALUE[r])) ?? null : null };
}
/** The mistake somebody has just avoided. It is not on the board, so only moves and pieces are named, no squares. */
export function warn(claims: readonly Claim[], move: string, answer: string): string {
  const m = claims.find((c) => c.k === 'mate' || c.k === 'mating'), w = claims.find((c) => c.k === 'wins'), then = plain(answer);
  return `${plain(move)} wäre ein Fehler. ${m ? `Dann ${m.k === 'mate' && m.n === 1 ? `setzt ${then} matt` : `führt ${then} zum Matt`}` : `Dann kommt ${then}, und ${w ? deal(w, 'du verlierst', false) : 'der Gegner steht besser'}`}.`;
}
