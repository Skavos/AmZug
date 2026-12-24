import type { Chess } from 'chessops/chess';
import { after, moveOf, ending, fenOf, keyOf, type Color } from './chess.ts';
import type { Engines } from './engines.ts';
import { attackers, exchange, VALUE } from './facts.ts';
import type { Choice } from './net.ts';
import { candidates, choose, mindOf } from './player.ts';
import { REPLIES } from './repertoire.ts';
import type { Rng } from './rng.ts';
import { win } from './win.ts';

/** What somebody likes to do on the board. The strength stays the same (`tests/foes.test.ts`). */
export type Habit = 'attack' | 'trade' | 'queen' | 'calm' | 'plain';
export interface Station { id: string; name: string; strength: number; habit: Habit; note: string }

/** The line from the first game to a strong club player. The strengths never change, so getting past one means something. */
export const STATIONS: Station[] = [
  { id: 'jonas', name: 'Jonas', strength: 500, habit: 'queen', note: 'Lernt noch. Holt gern früh die Dame heraus.' },
  { id: 'ida', name: 'Ida', strength: 650, habit: 'plain', note: 'Kennt die Regeln und lässt oft etwas stehen.' },
  { id: 'bruno', name: 'Bruno', strength: 800, habit: 'attack', note: 'Greift an, auch wenn es zu früh ist.' },
  { id: 'karin', name: 'Karin', strength: 950, habit: 'trade', note: 'Tauscht, was sich tauschen lässt.' },
  { id: 'emil', name: 'Emil', strength: 1100, habit: 'calm', note: 'Spielt ruhig und wartet auf deinen Fehler.' },
  { id: 'selma', name: 'Selma', strength: 1250, habit: 'attack', note: 'Sucht immer den König.' },
  { id: 'otto', name: 'Otto', strength: 1400, habit: 'plain', note: 'Spielt solide, ohne Vorlieben.' },
  { id: 'greta', name: 'Greta', strength: 1550, habit: 'trade', note: 'Tauscht gern ab und spielt das Endspiel.' },
  { id: 'anton', name: 'Anton', strength: 1700, habit: 'attack', note: 'Greift an und rechnet dabei genau.' },
  { id: 'vera', name: 'Vera', strength: 1850, habit: 'calm', note: 'Gibt wenig her. Du musst selbst etwas finden.' },
  { id: 'konrad', name: 'Konrad', strength: 2000, habit: 'trade', note: 'Tauscht ab, bis nur sein Vorteil bleibt.' },
  { id: 'adele', name: 'Adele', strength: 2200, habit: 'attack', note: 'Nutzt fast jeden Fehler.' },
  { id: 'viktor', name: 'Viktor', strength: 2400, habit: 'plain', note: 'Macht kaum noch Fehler.' },
];
export const stationById = (id: string): Station | undefined => STATIONS.find((s) => s.id === id);

/** How much more often this move is played by somebody with this habit. */
export function liking(pos: Chess, uci: string, habit: Habit, ply: number): number {
  if (habit === 'plain') return 1;
  const m = moveOf(pos, uci), role = pos.board.getRole(m.from)!, taken = pos.board.getRole(m.to), foe = pos.turn === 'white' ? 'black' : 'white';
  const real = taken && pos.board.getColor(m.to) === foe ? taken : null;
  if (habit === 'trade') return real && VALUE[real] === VALUE[role] && !attackers(pos.board, m.to, foe).isEmpty() ? 3 : 1;
  if (habit === 'queen') return role === 'queen' && ply < 16 ? 2.5 : 1;
  const next = after(pos, uci), king = pos.board.kingOf(foe)!, near = Math.max(Math.abs((m.to & 7) - (king & 7)), Math.abs((m.to >> 3) - (king >> 3)));
  if (habit === 'attack') return (next.isCheck() ? 1.8 : 1) * (near <= 2 && role !== 'king' ? 1.5 : 1);
  // Calm: no pawn storms, no checks for their own sake.
  return next.isCheck() && exchange(next, m.to) > 0 ? 0.4 : role === 'pawn' && near <= 3 && ply > 12 ? 0.6 : 1;
}
const bend = (c: readonly Choice[], pos: Chess, habit: Habit, ply: number): Choice[] => {
  if (habit === 'plain') return [...c];
  const w = c.map((x) => ({ uci: x.uci, p: x.p > 0.002 ? x.p * liking(pos, x.uci, habit, ply) : x.p })), sum = w.reduce((s, x) => s + x.p, 0);
  return w.map((x) => ({ uci: x.uci, p: x.p / sum })).sort((a, b) => b.p - a.p);
};

export interface Foe { strength: number; habit: Habit; /** Plays into the openings the player is learning, as long as they last. */ steer: boolean }
/** The opponent's move. It sees the board and nothing else: not the player's level, not the result so far. */
export async function answer(foe: Foe, h: readonly Chess[], e: Engines, r: Rng, ply = h.length - 1): Promise<string> {
  const pos = h.at(-1)!, mind = mindOf(foe.strength), me: Color = pos.turn;
  const all = await e.policy(mind.level, h, mind.heat), book = foe.steer && REPLIES.get(`${me === 'white' ? 'black' : 'white'}:${keyOf(pos)}`);
  if (book) {
    const known = all.filter((c) => book.has(c.uci)), share = known.reduce((s, c) => s + c.p, 0);
    if (known.length && r() < 0.9) return choose(known.map((c) => ({ ...c, p: c.p / share + 0.15 })), { ...mind, sight: 0 }, r);
  }
  const c = bend(all, pos, foe.habit, ply);
  if (!mind.sight) return choose(c, mind, r);
  const cand = candidates(c), found = await e.lines(fenOf(pos), 'nodes 4000', cand.length, cand);
  return choose(c, mind, r, new Map(found.map((x) => [x.uci, win(x.cp)])));
}
export { ending };
