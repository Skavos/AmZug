import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/core/foes.ts';
import { SIGNS } from '../src/core/tell.ts';
import { MEANS, NAME } from '../src/core/why.ts';
import { STUDIES } from '../src/ui/studies.ts';

const root = new URL('../', import.meta.url);
const code = (dir: string): [string, string][] => readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(new URL(dir + f, root), 'utf8')]);
/** Paths of drawings and lists of moves are no texts. */
const DRAWING = /^(?:X )?M[\d.]+[ ,-]?[\d.]+/, SCORE = /^(?:(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]? ?){4,}$/;
/** Everything between quotes that looks like German for a reader. Comments and code are left out. */
const texts = [...code('src/ui/'), ...code('src/core/')].flatMap(([file, src]) =>
  [...src.replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '').matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)]
    .map((m) => (m[1] ?? m[2])!).map((t) => t.replace(/\$\{(?:[^{}]|\{[^{}]*\}|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, 'X'))
    .filter((t) => !t.includes('<') && !/^[a-z0-9 .:_/#()[\]=,>+*-]*$/.test(t) && !DRAWING.test(t) && !SCORE.test(t)).map((t) => ({ file, t })));

/** One thing, one word. Left: what must not come up. Right: what it is called. */
const ONE_WORD: [RegExp, string][] = [
  [/Backup|Speicherstand|Spielstand/, 'Sicherung'], [/\bPuzzles?\b|Rätsel|Übungsaufgabe/, 'Aufgabe'], [/\bElo\b|\bRating\b|\bLevel\b|Wertungszahl|DWZ/, 'Spielstärke oder Stärke'],
  [/\bMatch\b|\bSpiel gegen|Duell/, 'Partie'], [/Taktik|\bThema\b/, 'Motiv'], [/Analyse|Durchsicht/, 'Rückblick'], [/Hinweis|Hilfestellung/, 'Tipp'], [/\bRating|Ranking/, 'Spielstärke'],
  [/\bStop\b|\bStopp\b|Warnung/, 'Halt'], [/Unentschieden/, 'Remis'], [/Schwäche[n]?\b/, 'Schwachstellen'], [/Schnellpartie|Blitz|Kurzspiel/, 'Kurzpartie'], [/\bfork\b|\bpin\b|Pferd\b/i, 'Gabel, Fesselung, Springer'],
  [/\bMotor\b|\bEngine\b|Computer/, 'Gegner'], [/\bKonto\b|Profil|Statistik|\bDashboard\b/, 'Fortschritt'], [/\bRunden?\b|Training|Einheit\b|Session|Übung\b/, 'Aufgaben, Lektion, Eröffnung, Endspiel'], [/Patzer|Schnitzer|Bock\b/, 'grober Fehler'], [/\bZiel(?:e|setzung)?\b(?!: )|Fokus|Mission/, 'Vorsatz'],
  [/Bahnhof|Lokomotive|Gleis\b|Weiche|Abfahrt|einsteigen|Station|\bStrecke/, 'Gegner, Liste'], [/Eröffnungslinie|Variante|Zugfolge/, 'Linie'],
];
const PLAIN = /\b(?:Super|Klasse|Toll|Prima|Bravo|Schade)\b|Weiter so|Leider|Oh nein|Streng dich|du musst\b|verpasst|versagt|dumm|peinlich/;

/** What texts from a machine sound like: grand words, promises, rows of three. */
const HOLLOW = /nahtlos|mühelos|kinderleicht|entdecke|tauch\w* ein|nächste[ns]? (?:Level|Stufe)|maßgeschneidert|personalisiert|individuell|optimal|perfekt|ganzheitlich|\bReise\b|entfessel|revolution|innovativ|smart\b|intelligent|\bKI\b|künstliche|einzigartig|spannend|Herausforderung|meister(?:e|n) |Potenzial|gemeinsam|Geheimnis|mehr als nur|nicht nur|[Ee]gal ob|[Ll]ass uns|[Bb]ereit\?|Willkommen|Tipps und Tricks|effektiv|effizient|nachhaltig|Erlebnis|Fähigkeiten|Fortschritte|auf Kurs|[Kk]ein\w* [^,.]+, kein\w* [^,.]+, /i;
/** Every button. The same word always does the same, and a new one is a decision. */
const BUTTONS = ['8 Aufgaben lösen', '8 gemischte Aufgaben', 'Antwort zeigen', 'Aufgeben', 'Beenden', 'Beispiel zeigen', 'Damit spielen', 'Datei wählen', 'Einfügen', 'Einstufung fortsetzen', 'Fertig', 'Figur zeigen', 'Gleich damit spielen', 'Jetzt du', 'Kopieren', 'Kurzpartie, 4 Min.', 'Laden', 'Lektion starten', 'Lernen', 'Nächste Lektion', 'Lösung zeigen', 'Neu beginnen', 'Noch einmal', 'Nächste Regel', 'Partie ansehen', 'Partie fortsetzen', 'Regel zeigen', 'Remis anbieten', 'Rückblick', 'Rückgängig', 'Starten', 'Tipp', 'Trotzdem spielen', 'Verwerfen', 'Weiter', 'Weiter üben', 'Weiterspielen', 'Zu Ende spielen', 'Zug zeigen', 'Zum Ergebnis', 'Zurück', 'Zurücknehmen'];
/** Words of this app, and the sentence that says what is meant where they come up first. */
const MEANT: [string, RegExp][] = [
  ['Halt', /Siehst du, was X jetzt hat\?/], ['Vorsatz', /Gegen deinen häufigsten Fehler/], ['Wertungspartie', /Ohne Hilfe, zählt für deine Spielstärke/], ['Übungspartie', /Mit Hilfe bei groben Fehlern/], ['Kurzpartie', /Züge aus der Mitte einer Partie/],
  ['Als Nächstes', /Gewinnst du gegen X eine Wertungspartie, kommt der nächste dran/], ['Spielstärke', /Es zählt das Ergebnis und wie gut deine Züge waren/], ['Rückblick', /es besser ging/], ['Schwachstellen', /sind hier deine Schwachstellen ausgewählt/], ['Lektion', /Jede Lektion erklärt eine Idee/],
];

describe('Texte', () => {
  it('werden überhaupt gefunden', () => { expect(texts.length).toBeGreaterThan(200); expect(texts.some((x) => x.t === 'Lösung zeigen')).toBe(true); });
  it.each(ONE_WORD)('nirgends %s, es heißt „%s“', (bad) => { expect(texts.filter((x) => bad.test(x.t) && !/^(fork|pin)$/.test(x.t)).map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('keine Zeichen statt Wörtern', () => { expect(texts.filter((x) => /[→…·–—≈✓]|\.\.\./.test(x.t)).map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  // Moves are told in words or shown as pieces. The openings are written down in signs for the app, before the colon.
  it('kein Zug in Zeichen wie Sxe6', () => { expect(texts.flatMap((x) => x.t.split(' | ').map((t) => t.replace(/^[a-hKNBRQO][\w+=-]{1,6}(?:: |$)/, '')).filter((t) => SIGNS.test(t)).map((t) => `${x.file}: ${t}`))).toEqual([]); });
  it('weder Lob noch Tadel noch Druck', () => { expect(texts.filter((x) => PLAIN.test(x.t) && x.file !== 'foes.ts').map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('nichts zählt Tage am Stück, erinnert oder verkauft', () => { expect(texts.filter((x) => /Serie|am Stück|in Folge|Streak|Erinnerung|täglich|Tagesziel|Punkte gesammelt|Münze|kaufen|Premium/i.test(x.t) && x.file !== 'studies.ts').map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('keine hohlen Wörter', () => { expect(texts.filter((x) => HOLLOW.test(x.t) && x.file !== 'studies.ts').map((x) => `${x.file}: ${x.t}`)).toEqual([]); expect(HOLLOW.test('Tauche ein in dein persönliches Schacherlebnis') && HOLLOW.test('Kein Stress, kein Druck, nur Schach')).toBe(true); });
  it('jeder Knopf heißt überall gleich, und jedes Wort tut nur eines', () => {
    const all = new Set(code('src/ui/').flatMap(([, src]) => [...src.matchAll(/label: (?:tip \? 'Nächste Regel' : |tips \? 'Figur zeigen' : )?'([^']+)'|\b(?:go|alt|plain)\('([^']+)'|label: tips? \? '([^']+)'/g)].map((m) => m[1] ?? m[2] ?? m[3]!)));
    expect([...all].filter((x) => !BUTTONS.includes(x))).toEqual([]); for (const x of BUTTONS) expect(x.split(' ').length, x).toBeLessThanOrEqual(3);
  });
  it('jedes eigene Wort wird dort erklärt, wo es zuerst steht', () => { for (const [word, says] of MEANT) expect(texts.some((x) => says.test(x.t)), word).toBe(true); });
  it('Leichte Sprache: Lesbarkeitsindex wie bei Kinderbüchern', () => {
    // LIX: words per sentence plus the share of words longer than six letters. Below 40 counts as easy.
    const t = texts.filter((x) => !['studies.ts', 'pages.ts'].includes(x.file) && /[.?]$/.test(x.t)).map((x) => x.t.replace(/\bX\b/g, 'Karin')).join(' '), words = t.match(/[A-Za-zÄÖÜäöüß]+/g)!, sentences = t.match(/[.?!](?: |$)/g)!;
    expect(words.length).toBeGreaterThan(600); expect(words.length / sentences.length + (100 * words.filter((w) => w.length > 6).length) / words.length).toBeLessThan(40);
  });
  it('Sätze sind kurz', () => { expect(texts.flatMap((x) => (x.file === 'studies.ts' ? [] : x.t.split(/(?<=[.!?]) /).filter((s) => s.split(' ').length > 17).map((s) => `${x.file}: ${s}`)))).toEqual([]); });
  it('jedes Motiv hat einen eigenen Namen und eine Erklärung', () => { expect(Object.keys(MEANS)).toEqual(Object.keys(NAME)); expect(new Set(Object.values(NAME)).size).toBe(Object.keys(NAME).length); for (const m of Object.values(MEANS)) { expect(m.endsWith('.')).toBe(true); expect(m.length).toBeLessThan(110); } });
  it('jeder Gegner hat einen eigenen Namen und Anfangsbuchstaben', () => { expect(new Set(STATIONS.map((s) => s.name)).size).toBe(STATIONS.length); expect(new Set(STATIONS.map((s) => s.note)).size).toBe(STATIONS.length); });
});
describe('Studien', () => {
  const doc = readFileSync(new URL('docs/GRUNDLAGEN.md', root), 'utf8'), all = STUDIES.flatMap((t) => t.list);
  it('stehen alle auch im Dokument', () => { expect(all.filter((x) => !doc.includes(`(${x.url})`)).map((x) => x.by)).toEqual([]); });
  it('sind kurz, haben eine Quelle, und jede kommt einmal vor', () => { for (const x of all) { expect(`${x.found} ${x.but ?? ''}`.split(' ').length, x.by).toBeLessThan(45); expect(x.url).toMatch(/^https:/); } expect(new Set(all.map((x) => x.url)).size).toBe(all.length); });
  it('viele nennen ihre Grenze', () => { expect(all.filter((x) => x.but).length / all.length).toBeGreaterThan(0.5); });
});
describe('Aussehen', () => {
  const css = readFileSync(new URL('src/ui/style.css', root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!] as const);
  const uses = (v: RegExp): string[] => rules.filter(([s, b]) => v.test(b) && !s.startsWith(':root')).map(([s]) => s);
  it('Schrift kommt nur in den Größen der Leiter vor', () => { const z = new Set([...css.matchAll(/font(?:-size)?: [^;]*?(\d+)px/g)].map((m) => Number(m[1]))); expect([...z].filter((x) => ![12, 14, 15, 17, 23, 26, 30, 34, 44, 60].includes(x))).toEqual([]); });
  it('Blau heißt überall „hier geht es weiter“: Hauptaktion, Antippen, Gewähltes, das Nächste und der eigene Stand', () => { expect(uses(/var\(--(?:go|tint|hint)\)|#56a7ff/).filter((s) => !/^\.go|^\.plain|\[aria-|\.lit|\.tag|\.gut|\.ring|\.track|\.chart|^\.dot|\.motif|\.bar-row|\.grown|\.walk \.icon|^\.kind \.tick$|data-aspect=zeit|^a$|^:focus-visible$/.test(s))).toEqual([]); });
  it('ein helles Blau auf dem Brett heißt überall „darum geht es gerade“: letzter Zug, gewählte Figur', () => { expect(uses(/#(?:6fb0ff|9ccaff|cfe2fb|a4cbfb)/).filter((s) => !/\.from|\.over|hell/.test(s))).toEqual([]); });
  it('kein gelber Knopf, das haben schon andere Apps', () => { expect(css).not.toMatch(/--(?:go|tint|hint): #f[a-f]c/i); expect(css).not.toMatch(/#ffc400/); });
  it('Rot gibt es nur für Halt, Schach und Fehler', () => { expect(uses(/--red|#d42a20|#e0352b|#ff[6-d][0-9a-f]{3}\b/).filter((s) => !/check|\.rot|=rot|='rot|halt\]|\.fehler/.test(s))).toEqual([]); });
  it('Grün gibt es nur für den guten Zug, Geschafftes, Gewonnenes und einen Schalter, der an ist', () => { expect(uses(/--green|--ok|#34c759|#30d158|#1f9440/).filter((s) => !/gruen|frei\]|^\.badge$|\.tick|\.wave|\.grown|\.hinter|\.num$|\.mark \.motif|\.switch\[aria-checked=true\]/.test(s))).toEqual([]); });
  it('jede Rolle eines Knopfes sieht anders aus', () => { const of = (s: string): string => rules.filter(([x]) => x === s).map(([, b]) => ['background', 'border', 'text-decoration'].map((k) => b.match(new RegExp(`(?:^|[; ])${k}: ([^;]+)`))?.[1] ?? '').join('|')).join(); expect(new Set(['.go', '.alt', '.plain'].map(of)).size).toBe(3); });
  // Three things fade out after the move is long done: the ring round a good move, the bar at the edge, the bar of a motif.
  it('Bewegung ist kurz und lässt sich abschalten', () => {
    const long = [...css.matchAll(/(?:transition|animation): ([^;]*)/g)].map((m) => m[1]!).filter((x) => x.split(/,(?![^(]*\))/).some((y) => parseInt(y.match(/(\d+)ms/)?.[1] ?? '0', 10) > 400));
    expect(long.map((x) => x.match(/^\S+ \d+ms/)![0]).sort()).toEqual(['height 600ms', 'more 600ms', 'wave 600ms']);
    for (const [f, src] of code('src/ui/')) for (const m of src.matchAll(/duration: ([^,}]+)/g)) for (const n of m[1]!.match(/\d+/g) ?? []) expect(Number(n), f).toBeLessThanOrEqual(400);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
