import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/core/foes.ts';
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
  [/Bahnhof|Lokomotive|Gleis\b|Weiche|Abfahrt|einsteigen/, 'nur im Aussehen, nie im Text'], [/Eröffnungslinie|Variante/, 'Zugfolge'],
];
const PLAIN = /\b(?:Super|Klasse|Toll|Prima|Bravo|Schade)\b|Weiter so|Leider|Oh nein|Streng dich|du musst\b|verpasst|versagt|dumm|peinlich/;

describe('Texte', () => {
  it('werden überhaupt gefunden', () => { expect(texts.length).toBeGreaterThan(200); expect(texts.some((x) => x.t === 'Lösung zeigen')).toBe(true); });
  it.each(ONE_WORD)('nirgends %s, es heißt „%s“', (bad) => { expect(texts.filter((x) => bad.test(x.t) && !/^(fork|pin)$/.test(x.t)).map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('keine Zeichen statt Wörtern', () => { expect(texts.filter((x) => /[→…·–—≈✓]|\.\.\./.test(x.t)).map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('weder Lob noch Tadel noch Druck', () => { expect(texts.filter((x) => PLAIN.test(x.t) && x.file !== 'foes.ts').map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('nichts zählt Tage am Stück, erinnert oder verkauft', () => { expect(texts.filter((x) => /Serie|am Stück|in Folge|Streak|Erinnerung|täglich|Tagesziel|Punkte gesammelt|Münze|kaufen|Premium/i.test(x.t) && x.file !== 'studies.ts').map((x) => `${x.file}: ${x.t}`)).toEqual([]); });
  it('Sätze sind kurz', () => { expect(texts.flatMap((x) => (x.file === 'studies.ts' ? [] : x.t.split(/(?<=[.!?]) /).filter((s) => s.split(' ').length > 17).map((s) => `${x.file}: ${s}`)))).toEqual([]); });
  it('jedes Motiv hat einen eigenen Namen und eine Erklärung', () => { expect(Object.keys(MEANS)).toEqual(Object.keys(NAME)); expect(new Set(Object.values(NAME)).size).toBe(Object.keys(NAME).length); for (const m of Object.values(MEANS)) { expect(m.endsWith('.')).toBe(true); expect(m.length).toBeLessThan(110); } });
  it('jede Station hat einen eigenen Namen und Anfangsbuchstaben', () => { expect(new Set(STATIONS.map((s) => s.name)).size).toBe(STATIONS.length); expect(new Set(STATIONS.map((s) => s.note)).size).toBe(STATIONS.length); });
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
  it('Schrift kommt nur in den Größen der Leiter vor', () => { const z = new Set([...css.matchAll(/font(?:-size)?: [^;]*?(\d+)px/g)].map((m) => Number(m[1]))); expect([...z].filter((x) => ![12, 15, 17, 20, 24, 30, 38, 44].includes(x))).toEqual([]); });
  it('Blau heißt überall „hier geht es weiter“: Hauptaktion, laufend, empfohlen, eigene Stelle, eingeschaltet', () => { expect(uses(/var\(--here\)|#8db2ff/).filter((s) => !/^\.go|naechste|\.lit|jetzt|aria-checked=true|\.line em|circle/.test(s))).toEqual([]); });
  it('ein helles Licht heißt überall „darum geht es gerade“: letzter Zug, gewählte Figur', () => { expect(uses(/var\(--lamp\)/).filter((s) => !/\.from|hell|\.promote/.test(s))).toEqual([]); });
  it('kein gelber Knopf, das haben schon andere Apps', () => { expect(css).not.toMatch(/--(?:here|lamp): #f[a-f]c/i); expect(uses(/#ffc400/).filter((s) => !/\.face/.test(s))).toEqual([]); });
  it('Rot gibt es nur für Halt, Schach und das Signal', () => { expect(uses(/--red|#ff5a45/).filter((s) => !/check|\.rot|halt\]|\.edge|\.face/.test(s))).toEqual([]); });
  it('Grün gibt es nur für den guten Zug, das Signal und besser als sonst', () => { expect(uses(/--green|#4fe39a/).filter((s) => !/gruen|frei\]|\.face|\.sums \.tick/.test(s))).toEqual([]); });
  it('jede Rolle eines Knopfes sieht anders aus', () => { const of = (s: string): string => rules.filter(([x]) => x === s).map(([, b]) => ['background', 'border', 'text-decoration'].map((k) => b.match(new RegExp(`(?:^|[; ])${k}: ([^;]+)`))?.[1] ?? '').join('|')).join(); expect(new Set(['.go', '.alt', '.plain'].map(of)).size).toBe(3); });
  it('Bewegung ist kurz und lässt sich abschalten', () => { for (const m of css.matchAll(/(?:transition|animation): [^;]*?(\d+)ms/g)) expect(Number(m[1])).toBeLessThanOrEqual(400); expect(css).toMatch(/prefers-reduced-motion: reduce/); });
});
