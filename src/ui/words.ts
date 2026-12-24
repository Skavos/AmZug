import type { Color } from '../core/chess.ts';
import { ENDINGS } from '../core/endings.ts';
import { CLASSICS } from '../core/classics.ts';
import { stationById } from '../core/foes.ts';
import { OPENINGS } from '../core/openings.ts';
import { openingLesson, runs, type Met, type Step } from '../core/plan.ts';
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
