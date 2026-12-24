import { HABIT, habits } from '../core/aim.ts';
import { CLASSICS } from '../core/classics.ts';
import { after, keyOf, parseSan, read as readFen, say, START, uciOf, type NormalMove } from '../core/chess.ts';
import { ENDINGS } from '../core/endings.ts';
import { stationById, STATIONS } from '../core/foes.ts';
import { classicFor, depthFor, endingFor, gameNext, known, next, openClassics, openingLesson, ORDER, reached, weak, type Step } from '../core/plan.ts';
import { OPENINGS } from '../core/openings.ts';
import { shown } from '../core/rating.ts';
import { readLine } from '../core/repertoire.ts';
import { dayOf } from '../core/memory.ts';
import { kindOf, read, type Ease, type Save } from '../core/save.ts';
import { NAME } from '../core/why.ts';
import { course } from '../core/scenes.ts';
import type { App } from './app.ts';
import { alt, bar, face, flaps, go, ICON, lineStrip, plain } from './bits.ts';
import { motifBars, strength } from './charts.ts';
import { cloudButton, cloudLine } from './cloud.ts';
import { h, svg } from './dom.ts';
import { choose } from './game.ts';
import { CREDITS, STUDIES } from './studies.ts';
import { colour, COURSE, foeName, GAME, offer, result } from './words.ts';

/** The number is only turned over when it has changed since the last look. */
let last: string | null = null;

export function home(app: App): HTMLElement {
  const s = app.save, now = Date.now(), step = next(s, now), o = offer(s, step), r = shown(s.rating), text = r ? String(r.value) : '----', from = last ?? text;
  last = text;
  const old = s.days.find((d) => d.d >= dayOf(now) - 30), gain = r && old && s.days.length > 1 ? r.value - Math.round(old.r / 10) * 10 : 0;
  const op = openingLesson(s), en = endingFor(s, now), cl = classicFor(s), soft = weak(s, now);
  /** Always the same places, whatever is recommended. */
  const rows: [Step['do'], Step | null, () => void][] = [
    ['round', { do: 'round' }, () => app.do({ do: 'round' })],
    ['focus', soft.length ? { do: 'focus', motifs: soft } : null, () => { if (soft.length) app.do({ do: 'focus', motifs: soft }); }],
    ['game', s.live ? { do: 'resume' } : gameNext(s), () => app.do(s.live ? { do: 'resume' } : gameNext(s))],
    ['opening', op && { do: 'opening', id: op.opening }, () => app.openings()],
    ['ending', en ? { do: 'ending', id: en } : null, () => app.endings()],
    ['classic', cl ? { do: 'classic', id: cl } : null, () => app.classics()],
  ];
  const names = { round: 'Runde', focus: 'Schwachstellen', game: 'Partie', opening: 'Eröffnungen', ending: 'Endspiele', classic: 'Meisterpartien' } as Record<string, string>;
  const lit = step.do === 'resume' || step.do === 'look' ? 'game' : step.do;
  return h('main', { class: 'home' },
    h('header', {}, h('h1', {}, 'Am Zug'), cloudButton(() => app.settings()), h('button', { class: 'icon', 'aria-label': 'Einstellungen', onclick: () => app.settings() }, svg(ICON.gear))),
    h('button', { class: 'power', onclick: () => app.standing(), 'aria-label': r ? `Spielstärke ${r.text}. Zum Stand` : 'Spielstärke noch unbekannt. Zum Stand' }, flaps(text, from), h('span', {}, h('b', {}, 'Spielstärke'), h('small', {}, r ? (gain ? `${gain > 0 ? '+' : '−'}${Math.abs(gain)} in 30 Tagen` : r.text.startsWith('etwa') ? 'noch ungefähr' : 'aus Wertungspartien') : 'nach der ersten Wertungspartie'))),
    lineStrip(s, () => app.line()),
    h('nav', { class: 'departures', 'aria-label': 'Üben' }, rows.map(([k, x, to]) => {
      const f = x && offer(s, x);
      return h('button', { class: k === lit ? 'lit' : '', disabled: k === 'focus' && !x, onclick: to }, h('i', {}), h('b', {}, names[k]!), h('span', {}, f ? f.detail : k === 'focus' ? 'Zeigen sich nach ein paar Runden' : 'Alles gelernt'), h('small', {}, f ? `${f.minutes} Min.` : ''));
    })),
    h('div', { class: 'keys' }, go(o.start, () => app.do(step), `${o.what}: ${o.detail}, etwa ${o.minutes} Min.`)));
}

