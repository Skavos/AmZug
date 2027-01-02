import type { Color } from '../core/chess.ts';
import { lessonById } from '../core/basics.ts';
import { ENDINGS } from '../core/endings.ts';
import { CLASSICS } from '../core/classics.ts';
import { stationById, STATIONS } from '../core/foes.ts';
import { isDue } from '../core/memory.ts';
import { OPENINGS } from '../core/openings.ts';
import { against, CHOICES, coming, lead, leadOf, nextStation, openingLesson, runs, sideNext, type Met, type Step } from '../core/plan.ts';
import { positions } from '../core/review.ts';
import { kindOf, type Kind, type Save } from '../core/save.ts';
import { SHORT, stands } from '../core/scenes.ts';
import { NAME, type Motif } from '../core/why.ts';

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
export const moves = (n: number): string => (n === 1 ? '1 Zug' : `${n} Züge`);
export const inMoves = (n: number): string => (n === 1 ? 'einem Zug' : `${n} Zügen`);

/** Why this line is next. Only the start is certain, the rest of the game went its own way. */
export const metIn = (m: Met): string => (m.times === 1 ? `So begann ${m.last ? 'deine letzte Partie' : 'eine deiner letzten Partien'}.` : `So begannen ${m.times} deiner letzten Partien.`);

const choices = (motifs: readonly Motif[]): string[] => CHOICES.filter((c) => c.some((m) => motifs.includes(m))).map((c) => NAME[c[0]!]);
/** The chosen motifs in a few words. None chosen means all of them. */
export const chosen = (motifs: readonly Motif[]): string => {
  const l = choices(motifs);
  return !l.length ? 'Alle Motive gemischt' : l.length > 3 ? `${l.length} Motive` : l.join(', ').replace(/, (?=[^,]*$)/, ' und ');
};
/** A step as it stands on the button and in the list. */
export function offer(s: Save, x: Step): { detail: string; minutes: number; start: string } {
  switch (x.do) {
    case 'place': return { detail: '10 Aufgaben', minutes: 5, start: 'Starten' };
    case 'resume': return s.live?.pending ? { detail: 'Partie beendet', minutes: 1, start: 'Zum Ergebnis' } : { detail: `Gegen ${foeName(s.live?.foe ?? '')}`, minutes: s.live?.short ? 3 : 10, start: 'Partie fortsetzen' };
    case 'look': return { detail: `Partie gegen ${foeName(s.games.at(-1)?.foe ?? '')}`, minutes: 3, start: 'Rückblick ansehen' };
    case 'rest': { const r = s.paused, n = r ? r.items.length - r.marks.length : 0; return { detail: `Noch ${n} von ${r?.items.length ?? 0}`, minutes: Math.max(1, Math.ceil(n * 0.6)), start: 'Aufgaben fortsetzen' }; }
    case 'round': return { detail: 'Alle Motive gemischt', minutes: 5, start: '8 Aufgaben lösen' };
    case 'focus': return { detail: chosen(x.motifs), minutes: 5, start: 'Motive üben' };
    case 'game': return { detail: x.kind === 'short' ? `${SHORT} Züge gegen ${foeName(x.foe)}` : `Gegen ${foeName(x.foe)}`, minutes: x.kind === 'short' ? 4 : 15, start: `${GAME[x.kind]} starten` };
    case 'opening': return { detail: openingName(x.id), minutes: 4, start: openingLesson(s, x.id, x.line)?.fresh === 0 ? 'Eröffnung auffrischen' : 'Eröffnung lernen' };
    case 'drill': { const list = runs(s, Date.now(), x.id), n = list.reduce((k, y) => k + y.nodes.length, 0); return { detail: `${list.length === 1 ? 'Eine Linie' : `${list.length} Linien`} aus dem Kopf`, minutes: Math.max(1, Math.ceil((n * 5) / 60)), start: 'Eröffnungen durchspielen' }; }
    case 'basic': return { detail: lessonById(x.id)?.name ?? '', minutes: 4, start: 'Lektion starten' };
    case 'ending': return { detail: endingName(x.id), minutes: 4, start: 'Endspiel üben' };
    case 'classic': return { detail: classicName(x.id), minutes: 6, start: 'Meisterpartie spielen' };
  }
}

