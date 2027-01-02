import { HABIT, habits } from '../core/aim.ts';
import { CHAPTERS } from '../core/basics.ts';
import { CLASSICS } from '../core/classics.ts';
import { ENDINGS } from '../core/endings.ts';
import { stationById, STATIONS } from '../core/foes.ts';
import { AHEAD, basicFor, CHOICES, classicFor, depthFor, endingFor, endingReach, inGames, known, lineNodes, next, openClassics, openingLesson, partnerFor, reached, repertoire, runs, shortFoe, taste, waiting, weak, type Step } from '../core/plan.ts';
import { OPENINGS } from '../core/openings.ts';
import { shown } from '../core/rating.ts';
import { dayOf } from '../core/memory.ts';
import { kindOf, read, type Ease, type Save } from '../core/save.ts';
import { NAME, type Motif } from '../core/why.ts';
import { course, SHORT } from '../core/scenes.ts';
import type { App } from './app.ts';
import { alt, bar, breaks, face, flaps, go, head, ICON, plain, ring, track } from './bits.ts';
import { motifBars, strength } from './charts.ts';
import { cloudButton, cloudLine } from './cloud.ts';
import { h, svg } from './dom.ts';
import { pieceSvg } from './pieces.ts';
import { nextCard } from './next.ts';
import { MOTIF } from './signs.ts';
import { canBuzz } from './sound.ts';
import { choose, playOpening, watch } from './game.ts';
import { because, chosen, colour, COURSE, foeName, GAME, metIn, moves, offer, openingName, result } from './words.ts';

/** The number is only turned over when it has changed since the last look. */
let last: string | null = null;
/** What changed in the last month, in a few words. */
function change(s: Save): string {
  const r = shown(s.rating), old = s.days.find((d) => d.d >= dayOf(Date.now()) - 30), gain = old && s.days.length > 1 ? Math.round((s.rating.m - old.r) / 10) * 10 : 0;
  return !s.rating.n ? 'Geschätzt nach zehn Aufgaben' : gain ? `${gain > 0 ? '+' : '−'}${Math.abs(gain)} in 30 Tagen` : r.text.startsWith('etwa') ? 'Noch ungefähr' : 'Aus Wertungspartien';
}
const rolled = (s: Save): HTMLElement => { const text = String(shown(s.rating).value), from = last ?? text; last = text; return flaps(text, from); };

/** One thing to do. Everything else is one tap away in the bar below. */
export function home(app: App): HTMLElement {
  const s = app.save, now = Date.now(), step = next(s, now);
  return h('main', { class: 'page root home' },
    head('Heute', cloudButton(() => app.settings()), h('button', { class: 'icon', 'aria-label': 'Einstellungen', onclick: () => app.settings() }, svg(ICON.gear))),
    nextCard(app, step),
    // A whole game takes a while. Whoever has only a few minutes finds a short one right beside it.
    step.do === 'game' && step.kind !== 'short' ? plain('Kurzpartie, 4 Min.', () => app.do({ ...step, foe: shortFoe(s, now), kind: 'short' })) : null,
    h('button', { class: 'card power', onclick: () => app.standing(), 'aria-label': `Spielstärke ${shown(s.rating).text}. Zum Fortschritt` }, h('span', {}, h('b', {}, 'Spielstärke'), h('small', {}, change(s))), rolled(s)));
}