export function line(app: App): HTMLElement {
  const s = app.save, n = reached(s), me = s.rating.m;
  return h('main', { class: 'page' }, bar('Strecke', () => app.home()),
    h('p', { class: 'lead' }, 'Schlag jemanden in einer Wertungspartie, dann gehört dir die Station. Die Spielstärken hier ändern sich nie.'),
    h('ol', { class: 'line' }, [...STATIONS].reverse().map((x) => {
      const i = STATIONS.indexOf(x), p = i < n ? 'hinter' : i === n ? 'naechste' : 'vor', t = s.stations[x.id], entry = STATIONS.findIndex((y) => y.id === s.entry);
      const state = t?.won != null ? 'Geschlagen' : i < entry ? 'Übersprungen' : i < n ? 'Vorbei' : t ? `${t.tries === 1 ? 'Ein Versuch' : `${t.tries} Versuche`}` : '';
      return h('li', { class: p }, h('button', { onclick: () => choose(app, x.id, p === 'naechste' ? 'rated' : undefined) }, h('i', {}), face(x.id), h('span', {}, h('b', {}, `${x.name}, ${x.strength}`), h('small', {}, [state, x.note].filter(Boolean).join('. ').replace('..', '.'))), Math.abs(x.strength - me) < 75 ? h('em', {}, 'Deine Stärke') : null));
    })));
}

export function openings(app: App): HTMLElement {
  const s = app.save, lesson = openingLesson(s);
  const group = (side: 'white' | 'black'): HTMLElement => h('section', {}, h('h2', {}, `Mit ${colour(side)}`), h('div', { class: 'list' }, ORDER.map((id) => OPENINGS.find((o) => o.id === id)!).filter((o) => o.side === side).map((o) => {
    const k = known(s, o.id);
    return h('button', { class: `row ${lesson?.opening === o.id ? 'lit' : ''}`, onclick: () => app.show('eroeffnungen', oneOpening(app, o.id), () => app.openings()) }, h('b', {}, o.name), h('span', {}, `${k.have} von ${k.of} Zügen`), meter(k.have, k.of));
  })));
  return h('main', { class: 'page' }, bar('Eröffnungen', () => app.home()), h('p', { class: 'lead' }, 'Eine Eröffnung mit Weiß, eine Antwort auf jeden ersten Zug mit Schwarz. Das reicht lange.'), group('white'), group('black'));
}
const meter = (a: number, b: number): HTMLElement => h('i', { class: 'meter', style: `--w:${b ? Math.round((a / b) * 100) : 0}%` });

