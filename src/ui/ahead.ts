import { after, read, START, uciOf, parseSan, type Chess, type Color, type NormalMove } from '../core/chess.ts';
import { CLASSICS } from '../core/classics.ts';
import { ENDINGS } from '../core/endings.ts';
import { itemsOf, leadOf, openingLesson, placesOf, quizOf, runs, type Step } from '../core/plan.ts';
import { placeOf } from '../core/repertoire.ts';
import { positions } from '../core/review.ts';
import type { App } from './app.ts';
import { face } from './bits.ts';
import { mini } from './board.ts';
import { prepare } from './round.ts';

const board = (pos: Chess, side: Color): HTMLElement => mini(pos, side);
/** The very position that comes when this step is started, or who one plays against. */
export async function ahead(app: App, x: Step): Promise<HTMLElement | null> {
  const s = app.save;
  switch (x.do) {
    case 'round': case 'focus': { const r = await prepare(app, x.do === 'focus' ? x.motifs : undefined, x.ease), it = r.show ?? r.items[0]; if (!it) return null; const q = quizOf(it), p = read(q.fen); return board(q.last ? after(p, q.last) : p, q.side); }
    case 'rest': { const r = s.paused, items = r && itemsOf(s, await app.bank(), r), it = items?.[r!.marks.length]; if (!it) return null; const q = quizOf(it), p = read(q.fen); return board(q.last ? after(p, q.last) : p, q.side); }
    case 'resume': return s.live ? board(positions(s.live).at(-1)!, s.live.side) : null;
    case 'look': { const g = s.games.at(-1), t = g?.stops?.find((y) => y.turning) ?? g?.stops?.[0]; if (!g) return null; if (!t) return face(g.foe); const p = read(t.own.fen); return board(t.own.last ? after(p, t.own.last) : p, g.side); }
    case 'game': { const l = x.kind === 'short' ? leadOf(s, Date.now()) : null; return l?.foe === x.foe ? board(read(l.fen), l.side) : face(x.foe); }
    case 'opening': { const l = openingLesson(s, x.id, x.line), n = l?.nodes.find((y) => !s.cards[`o:${y.id}`]) ?? l?.nodes[0]; return n ? board(placeOf(n), n.opening.side) : null; }
    case 'drill': { const r = runs(s, Date.now(), x.id)[0], n = r?.nodes.at(-1); return n ? board(placeOf(n), n.opening.side) : null; }
    case 'basic': { const p = placesOf(s, await app.places(), x.id, 1).list[0]; if (!p) return null; const now = after(read(p.fen), p.last); return board(now, now.turn); }
    case 'ending': { const e = ENDINGS.find((y) => y.id === x.id)!, p = read(e.starts[(s.endings[x.id]?.done ?? 0) % e.starts.length]!); return board(p, p.turn); }
    case 'classic': { const c = CLASSICS.find((y) => y.id === x.id)!; return board(c.moves.split(' ').slice(0, c.from).reduce((p, m) => after(p, uciOf(p, parseSan(p, m) as NormalMove)), read(START)), c.side); }
    default: return null;
  }
}
