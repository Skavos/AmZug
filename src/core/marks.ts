import type { Chess } from 'chessops/chess';
import type { Role, Square } from 'chessops/types';
import { other, type Color } from './chess.ts';
import { attackers } from './facts.ts';
import type { Claim } from './why.ts';

/** What a sentence is about, drawn on the board: lines from the piece that does it to what it hits, rings around the rest. */
export interface Mark { from?: Square; at: Square }

/**
 * `shown` is the position on the board, `by` the side whose move is explained. Nothing is drawn that does not stand
 * there any more, so a drawing can never name the wrong piece.
 */
export function marks(claims: readonly Claim[], shown: Chess, by: Color): Mark[] {
  const b = shown.board, foe = other(by), out: Mark[] = [];
  const is = (sq: Square, role: Role, c: Color): boolean => b.getRole(sq) === role && b.getColor(sq) === c;
  const king = b.kingOf(foe), shut = (): void => { if (king !== undefined) for (const sq of around(king)) if (b[foe].has(sq)) out.push({ at: sq }); };
  for (const c of claims) switch (c.k) {
    case 'fork': if (is(c.by, c.role, by)) for (const t of c.targets.slice(0, 3)) if (is(t.sq, t.role, foe)) out.push({ from: c.by, at: t.sq }); break;
    // One line through both: that they stand behind each other is the whole point.
    case 'pin': case 'skewer': if (is(c.by, c.role, by) && is(c.front, c.frontRole, foe) && is(c.back, c.backRole, foe)) out.push({ from: c.by, at: c.back }, { at: c.front }); break;
    case 'tied': if (is(c.guard, c.role, foe)) out.push({ at: c.guard }); break;
    case 'discovered': if (is(c.by, c.role, by) && is(c.target, c.targetRole, foe)) out.push({ from: c.by, at: c.target }); break;
    case 'double': if (king !== undefined) for (const sq of attackers(b, king, by)) out.push({ from: sq, at: king }); break;
    case 'guardGone': if (is(c.target, c.targetRole, foe)) out.push({ at: c.target }); break;
    case 'trapped': if (is(c.sq, c.role, foe)) out.push({ at: c.sq }); break;
    case 'backRank': case 'smothered': shut(); break;
    case 'mate': if (c.n === 1 && shown.isCheckmate() && king !== undefined && !claims.some((x) => x.k === 'double')) for (const sq of attackers(b, king, by)) out.push({ from: sq, at: king }); break;
    default:
  }
  return out;
}
const around = (sq: Square): Square[] => [-9, -8, -7, -1, 1, 7, 8, 9].map((d) => sq + d).filter((t) => t >= 0 && t < 64 && Math.abs((t & 7) - (sq & 7)) <= 1);
