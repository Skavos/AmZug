import type { Color } from '../core/chess.ts';
import { ENDINGS } from '../core/endings.ts';
import { CLASSICS } from '../core/classics.ts';
import { stationById } from '../core/foes.ts';
import { isDue } from '../core/memory.ts';
import { OPENINGS } from '../core/openings.ts';
import { coming, lead, nextStation, openingLesson, runs, sideNext, type Met, type Step } from '../core/plan.ts';
import type { Kind, Save } from '../core/save.ts';
import { SHORT } from '../core/scenes.ts';
import { NAME } from '../core/why.ts';

/** All names in one place, so the same thing is called the same everywhere. */
export const toMove = (c: Color): string => (c === 'white' ? 'Weiß am Zug' : 'Schwarz am Zug');
export const colour = (c: Color): string => (c === 'white' ? 'Weiß' : 'Schwarz');
export const openingName = (id: string): string => OPENINGS.find((o) => o.id === id)?.name ?? '';
export const endingName = (id: string): string => ENDINGS.find((o) => o.id === id)?.name ?? '';
export const classicName = (id: string): string => CLASSICS.find((o) => o.id === id)?.name ?? '';
export const foeName = (id: string): string => stationById(id)?.name ?? '';
export const GAME: Record<Kind, string> = { short: 'Kurzpartie', practice: 'Übungspartie', rated: 'Wertungspartie' };
export const COURSE = { besser: 'Verbessert', gehalten: 'Gehalten', schlechter: 'Abgerutscht' };
export const END: Record<string, string> = { mate: 'Matt', stalemate: 'Patt', material: 'Zu wenig Figuren zum Mattsetzen', repetition: 'Dreimal dieselbe Stellung', fifty: '50 Züge ohne Fortschritt', resign: 'Aufgegeben', short: `${SHORT} Züge gespielt`, draw: 'Remis vereinbart' };
export const result = (score: number): string => (score === 1 ? 'Gewonnen' : score === 0 ? 'Verloren' : 'Remis');
/** The button for a tip says how many are left. Where one was taken already it costs nothing more. */
export const tipKey = (t: { left: number; free: boolean }): string => (t.free ? 'Tipp' : t.left ? `Tipp, noch ${t.left}` : 'Kein Tipp mehr');
export const moves = (n: number): string => (n === 1 ? '1 Zug' : `${n} Züge`);
export const inMoves = (n: number): string => (n === 1 ? 'einem Zug' : `${n} Zügen`);

/** Why this line is next. Only the start is certain, the rest of the game went its own way. */
export const metIn = (m: Met): string => `Dieser Anfang kam in ${m.times === 1 ? (m.last ? 'deiner letzten Partie' : 'einer deiner letzten Partien') : `${m.times} deiner letzten Partien`} vor.`;

/** A step as it stands on the button and in the list. */
export function offer(s: Save, x: Step): { detail: string; minutes: number; start: string } {
  switch (x.do) {
    case 'place': return { detail: '10 Aufgaben', minutes: 5, start: 'Los' };
    case 'resume': return { detail: `Gegen ${foeName(s.live?.foe ?? '')}`, minutes: s.live?.short ? 3 : 10, start: 'Partie fortsetzen' };
    case 'look': return { detail: `Partie gegen ${foeName(s.games.at(-1)?.foe ?? '')}`, minutes: 3, start: 'Rückblick ansehen' };
    case 'round': return { detail: '8 Aufgaben', minutes: 5, start: 'Runde starten' };
    case 'focus': return { detail: x.motifs.map((m) => NAME[m]).join(' und '), minutes: 5, start: 'Schwachstellen üben' };
    case 'game': return { detail: x.kind === 'short' ? `${SHORT} Züge gegen ${foeName(x.foe)}` : `Gegen ${foeName(x.foe)}`, minutes: x.kind === 'short' ? 4 : 15, start: `${GAME[x.kind]} starten` };
    case 'opening': return { detail: openingName(x.id), minutes: 4, start: openingLesson(s, x.id, x.line)?.fresh === 0 ? 'Eröffnung auffrischen' : 'Eröffnung lernen' };
    case 'drill': { const list = runs(s, Date.now(), x.id), n = list.reduce((k, y) => k + y.nodes.length, 0); return { detail: `${list.length === 1 ? 'Ein Weg' : `${list.length} Wege`} aus dem Kopf`, minutes: Math.max(1, Math.ceil((n * 5) / 60)), start: 'Eröffnungen durchspielen' }; }
    case 'ending': return { detail: endingName(x.id), minutes: 4, start: 'Endspiel üben' };
    case 'classic': return { detail: classicName(x.id), minutes: 6, start: 'Meisterpartie spielen' };
  }
}