/** Everything there is to practise, always in the same order. */
export function practice(app: App): HTMLElement {
  const s = app.save, now = Date.now(), op = openingLesson(s), en = endingFor(s, now), cl = classicFor(s), soft = weak(s, now), ba = basicFor(s, now);
  const later = Math.min(...[...CHAPTERS.flatMap((c) => c.lessons), ...ENDINGS].map((e) => e.from).filter((x) => x > endingReach(s)));
  // Tasks that were left go on, otherwise there would be two half ones.
  const left = waiting(s, now), tasks: Step = { do: left && !left.motifs ? 'rest' : 'round' };
  const rows: [string, string, string, Step | null, string, () => void][] = [
    ['aufgaben', pieceSvg('knight', true), 'Aufgaben', tasks, '', () => app.do(tasks)],
    ['motive', MOTIF.fork, 'Motive', { do: 'focus', motifs: soft }, soft.length ? '' : 'Selbst auswählen', () => app.motifs()],
    ['eroeffnungen', pieceSvg('pawn', true), 'Eröffnungen', op ? { do: 'opening', id: op.opening, line: op.line } : runs(s, now).length ? { do: 'drill' } : null, '', () => app.openings()],
    ['grundlagen', pieceSvg('rook', true), 'Grundlagen', ba ? { do: 'basic', id: ba } : en ? { do: 'ending', id: en } : null, later < Infinity ? `Weitere ab Spielstärke ${later}` : '', () => app.basics()],
    ['meister', pieceSvg('king', true), 'Meisterpartien', cl ? { do: 'classic', id: cl } : null, openClassics(s) < CLASSICS.length ? 'Der nächste Gegner öffnet eine weitere' : '', () => app.classics()],
  ];
  return h('main', { class: 'page root' }, head('Üben'), h('div', { class: 'list big' }, rows.map(([id, pic, name, x, other, to]) => {
    const f = x && offer(s, x);
    return h('button', { class: 'row to', onclick: to }, svg(pic, `tile-icon ${id}`), h('b', {}, name), h('span', {}, x?.do === 'focus' && other ? other : f ? f.detail : other || 'Alles gelernt'), f ? h('em', {}, `${f.minutes} Min.`) : null);
  })));
}

export function line(app: App): HTMLElement {
  const s = app.save, n = reached(s), me = s.rating.m;
  return h('main', { class: 'page' }, bar('Gegner', () => app.games()),
    h('p', { class: 'lead' }, 'Nach einem Sieg in einer Wertungspartie kommt der nächste. Wie stark sie spielen, ändert sich nie.'),
    h('ol', { class: 'list foes' }, STATIONS.map((x, i) => {
      const t = s.stations[x.id], p = i < n ? 'hinter' : i === n ? 'naechste' : 'vor';
      const state = t?.won != null ? 'Geschlagen' : i < n ? 'Übersprungen' : t ? `${t.tries === 1 ? 'Ein Versuch' : `${t.tries} Versuche`}` : '';
      return h('li', { class: p }, h('button', { class: 'row to', onclick: () => choose(app, x.id, p === 'naechste' ? 'rated' : undefined) }, face(x.id), h('b', {}, x.name), h('span', {}, [state, x.note].filter(Boolean).join('. ').replace('..', '.')), h('em', {}, t?.won != null ? svg(ICON.check, 'tick') : null, String(x.strength)), p === 'naechste' ? h('small', { class: 'tag' }, 'Als Nächstes') : Math.abs(x.strength - me) < 75 ? h('small', { class: 'tag' }, 'Deine Stärke') : null));
    })));
}