/** The lines of an opening as a small railway map: what they share runs together, then they part. */
function oneOpening(app: App, id: string): HTMLElement {
  const s = app.save, o = OPENINGS.find((x) => x.id === id)!, deep = depthFor(s.rating.m), l = openingLesson(s, id), X = 46, Y = 58;
  const rows = o.lines.map((x) => {
    let pos = readFen(START); const out: { own: boolean; uci: string; text: string; key: string }[] = [];
    for (const t of readLine(x.moves)) { const m = uciOf(pos, parseSan(pos, t.san) as NormalMove); out.push({ own: Boolean(t.why), uci: m, text: say(pos, m), key: `o:${o.side[0]}:${keyOf(pos)}` }); pos = after(pos, m); }
    return out.slice(0, deep * 2 + (o.side === 'black' ? 1 : 0));
  });
  let svgText = '', marks = '', width = 0;
  rows.forEach((r, i) => {
    const same = i ? Math.max(...rows.slice(0, i).map((q) => { let n = 0; while (n < r.length && q[n]?.uci === r[n]!.uci) n++; return n; })) : 0;
    const from = rows.slice(0, i).findIndex((q) => r.slice(0, same).every((m, n) => q[n]?.uci === m.uci)), y = 26 + i * Y, y0 = 26 + Math.max(0, from) * Y, x = (n: number): number => 20 + n * X;
    width = Math.max(width, x(r.length) + 12);
    if (i && same) svgText += `<path class="rail" d="M${x(same - 1)} ${y0}C${x(same - 1) + 22} ${y0} ${x(same - 1) + 6} ${y} ${x(same)} ${y}H${x(r.length - 1)}"/>`;
    else svgText += `<path class="rail" d="M${x(0)} ${y}H${x(r.length - 1)}"/>`;
    r.forEach((m, n) => { if (n < same) return; marks += `<circle class="${m.own ? (s.cards[m.key] ? 'have' : 'open') : 'foe'}" cx="${x(n)}" cy="${y}" r="${m.own ? 9 : 5}"/><text x="${x(n)}" y="${y + 27}">${m.text}</text>`; });
  });
  const height = rows.length * Y + 12, k = known(s, id);
  return h('main', { class: 'page' }, bar(o.name, () => app.openings()),
    h('ul', { class: 'lead' }, o.plan.map((x) => h('li', {}, x))),
    h('section', {}, h('h2', {}, `${k.have} von ${k.of} Zügen gelernt`), h('div', { class: 'map', tabindex: '0', role: 'img', 'aria-label': `Zugfolgen: ${o.lines.map((x) => x.name).join(', ')}` }, svg(`<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${svgText}${marks}</svg>`)),
      deep < 90 ? h('p', { class: 'soft' }, `Bis Zug ${deep}. Mit mehr Spielstärke geht es tiefer.`) : null),
    h('div', { class: 'keys' }, l ? go(l.name, () => app.do({ do: 'opening', id }), `${l.fresh === 1 ? 'Ein neuer Zug' : `${l.fresh} neue Züge`}`) : h('p', {}, 'Alles gelernt. Die Züge kommen in deinen Runden wieder.')));
}

export function endings(app: App): HTMLElement {
  const s = app.save, pick = endingFor(s, Date.now());
  return h('main', { class: 'page' }, bar('Endspiele', () => app.home()), h('p', { class: 'lead' }, 'Diese Stellungen kommen in echten Partien vor. Der Gegner verteidigt sich fehlerlos.'),
    h('div', { class: 'list' }, ENDINGS.map((e) => { const x = s.endings[e.id]; return h('button', { class: `row ${e.id === pick ? 'lit' : ''}`, onclick: () => app.do({ do: 'ending', id: e.id }) }, h('b', {}, e.name), h('span', {}, `${e.goal === 'win' ? 'Gewinnen' : 'Remis halten'}${x ? (x.done ? `, ${x.done} mal geschafft` : ', noch einmal') : e.from > s.rating.m + 150 ? `, ab etwa ${e.from}` : ''}`), x?.done ? svg(ICON.check, 'tick') : null); })));
}
export function classics(app: App): HTMLElement {
  const s = app.save, n = openClassics(s), pick = classicFor(s);
  return h('main', { class: 'page' }, bar('Meisterpartien', () => app.home()), h('p', { class: 'lead' }, 'Finde die Züge berühmter Partien. Jede Station öffnet eine weitere.'),
    h('div', { class: 'list' }, CLASSICS.map((c, i) => { const x = s.classics[c.id]; return h('button', { class: `row ${c.id === pick ? 'lit' : ''}`, disabled: i >= n, onclick: () => app.do({ do: 'classic', id: c.id }) }, h('b', {}, c.name), h('span', {}, i < n ? `${c.players[0]} gegen ${c.players[1]}, ${c.where}` : `Öffnet sich bei ${STATIONS[i - 1]?.name ?? ''}`), x ? h('em', {}, `${x.found} von ${x.of}`) : null); })));
}

