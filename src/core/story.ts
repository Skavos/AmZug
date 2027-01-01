import { after, isLegal, read, type Chess } from './chess.ts';
import { marks } from './marks.ts';
import type { Game } from './save.ts';
import type { Sign, Step } from './steps.ts';
import { tell } from './tell.ts';
import { glance } from './why.ts';

/** A game move by move. Only a few moves carry a sign and a reason, the others just say what was played. */
export interface Beat extends Step { /** Number of the move as a chess player counts it. */ n: number; /** Points of the player after it. */ stand?: number }
export const CALLED: Record<Sign, string> = { gut: 'guter Zug', fehler: 'grober Fehler', stark: 'starker Zug', ungenau: 'ungenau' };
/** Games from before signs were stored still know the places of their look back. */
const signsOf = (g: Game): Map<number, Sign> => new Map(g.signs?.map((x) => [x.n, x.is] as const) ?? (g.stops ?? []).map((x) => [x.ply, 'fehler'] as const));

export function story(g: Game, foe: string): Beat[] {
  const signs = signsOf(g), stops = new Map((g.stops ?? []).map((x) => [x.ply, x.own]));
  let p: Chess = read(g.start);
  const first = p.turn === 'white' ? 0 : 1;
  const all: Beat[] = [];
  for (const [i, uci] of g.moves.entries()) {
    // A game from a damaged backup is shown as far as it makes sense.
    if (!isLegal(p, uci)) break;
    const from = p, to = after(p, uci), own = from.turn === g.side, sign = signs.get(i), see = sign === 'stark' ? glance(from, [uci], own) : null;
    p = to;
    const plain = `${own ? 'Du' : foe}: ${tell(from, uci)}.`, why = own && sign === 'fehler' ? stops.get(i)?.why : see?.text;
    all.push({ from, to, uci, own, n: Math.floor((i + first) / 2) + 1, text: why || plain, marks: see ? marks(see.about, to, g.side) : [], ...(sign ? { sign } : {}), ...(g.curve?.[i + 1] === undefined ? {} : { stand: g.curve[i + 1]! }) });
  }
  return all;
}
/** Where to begin: where the game turned, else the first place with a sign, else the end. */
export const entry = (g: Game): number => { const t = g.stops?.find((x) => x.turning) ?? g.stops?.[0]; return t ? t.ply : g.signs?.[0]?.n ?? g.moves.length - 1; };
