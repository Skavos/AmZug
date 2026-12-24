import type { Color } from '../core/chess.ts';
import { ENDINGS } from '../core/endings.ts';
import { CLASSICS } from '../core/classics.ts';
import { stationById } from '../core/foes.ts';
import { OPENINGS } from '../core/openings.ts';
import type { Step } from '../core/plan.ts';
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

/** A step as it stands on the button and in the list. */
export function offer(s: Save, x: Step): { what: string; detail: string; minutes: number; start: string } {
  switch (x.do) {
    case 'place': return { what: 'Einstufung', detail: '10 Aufgaben', minutes: 5, start: 'Los' };
    case 'resume': return { what: 'Partie', detail: `Gegen ${foeName(s.live?.foe ?? '')}`, minutes: s.live?.short ? 3 : 10, start: 'Partie fortsetzen' };
    case 'look': return { what: 'Rückblick', detail: `Partie gegen ${foeName(s.games.at(-1)?.foe ?? '')}`, minutes: 3, start: 'Rückblick ansehen' };
    case 'round': return { what: 'Runde', detail: '8 Aufgaben', minutes: 5, start: 'Runde starten' };
    case 'focus': return { what: 'Schwachstellen', detail: x.motifs.map((m) => NAME[m]).join(' und '), minutes: 5, start: 'Schwachstellen üben' };
    case 'game': return { what: GAME[x.kind], detail: x.kind === 'short' ? `${SHORT} Züge gegen ${foeName(x.foe)}` : `Gegen ${foeName(x.foe)}`, minutes: x.kind === 'short' ? 4 : 15, start: `${GAME[x.kind]} starten` };
    case 'opening': return { what: 'Eröffnung', detail: openingName(x.id), minutes: 4, start: 'Eröffnung lernen' };
    case 'ending': return { what: 'Endspiel', detail: endingName(x.id), minutes: 4, start: 'Endspiel üben' };
    case 'classic': return { what: 'Meisterpartie', detail: classicName(x.id), minutes: 6, start: 'Meisterpartie spielen' };
  }
}