/** Kinds of mistakes in games, and which plans have worked. */
function slips(s: Save): HTMLElement | null {
  const list = habits(s.games).filter((x) => x.now >= 0.1 || (x.was ?? 0) >= 0.1), per = (x: number): string => x.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  if (!list.length && !s.reached.length) return null;
  return h('section', {}, h('h2', {}, 'Fehler in 40 Zügen'), s.aim ? h('p', {}, `Dein Vorsatz: ${HABIT[s.aim.cause].plan}`) : null,
    list.length ? h('ul', { class: 'sums' }, list.map((x) => h('li', {}, h('b', {}, HABIT[x.cause].name), x.was === null ? null : h('small', {}, `Früher ${per(x.was)}`), h('em', {}, x.was !== null && x.now < x.was * 0.7 ? svg(ICON.check, 'tick') : null, per(x.now))))) : null,
    s.reached.length ? h('p', {}, `Geschafft: ${s.reached.slice(-3).map((x) => `${HABIT[x.cause].name}, von ${per(x.before * 40)} auf ${per(x.after * 40)}`).join('. ')}.`) : null);
}
export function standing(app: App): HTMLElement {
  const s = app.save, r = shown(s.rating), soft = weak(s, Date.now()), led = s.games.slice(-40).filter((g) => !g.short && (g.high ?? 0) >= 78), games = [...s.games].reverse().slice(0, 12), rated = s.games.filter((g) => g.rated);
  return h('main', { class: 'page' }, bar('Stand', () => app.home()),
    h('section', {}, h('h2', {}, 'Spielstärke'), h('div', { class: 'power' }, flaps(r ? String(r.value) : '----'), h('p', {}, r ? (r.text.startsWith('etwa') ? 'Noch ungefähr. Mit jeder Wertungspartie wird die Zahl genauer.' : 'Aus deinen Wertungspartien: Ergebnis und Zugwahl.') : 'Steht nach der ersten Wertungspartie hier.')), s.days.length > 1 ? strength(s) : null),
    h('section', {}, h('h2', {}, 'Motive'), soft.length ? h('p', {}, `Am meisten bringt dir gerade: ${soft.map((x) => NAME[x]).join(' und ')}. Tippe auf ein Motiv, um es zu üben.`) : h('p', {}, 'Nach ein paar Runden steht hier, was sitzt und was fehlt.'), soft.length ? motifBars(s, (x) => app.do({ do: 'focus', motifs: [x] })) : null),
    slips(s),
    h('section', {}, h('h2', {}, 'Partien'), games.length ? h('p', {}, `${s.games.length} gespielt, davon ${rated.length} gewertet: ${rated.filter((g) => g.score === 1).length} gewonnen, ${rated.filter((g) => g.score === 0.5).length} remis, ${rated.filter((g) => g.score === 0).length} verloren.`) : h('p', {}, 'Noch keine.'), led.length >= 3 ? h('p', {}, `Von ${led.length} Partien, in denen du klar besser standest, hast du ${led.filter((g) => g.score === 1).length} gewonnen.`) : null, h('ul', { class: 'games' }, games.map((g) => h('li', {}, face(g.foe), h('b', {}, `${g.end === 'short' ? (g.short?.to === undefined ? 'Gespielt' : COURSE[course(g.short.from, g.short.to)]) : result(g.score)} gegen ${foeName(g.foe)}`), h('small', {}, `${GAME[kindOf(g)]}, ${colour(g.side)}, ${Math.ceil(g.moves.length / 2)} Züge`))))));
}

