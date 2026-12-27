import { existsSync, readFileSync } from 'node:fs';
import { Chess as Other, type Color, type PieceSymbol, type Square } from 'chess.js';
import { afterAll, describe, expect, it } from 'vitest';
import { after, fenOf, moves, read } from '../src/core/chess.ts';
import { LESSONS, lessonById, readPlaces, type Place } from '../src/core/basics.ts';
import { ENDINGS } from '../src/core/endings.ts';
import { dayOf } from '../src/core/memory.ts';
import { reason } from '../src/ui/words.ts';
import { against, based, basicFor, placesOf, TRIES } from '../src/core/plan.ts';
import { fresh, read as readSave, type Save } from '../src/core/save.ts';
import { newSkill } from '../src/core/skill.ts';
import { win } from '../src/core/win.ts';
import { Stock } from '../tools/engines.ts';
import { DAY, MON } from './helpers.ts';

/** The lessons of the basics: every sentence is true, every good move is good, and a second set of rules agrees. */
const all = readPlaces(readFileSync(new URL('../public/grundlagen.tsv', import.meta.url), 'utf8')), of = (id: string): Place[] => all.filter((p) => p.lesson === id);
const at = (p: Place): ReturnType<typeof read> => after(read(p.fen), p.last), said = (p: Place, m = p.line[0]!): string | undefined => lessonById(p.lesson)!.see(at(p), [m, ...(m === p.line[0] ? p.line.slice(1) : [])], read(p.fen))?.text, told = (p: Place, m = p.line[0]!): string => said(p, m)!;
/** Moves that show what the lesson is about. Others can be just as good and count as well, without a sentence. */
const shown = (p: Place): string[] => p.good.filter((m) => said(p, m) !== undefined);
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

describe('Die Lektionen', () => {
  it('jede hat einen eigenen Namen, zwei bis drei kurze Regeln und genug Stellungen', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length); expect(new Set([...LESSONS, ...ENDINGS].map((l) => l.name)).size).toBe(LESSONS.length + ENDINGS.length);
    for (const l of LESSONS) {
      expect(l.rules.length, l.id).toBeGreaterThanOrEqual(2); expect(l.rules.length, l.id).toBeLessThanOrEqual(3); expect(l.name.length, l.id).toBeLessThan(36);
      for (const r of l.rules) { expect(r, l.id).toMatch(/^[A-ZÄÖÜ].*[.?]$/); expect(r.split(' ').length, r).toBeLessThanOrEqual(17); }
      expect(of(l.id).length, l.id).toBeGreaterThanOrEqual(3 * TRIES);
    }
    expect(all.every((p) => lessonById(p.lesson))).toBe(true);
  });
  it('keine Stellung kommt zweimal vor, sie werden je Lektion schwerer', () => { for (const l of LESSONS) { const x = of(l.id); expect(new Set(x.map((p) => p.fen.split(' ')[0])).size, l.id).toBe(x.length); for (let i = 1; i < x.length; i++) expect(x[i]!.level).toBeGreaterThanOrEqual(x[i - 1]!.level); } });
  it('alle Züge gehen, und zu dem gemeinten gibt es immer einen Satz', () => {
    for (const p of all) {
      const pos = at(p), legal = moves(pos); expect(p.good, p.fen).toContain(p.line[0]);
      expect(shown(p), `${p.lesson} ${p.fen}`).toContain(p.line[0]); for (const m of p.good) expect(legal, p.fen).toContain(m); for (const m of shown(p)) { expect(told(p, m), `${p.lesson} ${p.fen} ${m}`).toMatch(/^[A-ZÄÖÜa-h].*\.$/); expect(told(p, m)).not.toMatch(/undefined|NaN/); }
      let q = pos; for (const m of p.line) { expect(moves(q), `${p.fen} ${m}`).toContain(m); q = after(q, m); }
    }
  });
  it('kein Satz ist länger als 17 Wörter', () => { expect(all.flatMap((p) => told(p).split(/(?<=[.!?]) /).filter((s) => s.split(' ').length > 17))).toEqual([]); });
});