/** One of two, side by side. */
const either = (label: string, now: string, list: [string, string][], set: (x: string) => void): HTMLElement => h('div', { class: 'three duo', role: 'radiogroup', 'aria-label': label, style: `--at:${list.findIndex(([id]) => id === now)}` }, list.map(([id, name]) => h('button', { role: 'radio', 'aria-checked': String(id === now), onclick: () => { if (id !== now) set(id); } }, name)));
export function openings(app: App): HTMLElement {
  const s = app.save, lesson = openingLesson(s), g = inGames(s), pick = (p: Partial<Save['play']>): void => { app.store({ ...app.save, play: { ...app.save.play, ...p } }); app.openings(); };
  const own = (side: 'white' | 'black'): HTMLElement | null => { const x = taste(s, side); return x && h('p', { class: 'foot' }, side === 'white' ? `Zuletzt hast du meist mit ${x} begonnen.` : `Zuletzt hast du auf e4 meist mit ${x} geantwortet.`); };
  const group = (side: 'white' | 'black', choice: HTMLElement): HTMLElement => h('section', {}, h('h2', {}, `Mit ${colour(side)}`), choice, own(side), h('div', { class: 'list' }, repertoire(s.play).filter((o) => o.side === side).map((o) => {
    const k = known(s, o.id);
    return h('button', { class: `row to ${lesson?.opening === o.id ? 'lit' : ''}`, onclick: () => app.opening(o.id) }, h('b', {}, o.name), h('span', {}, `${k.have} von ${k.of} Zügen`), k.have === k.of ? svg(ICON.check, 'tick') : ring(k.have, k.of));
  })));
  return h('main', { class: 'page' }, bar('Eröffnungen', () => app.practice()),
    h('p', { class: 'lead' }, lesson?.met ? `Als Nächstes: ${openingName(lesson.opening)}. ${metIn(lesson.met)}` : g ? `In den letzten ${g.games} Partien hast du ${g.right} von ${g.of} gelernten Zügen gewusst.` : 'Eine Eröffnung mit Weiß, eine Antwort auf jeden ersten Zug mit Schwarz. Mehr brauchst du am Anfang nicht.'),
    group('white', either('Dein erster Zug', s.play.white, [['e4', 'Zuerst e4'], ['d4', 'Zuerst d4']], (x) => pick({ white: x as 'e4' }))),
    group('black', either('Deine Antwort auf e4', s.play.black, [['e5', 'e5 gegen e4'], ['c6', 'c6 gegen e4']], (x) => pick({ black: x as 'e5' }))),
    h('div', { class: 'keys' }, lesson && (lesson.met || !runs(s, Date.now()).length) ? go('Lernen', () => app.do({ do: 'opening', id: lesson.opening, line: lesson.line }), `${openingName(lesson.opening)}, ${lesson.name}`) : playThrough(app), lesson?.met && runs(s, Date.now()).length ? playThrough(app, undefined, alt) : null));
}
/** All learned lines from memory, over and over. */
const playThrough = (app: App, id?: string, make = go): HTMLElement => { const x: Step = { do: 'drill', ...(id ? { id } : {}) }, f = offer(app.save, x); return make('Durchspielen', () => app.do(x), `${f.detail}, etwa ${f.minutes} Min.`); };

/** An opening: what it is about, and every line with its stops. A tap practises that line. */
export function opening(app: App, id: string): HTMLElement {
  const s = app.save, o = OPENINGS.find((x) => x.id === id)!, deep = depthFor(s.rating.m), l = openingLesson(s, id);
  return h('main', { class: 'page' }, bar(o.name, () => app.openings()),
    h('ul', { class: 'lead' }, o.plan.map((x) => h('li', {}, x))),
    h('section', {}, h('h2', {}, 'Was der Gegner spielt'), h('div', { class: 'list' }, o.lines.map((x, i) => {
      const n = lineNodes(s, o, i), have = n.filter((y) => s.cards[`o:${y.id}`]).length;
      return h('button', { class: `row to via ${l?.line === i ? 'lit' : ''}`, 'aria-label': `${x.name}, ${have} von ${n.length} Zügen`, onclick: () => app.do({ do: 'opening', id, line: i }) }, h('b', {}, x.name), h('em', {}, `${have} von ${n.length}`), track(n.map((y) => (s.cards[`o:${y.id}`] ? 'da' : 'offen'))));
    })), deep < 90 ? h('p', { class: 'foot' }, `Bis zum ${deep}. Zug. Mit mehr Spielstärke geht es tiefer.`) : null),
    h('div', { class: 'keys' }, l ? go('Lernen', () => app.do({ do: 'opening', id, line: l.line }), `${l.name}: ${l.fresh === 1 ? 'ein neuer Zug' : `${l.fresh} neue Züge`}`) : s.live ? go('Partie fortsetzen', () => app.do({ do: 'resume' }), `Gegen ${foeName(s.live.foe)}`) : go('Damit spielen', () => playOpening(app, id, Math.floor(app.rng() * o.lines.length)), `${SHORT} Züge gegen ${partnerFor(s).name}, etwa 4 Min.`), runs(s, Date.now(), id).length ? playThrough(app, id, alt) : null));
}

