import { after, keyOf, parseSan, read, START, uciOf, type NormalMove } from './chess.ts';
import { OPENINGS, type Opening } from './openings.ts';

export interface Step { san: string; why?: string }
/** Reads a line as it is written in `openings.ts`. */
export const readLine = (moves: string): Step[] => moves.split('|').map((m) => { const [san, ...why] = m.trim().split(': '); return why.length ? { san: san!, why: why.join(': ') } : { san: san! }; });

/** One position in which the player has to know the move. Lines share their first ones. */
export interface Node {
  id: string;
  opening: Opening;
  line: string;
  /** All moves so far. */
  path: string[];
  move: string;
  why: string;
  /** How many own moves came before. */
  depth: number;
}
export const NODES: Node[] = [];
/** What opponents may play to stay inside the repertoire, by position. */
export const REPLIES = new Map<string, Set<string>>();
for (const opening of OPENINGS) for (const l of opening.lines) {
  let pos = read(START), depth = 0;
  const path: string[] = [];
  for (const s of readLine(l.moves)) {
    const m = parseSan(pos, s.san);
    if (!m) throw new Error(`${opening.name}, ${l.name}: ${s.san}`);
    const uci = uciOf(pos, m as NormalMove), key = keyOf(pos);
    if (s.why) {
      const id = `${opening.side[0]}:${key}`;
      if (!NODES.some((n) => n.id === id)) NODES.push({ id, opening, line: l.name, path: [...path], move: uci, why: s.why, depth });
      depth++;
    } else REPLIES.set(`${opening.side}:${key}`, (REPLIES.get(`${opening.side}:${key}`) ?? new Set()).add(uci));
    path.push(uci);
    pos = after(pos, uci);
  }
}
const BY = new Map(NODES.map((n) => [n.id, n]));
export const nodeById = (id: string): Node | undefined => BY.get(id);
export const nodeAt = (side: 'white' | 'black', key: string): Node | undefined => BY.get(`${side[0]}:${key}`);