describe('Was die Lektionen sagen, sieht auch eine zweite Schachbibliothek', () => {
  const FILES = 'abcdefgh', foeOf = (c: Color): Color => (c === 'w' ? 'b' : 'w');
  interface Eye { a: Other; b: Other; me: Color; foe: Color; from: Square; to: Square; p: Place; s: string; rank: (q: string, c?: Color) => number }
  const pawns = (x: Other, c: Color): Square[] => x.findPiece({ type: 'p', color: c }), king = (x: Other, c: Color): Square => x.findPiece({ type: 'k', color: c })[0]!;
  const side = (q: string, f: number, r: number): Square | null => { const x = FILES[FILES.indexOf(q[0]!) + f], y = Number(q[1]) + r; return x && y >= 1 && y <= 8 ? `${x}${y}` as Square : null; };
  const free = (x: Other, q: Square, c: Color, own: boolean): boolean => { const up = c === 'w' ? 1 : -1, before = (s: Square): boolean => (Number(s[1]) - Number(q[1])) * up > 0; return !pawns(x, foeOf(c)).some((s) => Math.abs(FILES.indexOf(s[0]!) - FILES.indexOf(q[0]!)) <= 1 && before(s)) && (!own || !pawns(x, c).some((s) => s[0] === q[0] && before(s))); };
  /** What has to be true on the board for the sentence of each lesson. */
  const TRUE: Record<string, (e: Eye) => boolean> = {
    wert: ({ a, b, to, from }) => VALUE[a.get(to)!.type] - VALUE[a.get(from)!.type] >= 2 && b.moves({ verbose: true }).some((m) => m.to === to),
    gedeckt: ({ b, me, foe, s }) => { const m = / auf (\w\d)\. (?:Er|Sie) ist jetzt (\w+) angegriffen und (\w+) gedeckt/.exec(s)!, n = (w: string): number => ({ einmal: 1, zweimal: 2, dreimal: 3, viermal: 4, fünfmal: 5 })[w]!; const q = m[1] as Square; return b.get(q)?.color === me && b.attackers(q, foe).length >= 1 && b.attackers(q, me).length >= 1 && n(m[2]!) >= b.attackers(q, foe).length && n(m[3]!) >= b.attackers(q, me).length; },
    spiel: ({ a, b, me, from, s }) => { const home = me === 'w' ? 1 : 8, left = (['b', 'c', 'f', 'g'] as const).filter((f) => { const x = b.get(`${f}${home}` as Square); return x?.color === me && x.type === ('bg'.includes(f) ? 'n' : 'b'); }).length; return ['n', 'b'].includes(a.get(from)!.type) && Number(from[1]) === home && s.includes(left === 0 ? 'alle Springer und Läufer draußen' : left === 1 ? 'noch einer' : `noch ${['', '', 'zwei', 'drei'][left]}`); },
    laufen: ({ b, me, to, s, rank }) => { const left = 8 - rank(to); return b.get(to)!.type === 'p' && free(b, to, me, true) && s.includes(left === 1 ? 'fehlt noch ein Feld' : `fehlen noch ${['', '', 'zwei', 'drei', 'vier'][left]} Felder`); },
    schaffen: ({ a, b, me, from, to }) => !free(a, from, me, true) && free(b, to, me, true) && b.get(to)!.type === 'p',
    aufhalten: ({ b, me, foe, to }) => { const q = side(to, 0, me === 'w' ? 1 : -1)!; return b.get(q)?.type === 'p' && b.get(q)!.color === foe && free(b, q, foe, true); },
    schwach: ({ b, foe, to, me, s }) => { const q = /Bauer auf (\w\d)/.exec(s)![1] as Square; return b.get(q)?.type === 'p' && b.get(q)!.color === foe && !pawns(b, foe).some((x) => Math.abs(FILES.indexOf(x[0]!) - FILES.indexOf(q[0]!)) === 1) && b.attackers(q, me).includes(to); },
    kette: ({ b, foe, to, me, s }) => { const [, q, f] = /auf (\w\d) an\. .* auf (\w\d) deckt/.exec(s) as unknown as [string, Square, Square], by = (x: Square): Square[] => b.attackers(x, foe).filter((y) => b.get(y)!.type === 'p'); return b.attackers(q, me).includes(to) && by(q).length === 0 && by(f).length === 1 && by(f)[0] === q && b.get(f)?.type === 'p'; },
    springer: ({ b, me, foe, to, s }) => { const up = me === 'w' ? 1 : -1; return b.get(to)!.type === 'n' && b.attackers(to, me).includes(/Bauer auf (\w\d)/.exec(s)![1] as Square) && !pawns(b, foe).some((x) => Math.abs(FILES.indexOf(x[0]!) - FILES.indexOf(to[0]!)) === 1 && (Number(x[1]) - Number(to[1])) * up > 0); },
    linie: ({ b, me, foe, to, s }) => { const on = (c: Color): Square[] => pawns(b, c).filter((x) => x[0] === to[0]); return b.get(to)!.type === 'r' && on(me).length === 0 && (s.includes('kein Bauer mehr') ? on(foe).length === 0 : b.attackers(/Bauern auf (\w\d)/.exec(s)![1] as Square, me).includes(to)); },
    siebte: ({ b, me, foe, to, s, rank }) => { const hit = [...s.split('.')[0]!.matchAll(/\b([a-h]\d)\b/g)].map((m) => m[1] as Square).filter((x) => x !== to); return b.get(to)!.type === 'r' && rank(to) === 7 && hit.length > 0 && hit.every((x) => b.get(x)?.type === 'p' && b.attackers(x, me).includes(to)) && (!s.includes('kommt nicht von der Grundreihe') || (rank(king(b, foe)) === 8 && !b.moves({ verbose: true }).some((m) => m.piece === 'k' && rank(m.to) === 7))); },
    laeufer: ({ a, b, from, to, me, s }) => { const n = (x: Other, q: Square): number => ALL.filter((y) => x.get(y)?.color !== me && x.attackers(y, me).includes(q)).length; return b.get(to)!.type === 'b' && s.includes(`${WORD[n(b, to)] ?? n(b, to)} Felder`) && s.endsWith(`nur ${['null', 'eins', 'zwei', 'drei', 'vier'][n(a, from)]}.`); },
    schlechteste: ({ a, b, from, to, me, s }) => { const n = (x: Other, q: Square): number => ALL.filter((y) => x.get(y)?.color !== me && x.attackers(y, me).includes(q)).length, own = ALL.filter((y) => a.get(y)?.color === me && 'nbrq'.includes(a.get(y)!.type)); return own.every((y) => y === from || n(a, y) > n(a, from)) && s.endsWith(`${WORD[n(b, to)] ?? n(b, to)}.`); },
    rochade: ({ a, b, me, from, s }) => { const k = king(b, me), n = [-1, 0, 1].map((d) => side(k, d, me === 'w' ? 1 : -1)).filter((q) => q && b.get(q)?.type === 'p' && b.get(q)!.color === me).length; return a.get(from)!.type === 'k' && Math.abs(FILES.indexOf(k[0]!) - FILES.indexOf(from[0]!)) === 2 && s.includes(`hinter ${n === 3 ? 'drei' : 'zwei'} Bauern auf ${k}`); },
    luft: ({ a, b, me, foe, s, rank }) => { const k = king(b, me), q = /das Feld (\w\d)/.exec(s)![1] as Square, up = [-1, 0, 1].map((d) => side(k, d, me === 'w' ? 1 : -1)).filter((x): x is Square => x !== null); return rank(k) === 1 && up.includes(q) && b.get(q)?.color !== me && b.attackers(q, foe).length === 0 && up.every((x) => a.get(x)?.color === me || a.attackers(x, foe).length > 0); },
    mitte: ({ b, foe, to }) => { const k = king(b, foe); return 'de'.includes(k[0]!) && to[0] === k[0] && 'rq'.includes(b.get(to)!.type); },
    angreifer: ({ a, b, me, foe, s }) => { const k = king(b, foe), ring = [k, ...[-1, 0, 1].flatMap((f) => [-1, 0, 1].map((r) => side(k, f, r))).filter((q): q is Square => q !== null && q !== k)], aim = (x: Other): number => new Set(ring.flatMap((q) => x.attackers(q, me)).filter((y) => 'nbrq'.includes(x.get(y)!.type))).size; return s.includes(`zielen ${WORD[aim(b)]} deiner`) && aim(b) > aim(a); },
    helfer: ({ b, me, to, s }) => b.isCheckmate() && b.get(to)!.type === 'q' && b.attackers(to, me).includes(/ auf (\w\d) sie deckt/.exec(s)![1] as Square),
    grundreihe: ({ b, foe, to, rank }) => { const k = king(b, foe); return b.isCheckmate() && rank(k, foe) === 1 && 'rq'.includes(b.get(to)!.type) && to[1] === k[1]; },
    gespann: ({ b, me, to, s }) => { const [, n, f] = /Springer auf (\w\d) .* Feld (\w\d)/.exec(s) as unknown as [string, Square, Square]; return b.isCheckmate() && b.get(to)!.type === 'r' && b.attackers(to, me).includes(n) && b.attackers(f, me).includes(n); },
    // The threat is a capture that the opponent could have made next, and that he can no longer make without losing something.
    drohung: ({ a, foe, s }) => { const x = new Other(a.fen().replace(` ${a.turn()} `, ` ${foe} `).replace(/ [a-h][36] /, ' - ')), san = s.replace(/^Der Gegner drohte /, '').split('. ')[0]!.replace(/[SLTDK]/, (c) => ({ S: 'N', L: 'B', T: 'R', D: 'Q', K: 'K' })[c]!); return x.moves().map((m) => m.replace(/[+#]/, '')).includes(san.replace(/[+#]/, '')) && san.includes('x'); },
    forcieren: ({ b }) => b.isCheck(),
    abtausch: ({ a, b, me, foe, from, to, s }) => { const n = (x: Other, c: Color): number => ALL.reduce((t, q) => t + (x.get(q)?.color === c ? VALUE[x.get(q)!.type] : 0), 0); return s.includes(`steht es ${n(a, me)} zu ${n(a, foe)}`) && n(a, me) > n(a, foe) && VALUE[a.get(from)!.type] === VALUE[a.get(to)!.type] && b.moves({ verbose: true }).some((m) => m.to === to); },
    mitkaempfen: ({ a, b, from }) => a.get(from)!.type === 'k' && ALL.every((q) => b.get(q)?.type !== 'q'),
  };
  const ALL = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}` as Square)), WORD = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'];
  it('prüft jede Lektion', () => { expect(Object.keys(TRUE).sort()).toEqual(LESSONS.map((l) => l.id).sort()); });
  it.each(LESSONS.map((l) => [l.name, l.id]))('%s', (_, id) => {
    for (const p of of(id)) for (const m of shown(p)) {
      const a = new Other(fenOf(at(p))), b = new Other(a.fen()), me = a.turn(); b.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] ?? 'q' });
      expect(TRUE[id]!({ a, b, me, foe: foeOf(me), from: m.slice(0, 2) as Square, to: m.slice(2, 4) as Square, p, s: told(p, m), rank: (q, c = me) => (c === 'w' ? Number(q[1]) : 9 - Number(q[1])) }), `${fenOf(at(p))} ${m}: ${told(p, m)}`).toBe(true);
    }
  });
});

describe.runIf(existsSync('/usr/games/stockfish'))('Der Zug, den die Lektion meint, ist wirklich gut', () => {
  const sf = [0, 1, 2].map(() => new Stock({ Hash: 32 })); afterAll(() => sf.forEach((x) => x.quit()));
  it('jede Stellung, mit einer eigenen Suche nachgesehen', async () => {
    const bad: string[] = [];
    await Promise.all(sf.map(async (e, w) => { for (let i = w; i < all.length; i += sf.length) {
      const p = all[i]!, pos = at(p), best = win((await e.lines(fenOf(pos), 'nodes 60000'))[0]!.cp);
      const q = after(pos, p.line[0]!), now = q.isCheckmate() ? 100 : 100 - win((await e.lines(fenOf(q), 'nodes 60000'))[0]!.cp);
      if (best - now > 6) bad.push(`${p.lesson} ${fenOf(pos)} ${p.line[0]}: ${best.toFixed(0)} zu ${now.toFixed(0)}`);
    } }));
    // A short search is wrong now and then, a wrong lesson would show in many.
    expect(bad.length, bad.join('\n')).toBeLessThanOrEqual(all.length / 100);
  }, 150_000);
});

describe('Welche Lektion kommt', () => {
  const s0: Save = { ...fresh(), placed: 1000, skill: newSkill(1000) }, days = (d: number): number => MON + d * DAY;
  it('zuerst die gegen den eigenen häufigsten Fehler, sonst von vorn', () => {
    expect(basicFor(s0, MON)).toBe(LESSONS[0]!.id);
    const s: Save = { ...s0, aim: { cause: 'mate', day: dayOf(MON), before: 0.05, own: 0, slips: 0 } }; expect(against(s)).toContain(basicFor(s, MON));
  });
  it('und der Start sagt genau das dazu', () => {
    const s: Save = { ...s0, aim: { cause: 'overlooked', day: dayOf(MON), before: 0.05, own: 0, slips: 0 } }, why = (x: Save, id: string): string => reason(x, { do: 'basic', id }, MON);
    expect(why(s, 'drohung')).toBe('Was will der Gegner? Hilft gegen deinen häufigsten Fehler.'); for (const l of LESSONS) { expect(why(s0, l.id)).toMatch(/^Neu: .*[^.?][.?]$/); expect(why(s, l.id).includes('Fehler'), l.id).toBe(against(s).includes(l.id)); expect(why(based(s, l.id, 4, 4, 4, MON), l.id)).toMatch(/^Wieder dran: .*[^.?][.?]$/); }
  });
  it('was nicht klappte, kommt morgen wieder, sonst wechseln sich Neues und Altes ab, bis alle dran waren', () => {
    let s = s0; const seen: string[] = [];
    s = based(s, 'wert', 1, 4, 4, MON); expect(basicFor(s, days(1))).toBe('wert'); s = based(s, 'wert', 4, 4, 8, days(1));
    for (let d = 2; d < 90; d++) { const id = basicFor(s, days(d))!; seen.push(id); s = based(s, id, 4, 4, (s.basics[id]?.at ?? 0) + 4, days(d)); }
    const fit = LESSONS.filter((l) => l.from <= 1000).length; expect(new Set(seen).size).toBeGreaterThanOrEqual(fit - 2);
    const first = seen.slice(0, 12), again = first.filter((x, i) => x === 'wert' || first.indexOf(x) < i).length; expect(again).toBeGreaterThan(1); expect(again).toBeLessThan(8);
  });
  it('jedes Mal andere Stellungen, passend zur Stärke, bis alle einmal da waren', () => {
    for (const l of LESSONS) { let s = s0; const got: Place[] = []; const n = of(l.id).length; for (let i = 0; i < Math.floor(n / TRIES); i++) { const x = placesOf(s, all, l.id); got.push(...x.list); s = based(s, l.id, 4, TRIES, x.at, MON + i * DAY); } expect(new Set(got.map((p) => p.fen)).size, l.id).toBe(got.length); }
  });
  it('der Stand übersteht Speichern und Laden, kaputte Einträge fallen weg', () => {
    const s = based(s0, 'wert', 3, 4, 4, MON); expect(readSave(JSON.stringify(s))!.basics).toEqual(s.basics); expect(readSave(JSON.stringify({ ...s, basics: { wert: { done: 'x' }, linie: null } }))!.basics).toEqual({}); const { basics: _, ...old } = s; expect(readSave(JSON.stringify(old))!.basics).toEqual({});
  });
});