/** The chapters of the basics. The endgames are one of them, played out against the engine. */
export function basics(app: App): HTMLElement {
  const s = app.save, now = Date.now(), pick = basicFor(s, now), en = endingFor(s, now), step: Step | null = pick ? { do: 'basic', id: pick } : en ? { do: 'ending', id: en } : null;
  const row = (name: string, have: number, of: number, what: string, lit: boolean, to: () => void): HTMLElement => h('button', { class: `row to ${lit ? 'lit' : ''}`, onclick: to }, h('b', {}, name), h('span', {}, `${have} von ${of} ${what}`), have === of ? svg(ICON.check, 'tick') : ring(have, of));
  return h('main', { class: 'page' }, bar('Grundlagen', () => app.practice()), h('p', { class: 'lead' }, 'Jede Lektion erklärt eine Idee. Danach suchst du sie selbst, in Stellungen aus echten Partien.'),
    h('div', { class: 'list' }, CHAPTERS.map((c) => row(c.name, c.lessons.filter((l) => s.basics[l.id]?.done).length, c.lessons.length, 'Lektionen', c.lessons.some((l) => l.id === pick), () => app.chapter(c.id))),
      row('Endspiele', ENDINGS.filter((e) => s.endings[e.id]?.done).length, ENDINGS.length, 'Endspielen', !pick && en !== null, () => app.endings())),
    step ? h('div', { class: 'keys' }, go(offer(s, step).start, () => app.do(step), because(s, step, now))) : null);
}
/** How it stands with a lesson or an endgame, in a few words. */
const state = (s: Save, x: { done: number } | undefined, from: number): string => (x ? (x.done ? `${x.done === 1 ? 'einmal' : `${x.done} mal`} geschafft` : 'noch einmal') : from > endingReach(s) ? `ab Spielstärke ${from}` : '');
export function chapter(app: App, id: string): HTMLElement {
  const s = app.save, c = CHAPTERS.find((x) => x.id === id)!, now = basicFor(s, Date.now()), step = c.lessons.find((l) => l.id === now) ?? c.lessons.find((l) => !s.basics[l.id]), pick = step?.id;
  return h('main', { class: 'page' }, bar(c.name, () => app.basics()), h('p', { class: 'lead' }, c.about),
    h('div', { class: 'list' }, c.lessons.map((l) => { const x = s.basics[l.id], t = state(s, x, l.from); return h('button', { class: `row to ${l.id === pick ? 'lit' : ''}`, onclick: () => app.do({ do: 'basic', id: l.id }) }, h('b', {}, l.name), t ? h('span', {}, `${t[0]!.toUpperCase()}${t.slice(1)}`) : null, x?.done ? svg(ICON.check, 'tick') : null); })),
    h('div', { class: 'keys' }, step ? go('Lektion starten', () => app.do({ do: 'basic', id: step.id }), step.name) : null, step ? alt('8 gemischte Aufgaben', () => app.mixed(id)) : go('8 gemischte Aufgaben', () => app.mixed(id), 'Aus allen Lektionen dieses Kapitels')));
}
export function endings(app: App): HTMLElement {
  const s = app.save, pick = endingFor(s, Date.now());
  return h('main', { class: 'page' }, bar('Endspiele', () => app.basics()), h('p', { class: 'lead' }, 'Diese Stellungen kommen in echten Partien vor. Der Gegner verteidigt sich fehlerlos.'),
    h('div', { class: 'list' }, ENDINGS.map((e) => { const x = s.endings[e.id]; return h('button', { class: `row to ${e.id === pick ? 'lit' : ''}`, onclick: () => app.do({ do: 'ending', id: e.id }) }, h('b', {}, e.name), h('span', {}, [e.goal === 'win' ? 'Gewinnen' : 'Remis halten', state(s, x, e.from)].filter(Boolean).join(', ')), x?.done ? svg(ICON.check, 'tick') : null); })));
}
export function classics(app: App): HTMLElement {
  const s = app.save, n = openClassics(s), pick = classicFor(s);
  return h('main', { class: 'page' }, bar('Meisterpartien', () => app.practice()), h('p', { class: 'lead' }, 'Finde die Züge berühmter Partien. Jeder geschlagene Gegner öffnet eine weitere.'),
    h('div', { class: 'list' }, CLASSICS.map((c, i) => { const x = s.classics[c.id]; return h('button', { class: `row to ${c.id === pick ? 'lit' : ''}`, disabled: i >= n, onclick: () => app.do({ do: 'classic', id: c.id }) }, h('b', {}, c.name), h('span', {}, i < n ? `${c.players[0]} gegen ${c.players[1]}, ${c.where}` : `Öffnet sich nach ${STATIONS[i - 1]?.name ?? ''}`), x ? h('em', {}, `${x.found} von ${x.of}`) : null); })));
}