export function settings(app: App): HTMLElement {
  const s = (): Save => app.save, again = (): void => app.settings();
  const pick = (label: string, value: boolean, set: (v: boolean) => void): HTMLElement => h('button', { class: 'switch', role: 'switch', 'aria-checked': String(value), onclick: () => { set(!value); again(); } }, h('b', {}, label), h('i', {}));
  const field = h('textarea', { 'aria-label': 'Sicherung', spellcheck: 'false', autocapitalize: 'off' }), note = h('p', { role: 'status' }), paste = h('div', { hidden: true }, field, alt('Laden', () => { const x = read(field.value); if (!x) { note.textContent = 'Das ist keine Sicherung von Am Zug.'; return; } const old = app.save; app.store(x); note.replaceChildren('Geladen. ', plain('Rückgängig', () => { app.store(old); again(); })); }));
  const ease: [Ease, string, string][] = [['locker', 'Locker', 'Etwa 85 von 100 Aufgaben gelingen'], ['normal', 'Normal', 'Etwa 75 von 100'], ['fordernd', 'Fordernd', 'Etwa 65 von 100']];
  return h('main', { class: 'page' }, bar('Einstellungen', () => app.home()),
    h('section', {}, h('h2', {}, 'Wie schwer'), h('div', { class: 'three', role: 'radiogroup', 'aria-label': 'Wie schwer' }, ease.map(([id, name]) => h('button', { role: 'radio', 'aria-checked': String(s().ease === id), onclick: () => { app.store({ ...s(), ease: id }); again(); } }, name))), h('p', { class: 'soft' }, `${ease.find((e) => e[0] === s().ease)![2]}. Auch deine Gegner richten sich danach.`)),
    h('section', {}, h('h2', {}, 'Ton'), pick('Geräusche', s().sound, (v) => app.store({ ...s(), sound: v })), pick('Vibrieren', s().buzz, (v) => app.store({ ...s(), buzz: v }))),
    h('section', {}, h('h2', {}, 'Sicherung'), app.full ? h('p', {}, 'Der Speicher ist voll. Der Stand wird gerade nicht gespeichert.') : null, cloudLine(), h('div', { class: 'two' },
      alt('Kopieren', () => { void navigator.clipboard.writeText(JSON.stringify(s())).then(() => { note.textContent = 'Kopiert.'; }, () => { paste.hidden = false; field.value = JSON.stringify(s()); field.select(); note.textContent = 'Bitte von Hand kopieren.'; }); }),
      alt('Einfügen', () => { paste.hidden = false; field.focus(); })), paste, note),
    h('section', {}, h('div', { class: 'list' }, h('button', { class: 'row', onclick: () => app.studies() }, h('b', {}, 'Studien'), h('span', {}, 'Warum die App so gebaut ist')), h('button', { class: 'row', onclick: () => app.sources() }, h('b', {}, 'Quellen und Lizenzen'), h('span', {}, 'Wessen Arbeit hier drinsteckt')))),
    h('p', { class: 'soft' }, `Version ${__APP_VERSION__}`));
}
export function studies(app: App): HTMLElement {
  return h('main', { class: 'page' }, bar('Studien', () => app.settings()), h('p', { class: 'lead' }, 'Was die App macht und worauf es beruht. Fast alle Schachstudien zeigen nur Zusammenhänge, keine Ursachen.'),
    ...STUDIES.map((t) => h('section', {}, h('h2', {}, t.topic), t.list.map((x) => h('details', {}, h('summary', {}, x.so), h('p', {}, x.found), x.but ? h('p', { class: 'soft' }, `Einschränkung: ${x.but}`) : null, h('a', { href: x.url, target: '_blank', rel: 'noreferrer' }, x.by))))));
}
export function sources(app: App): HTMLElement {
  return h('main', { class: 'page' }, bar('Quellen und Lizenzen', () => app.settings()), h('p', { class: 'lead' }, 'Am Zug ist freie Software unter der GNU General Public License, Version 3 oder neuer.'),
    h('ul', { class: 'credits' }, CREDITS.map((c) => h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noreferrer' }, c.name), h('p', {}, `${c.what} ${c.license}.`)))));
}
export function trouble(app: App): HTMLElement {
  return h('main', { class: 'end' }, h('section', { class: 'result' }, h('h2', {}, 'Da fehlt etwas'), h('p', {}, 'Ein Teil der App konnte nicht geladen werden. Beim ersten Mal braucht sie einmal Netz.')), h('div', { class: 'keys' }, go('Noch einmal', () => location.reload()), plain('Zurück', () => app.home())));
}
export { stationById };