/** Who comes after this one. */
const after = (foe: string): string => { const n = STATIONS[STATIONS.findIndex((x) => x.id === foe) + 1]; return n ? `Nach einem Sieg kommt ${n.name}.` : 'Der stärkste Gegner von allen.'; };
const COUNT = ['', '', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'];
const many = (n: number, one: string, more: string): string => (n === 1 ? one : `${COUNT[n] ?? n} ${more}`);
/**
 * Why this step is the one to take now, in one sentence. Everything is read from what is stored, `tests/guide.test.ts`
 * looks whether it is true.
 */
export function reason(s: Save, x: Step, now: number): string {
  const g = s.games.at(-1);
  switch (x.do) {
    case 'place': return 'Danach weiß die App, wie schwer es für dich sein soll.';
    case 'resume': return s.live?.pending ? 'Deine Partie ist beendet.' : `Deine Partie gegen ${foeName(s.live?.foe ?? '')} läuft noch.`;
    case 'look': return g?.stops?.some((y) => y.turning) ? 'Hier kippte deine letzte Partie.' : many(g?.stops?.length ?? 1, 'Eine Stelle aus deiner letzten Partie.', 'Stellen aus deiner letzten Partie.');
    case 'rest': { const r = s.paused, n = r ? r.items.length - r.marks.length : 0; return `${n === 1 ? 'Die letzte' : `Noch ${n}`} von ${r?.items.length ?? 0}${r?.motifs ? `, ${chosen(r.motifs)}` : ''}.`; }
    case 'round': {
      const back = coming(s, now), own = back.filter((id) => id[0] === 'm').length;
      return own ? many(own, 'Ein Fehler aus deinen Partien kommt wieder.', 'Fehler aus deinen Partien kommen wieder.') : back.length ? many(back.length, 'Eine Aufgabe von früher kommt wieder.', 'Aufgaben von früher kommen wieder.') : 'Neue Stellungen, alle Motive gemischt.';
    }
    case 'focus': return `${chosen(x.motifs)} ${choices(x.motifs).length === 1 ? 'kostet' : 'kosten'} dich gerade am meisten.`;
    case 'game': {
      if (x.kind === 'rated') return nextStation(s)?.id === x.foe ? after(x.foe) : 'Zeigt, wie stark du gerade bist.';
      const l = x.kind === 'short' ? leadOf(s, now) : null;
      if (l?.foe === x.foe) return `Aus deiner Partie gegen ${foeName(l.foe)}. Hier standest du ${stands(l.from)}.`;
      if (x.kind === 'short') return g?.score === 0 ? 'Etwas Kurzes nach dieser Partie, mit Hilfe.' : 'Aus der Mitte einer Partie, mit Hilfe.';
      const o = lead(s, sideNext(s), now);
      return o ? `Mit Hilfe und deiner Eröffnung ${o.opening.name}.` : 'Mit Hilfe ausprobieren, was du geübt hast.';
    }
    case 'opening': {
      const l = openingLesson(s, x.id, x.line);
      if (l && g?.book?.missed && l.nodes.some((n) => n.id === g.book!.missed!.id)) return 'In deiner letzten Partie fehlte dir hier ein Zug.';
      return l?.met ? metIn(l.met) : l?.fresh ? many(l.fresh, 'Ein neuer Zug, kurz erklärt.', 'neue Züge, jeder kurz erklärt.') : 'Damit du die Züge nicht vergisst.';
    }
    case 'drill': return many(runs(s, now, x.id).reduce((n, y) => n + y.due, 0), 'Ein gelernter Zug ist wieder dran.', 'gelernte Züge sind wieder dran.').replace(/^0 .*/, 'Damit du die Züge nicht vergisst.');
    case 'basic': {
      const l = lessonById(x.id)?.name ?? '', name = l.endsWith('?') ? l : `${l}.`;
      return s.basics[x.id] ? `Wieder dran: ${name}` : against(s).includes(x.id) ? `${name} Hilft gegen deinen häufigsten Fehler.` : `Neu: ${name}`;
    }
    case 'ending': return s.endings[x.id] && isDue(s.endings[x.id]!.slip, now) ? `Wieder dran: ${endingName(x.id)}.` : g && g.moves.length > 70 ? 'Deine letzte Partie war lang. Da zählt das Endspiel.' : `Neu: ${endingName(x.id)}.`;
    case 'classic': return 'Du suchst die Züge eines Meisters.';
  }
}
/** The same step on the start page: what it is, by the name it has everywhere, which one and why, and the word on its key. */
export function heading(s: Save, x: Step, now: number): { title: string; about: string; key: string } {
  const why = reason(s, x, now), of = (title: string, about = why, key = 'Starten'): { title: string; about: string; key: string } => ({ title, about, key });
  switch (x.do) {
    case 'place': return of('Einstufung');
    case 'resume': {
      const l = s.live!, title = `${GAME[kindOf(l)]} gegen ${foeName(l.foe)}`, pos = positions(l).at(-1)!, first = (l.start.split(' ')[1] === 'w') === (l.side === 'white') ? 0 : 1, n = l.moves.filter((_, i) => i % 2 === first).length;
      return l.pending ? of(title, why, 'Zum Ergebnis') : of(title, `${n ? `${moves(n)} gespielt.` : 'Gerade begonnen.'} ${pos.turn === l.side ? 'Du bist' : `${foeName(l.foe)} ist`} am Zug.`, 'Fortsetzen');
    }
    case 'look': return of('Rückblick', why, 'Ansehen');
    case 'rest': return of(s.paused?.motifs ? 'Motive' : 'Aufgaben', why, 'Fortsetzen');
    case 'round': return of('8 Aufgaben');
    case 'focus': return of('Motive');
    case 'game': return of(GAME[x.kind], why.includes(foeName(x.foe)) ? why : `Gegen ${foeName(x.foe)}. ${why}`);
    case 'opening': return of('Eröffnung', `${openingName(x.id)}. ${why}`);
    case 'drill': return of('Eröffnungen');
    case 'basic': return of('Lektion');
    case 'ending': return of('Endspiel');
    case 'classic': return of('Meisterpartie', `${classicName(x.id)}. ${why}`);
  }
}
/** The same with the time it takes, where that is not written beside it. */
export const because = (s: Save, x: Step, now: number): string => `${reason(s, x, now)} Etwa ${offer(s, x).minutes}\u00a0Min.`;