/** Kinds of mistakes in games, and which plans have worked. */
function slips(s: Save): HTMLElement | null {
  const list = habits(s.games).filter((x) => x.now >= 0.1 || (x.was ?? 0) >= 0.1), per = (x: number): string => x.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  if (!list.length && !s.reached.length) return null;
  return h('section', {}, h('h2', {}, 'Deine Fehler'), 
    list.length ? h('ul', { class: 'sums' }, list.map((x) => h('li', {}, h('b', {}, HABIT[x.cause].name), x.was === null ? null : h('small', {}, `Früher ${per(x.was)}`), h('em', {}, x.was !== null && x.now < x.was * 0.7 ? svg(ICON.check, 'tick') : null, per(x.now))))) : null,
    h('p', { class: 'foot' }, `So oft kommen sie in 40 Zügen vor.${s.aim ? ` Dein Vorsatz: ${HABIT[s.aim.cause].plan}` : ''}`),
    s.reached.length ? h('p', { class: 'foot' }, `Geschafft: ${s.reached.slice(-3).map((x) => `${HABIT[x.cause].name}, von ${per(x.before * 40)} auf ${per(x.after * 40)}`).join('. ')}.`) : null);
}
/** How many of a hundred tasks should succeed. Opponents follow the setting as well, a choice for eight tasks does not touch it. */
const EASE: [Ease, string, string][] = [['locker', 'Locker', 'Etwa 85 von 100 Aufgaben gelingen'], ['normal', 'Normal', 'Etwa 75 von 100 Aufgaben gelingen'], ['fordernd', 'Fordernd', 'Etwa 65 von 100 Aufgaben gelingen']];
const easeKeys = (now: Ease, set: (e: Ease) => void): HTMLElement => h('div', { class: 'three', role: 'radiogroup', 'aria-label': 'Wie schwer', style: `--at:${EASE.findIndex(([id]) => id === now)}` }, EASE.map(([id, name]) => h('button', { role: 'radio', 'aria-checked': String(now === id), onclick: () => set(id) }, name)));
/** What to practise and how hard. The weak points are chosen already, so one tap is enough. */
export function motifs(app: App): HTMLElement {
  const s = app.save, soft = weak(s, Date.now()), on = new Set<number>(CHOICES.flatMap((c, i) => (c.some((m) => soft.includes(m)) ? [i] : []))), hard = h('div', {}), keys = h('div', { class: 'keys' });
  let ease = s.ease;
  const tiles = CHOICES.map(([m], i) => h('button', { 'aria-pressed': String(on.has(i)), onclick: () => { if (!on.delete(i)) on.add(i); tiles[i]!.setAttribute('aria-pressed', String(on.has(i))); paint(); } }, svg(MOTIF[m!], 'motif'), h('span', {}, breaks(NAME[m!]))));
  const paint = (): void => {
    const list = CHOICES.flatMap((c, i): Motif[] => (on.has(i) ? [...c] : []));
    hard.replaceChildren(easeKeys(ease, (e) => { ease = e; paint(); }), h('p', { class: 'foot' }, `${EASE.find(([e]) => e === ease)![2]}. Gilt nur für diese acht.`));
    keys.replaceChildren(go('8 Aufgaben lösen', () => app.do(list.length ? { do: 'focus', motifs: list, ease } : { do: 'round', ease }), `${chosen(list)}, etwa 5 Min.`));
  };
  paint();
  return h('main', { class: 'page' }, bar('Motive', () => app.practice()),
    h('p', { class: 'lead' }, soft.length ? 'Ausgewählt sind deine Schwachstellen. Jede vierte Aufgabe ist etwas anderes.' : 'Nach mehr Aufgaben sind hier deine Schwachstellen ausgewählt. Jede vierte Aufgabe ist etwas anderes.'),
    h('div', { class: 'choices', role: 'group', 'aria-label': 'Motive' }, tiles),
    h('section', {}, h('h2', {}, 'Wie schwer'), hard), keys);
}