const COUNT = ['', '', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'];
const many = (n: number, one: string, more: string): string => (n === 1 ? one : `${COUNT[n] ?? n} ${more}`);
/**
 * Why this step is the one to take now, in one sentence. Everything is read from what is stored, `tests/guide.test.ts`
 * looks whether it is true.
 */
export function reason(s: Save, x: Step, now: number): string {
  const g = s.games.at(-1);
  switch (x.do) {
    case 'place': return 'Danach passen Aufgaben und Gegner zu dir.';
    case 'resume': return `Deine Partie gegen ${foeName(s.live?.foe ?? '')} läuft noch.`;
    case 'look': return g?.stops?.some((y) => y.turning) ? 'Hier kippte deine letzte Partie.' : many(g?.stops?.length ?? 1, 'Eine Stelle aus deiner letzten Partie.', 'Stellen aus deiner letzten Partie.');
    case 'round': {
      const back = coming(s, now), own = back.filter((id) => id[0] === 'm').length;
      return own ? many(own, 'Ein Fehler aus deinen Partien kommt wieder.', 'Fehler aus deinen Partien kommen wieder.') : back.length ? many(back.length, 'Eine Aufgabe von früher kommt wieder.', 'Aufgaben von früher kommen wieder.') : 'Neue Stellungen, passend zu deiner Stärke.';
    }
    case 'focus': return `${x.motifs.map((m) => NAME[m]).join(' und ')} ${x.motifs.length === 1 ? 'kostet' : 'kosten'} dich gerade am meisten.`;
    case 'game': {
      if (x.kind === 'rated') return nextStation(s)?.id === x.foe ? `Gewinnst du, gehört dir die Station ${foeName(x.foe)}.` : 'Zeigt, wie stark du gerade bist.';
      if (x.kind === 'short') return g?.score === 0 ? 'Etwas Kurzes nach dieser Partie, mit Hilfe.' : 'Aus der Mitte einer Partie, mit Hilfe.';
      const o = lead(s, sideNext(s), now);
      return o ? `Mit Hilfe und deiner Eröffnung ${o.opening.name}.` : 'Mit Hilfe ausprobieren, was du geübt hast.';
    }
    case 'opening': {
      const l = openingLesson(s, x.id, x.line);
      if (l && g?.book?.missed && l.nodes.some((n) => n.id === g.book!.missed!.id)) return 'In deiner letzten Partie fehlte dir hier ein Zug.';
      return l?.met ? metIn(l.met) : l?.fresh ? many(l.fresh, 'Ein neuer Zug, mit Grund.', 'neue Züge, jeder mit Grund.') : 'Damit sie sitzt, wenn sie vorkommt.';
    }
    case 'drill': return many(runs(s, now, x.id).reduce((n, y) => n + y.due, 0), 'Ein gelernter Zug ist wieder dran.', 'gelernte Züge sind wieder dran.').replace(/^0 .*/, 'Damit sie sitzen, wenn sie vorkommen.');
    case 'ending': return s.endings[x.id] && isDue(s.endings[x.id]!.slip, now) ? 'Dieses Endspiel ist wieder dran.' : g && g.moves.length > 70 ? 'Deine letzte Partie war lang. Da zählt das Endspiel.' : 'Neu, und passend zu deiner Stärke.';
    case 'classic': return 'Du suchst die Züge eines Meisters.';
  }
}
/** The same with the time it takes, where that is not written beside it. */
export const because = (s: Save, x: Step, now: number): string => `${reason(s, x, now)} Etwa ${offer(s, x).minutes}\u00a0Min.`;