export function standing(app: App): HTMLElement {
  const s = app.save, r = shown(s.rating), soft = weak(s, Date.now()), led = s.games.slice(-40).filter((g) => !g.short && (g.high ?? 0) >= AHEAD), games = [...s.games].reverse().slice(0, 12), rated = s.games.filter((g) => g.rated);
  return h('main', { class: 'page root' }, head('Fortschritt'),
    h('section', {}, h('div', { class: 'card trend' }, h('b', {}, 'Spielstärke'), h('div', {}, rolled(s), h('span', {}, change(s))), s.days.length > 1 ? strength(s) : null), h('p', { class: 'foot' }, `${r.text.startsWith('etwa') ? 'Noch ungefähr. Mit jeder Wertungspartie wird die Zahl genauer.' : 'Aus deinen Wertungspartien.'} Es zählt das Ergebnis und wie gut deine Züge waren. Die Zahl passt grob zu Lichess, bei Chess.com ist sie meist niedriger.`)),
    h('section', {}, h('h2', {}, 'Motive'), soft.length ? motifBars(s, (x) => app.do({ do: 'focus', motifs: [x] })) : null, h('p', { class: 'foot' }, soft.length ? `Am meisten bringt dir gerade: ${soft.map((x) => NAME[x]).join(' und ')}.` : 'Nach mehr Aufgaben steht hier, was sitzt und was fehlt.')),
    slips(s),
    h('section', {}, h('h2', {}, 'Partien'), games.length ? h('ul', { class: 'games' }, games.map((g) => h('li', {}, h('button', { class: 'to', onclick: () => watch(app, g, () => app.standing()) }, face(g.foe), h('b', {}, `${g.end === 'short' ? (g.short?.to === undefined ? 'Gespielt' : COURSE[course(g.short.from, g.short.to)]) : result(g.score)} gegen ${foeName(g.foe)}`), h('small', {}, `${GAME[kindOf(g)]}, ${colour(g.side)}, ${moves(Math.ceil(g.moves.length / 2))}`))))) : null,
      h('p', { class: 'foot' }, games.length ? `${s.games.length} gespielt, davon ${rated.length} gewertet: ${rated.filter((g) => g.score === 1).length} gewonnen, ${rated.filter((g) => g.score === 0.5).length} remis, ${rated.filter((g) => g.score === 0).length} verloren.${led.length >= 3 ? ` Von ${led.length} Partien, in denen du klar besser standest, hast du ${led.filter((g) => g.score === 1).length} gewonnen.` : ''}` : 'Noch keine.')));
}

export function settings(app: App): HTMLElement {
  const s = (): Save => app.save, again = (): void => app.settings();
  const pick = (label: string, value: boolean, set: (v: boolean) => void): HTMLElement => { const el: HTMLElement = h('button', { class: 'row switch', role: 'switch', 'aria-checked': String(value), onclick: () => { value = !value; set(value); el.setAttribute('aria-checked', String(value)); } }, h('b', {}, label), h('i', {})); return el; };
  const field = h('textarea', { 'aria-label': 'Sicherung', spellcheck: 'false', autocapitalize: 'off' }), note = h('p', { role: 'status' });
  const load = (text: string): void => {
    if (!note.isConnected) return;
    const x = read(text);
    if (!x) { note.textContent = 'Das ist keine Sicherung von Am Zug.'; return; }
    // Local recovery can salvage fragments. Import must never replace a good save with an empty shell.
    const raw = JSON.parse(text);
    if (!('placed' in raw) || !raw.skill || !raw.rating || !raw.cards || (raw.live && !x.live)) {
      note.textContent = 'Die Sicherung ist unvollständig. Deine Daten bleiben erhalten.';
      return;
    }
    const old = app.save;
    app.store(x);
    note.replaceChildren('Geladen. ', plain('Rückgängig', () => { app.store(old); again(); }));
  };
  // The way back from Nextcloud: fetch the file there, choose it here.
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Datei mit der Sicherung', onchange: () => { void file.files?.[0]?.text().then(load, () => { note.textContent = 'Die Datei lässt sich nicht lesen.'; }); file.value = ''; } });
  const paste = h('div', { hidden: true }, field, h('div', { class: 'two' }, alt('Datei wählen', () => file.click()), alt('Laden', () => load(field.value))), file);
  return h('main', { class: 'page' }, bar('Einstellungen', () => app.home()),
    h('section', {}, h('h2', {}, 'Wie schwer'), easeKeys(s().ease, (id) => { app.store({ ...s(), ease: id }); again(); }), h('p', { class: 'foot' }, `${EASE.find((e) => e[0] === s().ease)![2]}. Auch deine Gegner richten sich danach.`)),
    h('section', {}, h('h2', {}, 'Ton'), h('div', { class: 'list' }, pick('Geräusche', s().sound, (v) => app.store({ ...s(), sound: v })), canBuzz ? pick('Vibrieren', s().buzz, (v) => app.store({ ...s(), buzz: v })) : null)),
    h('section', {}, h('h2', {}, 'Sicherung'), app.full ? h('p', {}, 'Der Speicher ist voll. Der Stand wird gerade nicht gespeichert.') : null, cloudLine(), h('div', { class: 'two' },
      alt('Kopieren', () => { void navigator.clipboard.writeText(JSON.stringify(s())).then(() => { note.textContent = 'Kopiert.'; }, () => { paste.hidden = false; field.value = JSON.stringify(s()); field.select(); note.textContent = 'Bitte von Hand kopieren.'; }); }),
      alt('Einfügen', () => { paste.hidden = false; field.focus(); })), paste, note),
    h('section', {}, h('div', { class: 'list' }, h('button', { class: 'row to', onclick: () => app.studies() }, h('b', {}, 'Studien'), h('span', {}, 'Warum die App so ist und wie sicher sie ist')), h('button', { class: 'row to', onclick: () => app.sources() }, h('b', {}, 'Quellen und Lizenzen'), h('span', {}, 'Von wem Teile dieser App sind')))),
    h('p', { class: 'foot' }, `Version ${__APP_VERSION__}`));
}
export function trouble(app: App): HTMLElement {
  return h('main', { class: 'end' }, h('section', { class: 'result' }, h('h2', {}, 'Da fehlt etwas'), h('p', {}, 'Ein Teil der App konnte nicht geladen werden. Beim ersten Mal braucht sie einmal Netz.')), h('div', { class: 'keys' }, go('Noch einmal', () => location.reload()), plain('Zurück', () => app.home())));
}
export { stationById };
