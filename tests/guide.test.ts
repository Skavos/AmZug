import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HARD, pace, risk } from '../src/core/care.ts';
import { after, fenOf, read as readFen, START, type Chess } from '../src/core/chess.ts';
import { halt, WORSE } from '../src/core/halt.ts';
import { LOOK } from '../src/core/judge.ts';
import { CLASSICS } from '../src/core/classics.ts';
import { ENDINGS } from '../src/core/endings.ts';
import { dayOf } from '../src/core/memory.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { did, finished, gameNext, kindNext, lead, leadKey, leadMove, learned, lineNodes, makeRound, next, nextAfter, nextStation, openingLesson, place, practiceStrength, sideNext, type Step } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, kindOf, read, type Game, type Kind, type Save } from '../src/core/save.ts';
import { newSkill } from '../src/core/skill.ts';
import { because, GAME, heading, offer, reason } from '../src/ui/words.ts';
import { both, maia, Stock } from '../tools/engines.ts';
import { DAY, MON } from './helpers.ts';
import { big, career } from './people.ts';

const placed = (m = 1000): Save => place({ ...fresh(), skill: newSkill(m) });
const game = (x: Partial<Game> = {}): Game => ({ start: START, moves: ['e2e4'], side: 'white', times: [], foe: 'karin', strength: 1000, rated: false, day: dayOf(MON), score: 1, end: 'mate', loss: 4, looked: true, ...x });
const as = (k: Kind, score = 1): Game => game({ score, rated: k === 'rated', ...(k === 'short' ? { short: { scene: 'x', from: 50, to: 50 } } : {}) });
/** Learns a whole line, one second per move. */
const study = (s: Save, id: string, line: number, now: number): Save => did(lineNodes(s, OPENINGS.find((o) => o.id === id)!, line).reduce((x, n, i) => learned(x, n, true, now + i * 1000), s), 'opening', now);
const FIRST = OPENINGS.find((o) => o.side === 'white')!, SECOND = OPENINGS.find((o) => o.side === 'black')!;

describe('Die geübte Eröffnung kommt in der Übungspartie vor', () => {
  it('die eben geübte zuerst, egal mit welcher Farbe', () => {
    let s = study(study(placed(), FIRST.id, 0, MON), SECOND.id, 0, MON + 6e5);
    for (const side of ['white', 'black'] as const) expect(leadKey(lead(s, side, MON + 7e5)!)).toBe(`${SECOND.id}:0`);
    s = study(s, FIRST.id, 0, MON + 12e5);
    for (const side of ['white', 'black'] as const) expect(leadKey(lead(s, side, MON + 13e5)!)).toBe(`${FIRST.id}:0`);
  });
  it('später passt sie zur Farbe, kommt reihum dran und nie, bevor sie gelernt ist', () => {
    expect(lead(placed(), 'white', MON)).toBeNull();
    let s = study(study(study(placed(), FIRST.id, 0, MON), FIRST.id, 1, MON + 6e5), SECOND.id, 0, MON + 12e5); const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      s = did(s, 'game', MON + DAY); const l = lead(s, 'white', MON + DAY)!; expect(l.opening.side).toBe('white'); seen.push(leadKey(l)); s = { ...s, games: [...s.games, game({ lead: leadKey(l) })] };
    }
    expect(new Set(seen)).toEqual(new Set([`${FIRST.id}:0`, `${FIRST.id}:1`])); for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });
  it('der Gegner geht jede gelernte Linie bis zum Ende mit, solange man selbst darin bleibt', () => {
    for (const o of OPENINGS) for (const line of o.lines.keys()) {
      const s = { ...placed(), play: { ...placed().play, ...(o.choice ? { [o.side]: o.choice } : {}) } } as Save, path = lineNodes(s, o, line).at(-1)!.path, l = `${o.id}:${line}`;
      let pos: Chess = readFen(START);
      path.forEach((m, i) => { if ((i % 2 === 0) !== (o.side === 'white')) expect(leadMove(s, { start: START, moves: path.slice(0, i), lead: l }), `${l} ${i}`).toBe(m); pos = after(pos, m); });
      expect(leadMove(s, { start: START, moves: path, lead: l })).toBeNull();
      expect(leadMove(s, { start: START, moves: ['a2a4', ...path.slice(1, 3)], lead: l })).toBeNull();
    }
  });
  it('ohne Eröffnung, in anderen Stellungen und bei kaputten Angaben spielt er wie immer', () => {
    const s = placed();
    expect(leadMove(s, { start: START, moves: [] })).toBeNull(); expect(leadMove(s, { start: FENS.quiet, moves: [], lead: `${FIRST.id}:0` })).toBeNull();
    for (const lead of ['', 'x:0', `${FIRST.id}:99`, `${FIRST.id}:`, 7 as unknown as string]) expect(() => leadMove(s, { start: START, moves: [], lead })).not.toThrow();
    expect(leadMove(s, { start: START, moves: [], lead: `${FIRST.id}:99` })).toBeNull();
  });
});

describe('Nach einer Niederlage', () => {
  it('kommt etwas Kurzes mit Hilfe, danach das, was sonst dran gewesen wäre', () => {
    const s = placed(), after = (...g: Game[]): Kind => kindNext({ ...s, games: g });
    expect(after(as('practice', 0))).toBe('short'); expect(after(as('practice', 0), as('short', 0))).toBe('rated'); expect(after(as('practice', 0), as('short', 1))).toBe('rated');
    expect(after(as('practice', 1))).toBe('rated'); expect(after(as('practice', 0.5))).toBe('rated');
    expect(after(as('practice'), as('rated', 0))).toBe('short'); expect(after(as('practice'), as('rated', 0), as('short', 0))).toBe('practice');
  });
  it('auch wer nur verliert, bekommt alle drei Arten, und nie zweimal dieselbe', () => {
    let s = placed(); const seen: Kind[] = [];
    for (let i = 0; i < 20; i++) { const k = kindNext(s); seen.push(k); s = { ...s, games: [...s.games, as(k, 0)] }; }
    for (const k of ['short', 'practice', 'rated'] as const) expect(seen.filter((x) => x === k).length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });
});

describe('Der Start sagt, was jetzt dran ist und warum', () => {
  const all = career({ m: 1050, by: { pin: -200 } }, 950, 3, 11).s, tasks = big;
  /** Every state on the way through some weeks, as they really come. */
  const states: Save[] = []; for (let seed = 0; seed < 6; seed++) for (const m of [700, 1000, 1500]) { let s = career({ m, by: { fork: -150 } }, 950, 0.2 + seed * 0.3, 40 + seed).s; for (let i = 0; i < 5; i++) { states.push(s); const x = next(s, MON + 200 * DAY); s = did({ ...s, live: null, games: s.games.map((g) => ({ ...g, looked: true })) }, x.do === 'drill' ? 'opening' : x.do === 'place' || x.do === 'resume' || x.do === 'look' || x.do === 'rest' ? 'game' : x.do, MON + 200 * DAY); } }
  const now = MON + 200 * DAY;
  it('immer mit einem ganzen, kurzen Satz', () => {
    const seen = new Set<string>();
    for (const s of [...states, all, placed(), fresh()]) { const x = next(s, now), t = reason(s, x, now); seen.add(x.do); expect(t).toMatch(/^[A-ZÄÖÜ0-9].*[.?]$/); expect(t).not.toMatch(/undefined|NaN|\b0 |  /); expect(because(s, x, now).length, because(s, x, now)).toBeLessThanOrEqual(82); }
    for (const k of ['place', 'round', 'game', 'opening']) expect(seen).toContain(k);
  });
  it('die Zahl der Fehler, die wiederkommen, stimmt', () => {
    const N = { Ein: 1, Eine: 1, Zwei: 2, Drei: 3, Vier: 4 } as Record<string, number>; let hit = 0;
    for (const [i, s0] of states.entries()) {
      // Own mistakes of different age, sometimes none, sometimes more than fit into a round.
      const s: Save = { ...s0, cards: { ...s0.cards, ...Object.fromEntries(Array.from({ length: i % 7 }, (_, k) => [`m:${k}`, { slip: { due: dayOf(now) - k, s: 1 + k, d: 5, n: 1, lapses: 0, last: now - (i % 2 ? 9 : 300) * DAY }, own: { fen: START, last: null, played: 'a2a3', better: 'e2e4', good: ['e2e4'], why: '', gain: '', motif: 'free' as const, level: 1000, day: dayOf(now) - 3, foe: 'karin' } }])) } };
      const t = reason(s, { do: 'round' }, now), r = makeRound(s, tasks, now, rng(1)), own = r.filter((x) => x.id[0] === 'm').length, back = r.filter((x) => x.k !== 'task' || x.back).length;
      if (/Fehler/.test(t)) { hit++; expect(N[t.split(' ')[0]!], t).toBe(own); } else { expect(own).toBe(0); if (/Aufgabe/.test(t)) expect(N[t.split(' ')[0]!], t).toBe(back); else expect(back, t).toBe(0); }
    }
    expect(hit).toBeGreaterThan(5);
  });
  it('dass man vorankommt, verspricht er nur, wenn ein Sieg wirklich weiterbringt', () => {
    for (const s of states) { const x: Step = { ...gameNext(s, now), kind: 'rated' }, t = reason(s, x, now); expect(/^Nach einem Sieg kommt|stärkste/.test(t), t).toBe(nextStation(s)?.id === x.foe); }
  });
  it('der Gegner, der nach einem Sieg kommt, kommt dann auch', () => {
    for (const s of states) {
      const foe = nextStation(s); if (!foe) continue;
      const t = reason(s, { do: 'game', foe: foe.id, kind: 'rated' }, now), live = { start: START, moves: ['e2e4'], side: 'white' as const, times: [], foe: foe.id, strength: 1000, rated: true, seed: 1, helped: 0 }, after = nextStation(finished({ ...s, live }, { score: 1, end: 'mate', accuracy: null }, now));
      expect(t, foe.id).toBe(after ? `Nach einem Sieg kommt ${after.name}.` : 'Der stärkste Gegner von allen.');
    }
  });
  it('die Karte nennt beim Namen, was dann kommt: den Gegner, die Eröffnung, die Lektion', () => {
    const list: Step[] = [{ do: 'place' }, { do: 'round' }, { do: 'focus', motifs: ['fork'] }, ...(['short', 'practice', 'rated'] as const).map((kind): Step => ({ do: 'game', foe: 'karin', kind })), { do: 'opening', id: FIRST.id, line: 0 }, { do: 'basic', id: 'wert' }, { do: 'ending', id: ENDINGS[0]!.id }, { do: 'classic', id: CLASSICS[0]!.id }];
    for (const x of list) {
      const t = heading(placed(), x, now); expect(t.title, x.do).toMatch(/^[A-ZÄÖÜ8][\wäöüß ]{4,24}$/); expect(t.about, x.do).toMatch(/^[A-ZÄÖÜ].*\.$/); expect(t.about.length, t.about).toBeLessThanOrEqual(90); expect(t.about).not.toMatch(/undefined|NaN| {2}/); expect(t.key).toBe('Starten');
      if (x.do === 'game') { expect(t.title).toBe(GAME[x.kind]); expect(t.about).toContain('Karin'); } if (x.do === 'opening') expect(t.about).toContain(FIRST.name);
    }
  });
  it('die genannte Eröffnung ist die, die dann kommt', () => {
    let s = study(placed(), SECOND.id, 0, MON); const x: Step = { do: 'game', foe: 'karin', kind: 'practice' };
    expect(reason(s, x, MON + 1e5)).toContain(SECOND.name); expect(reason(placed(), x, MON)).not.toContain('Eröffnung');
    s = did(s, 'game', MON); expect(sideNext(s)).toBe('white'); expect(reason(s, x, MON)).not.toContain('Eröffnung');
  });
  it('ein Zug, der in der letzten Partie fehlte, wird nur dann genannt', () => {
    const s = study(placed(), FIRST.id, 0, MON), n = lineNodes(s, FIRST, 0)[1]!, x: Step = { do: 'opening', id: FIRST.id, line: 0 };
    expect(reason({ ...s, games: [game({ book: { right: 1, missed: { id: n.id, n: 2 } } })] }, x, MON)).toBe('In deiner letzten Partie fehlte dir hier ein Zug.');
    expect(reason({ ...s, games: [game({ book: { right: 3 } })] }, x, MON)).not.toMatch(/fehlte/);
    const t = placed(), l = openingLesson(t)!; expect(reason(t, { do: 'opening', id: l.opening, line: l.line }, MON)).toMatch(/neue|So begann/);
  });
  it('was danach kommt, kommt danach auch, und nach jedem Schritt etwas anderes', () => {
    for (const s0 of [...states, all]) {
      const s = { ...s0, live: null, games: s0.games.map((g) => ({ ...g, looked: true })) }, x = next(s, now), y = nextAfter(s, x, now)!;
      const k = x.do === 'drill' ? 'opening' : x.do; if (k === 'place' || k === 'resume' || k === 'look' || k === 'rest') continue;
      expect(next(did(s, k, now), now)).toEqual(y); expect(y.do).not.toBe(x.do);
    }
    expect(nextAfter(fresh(), { do: 'place' }, now)).toBeNull();
  });
  it('die Minuten passen zur Art der Partie', () => { const s = placed(); expect(offer(s, { do: 'game', foe: 'karin', kind: 'short' }).minutes).toBeLessThan(offer(s, { do: 'game', foe: 'karin', kind: 'practice' }).minutes); });
});

describe('Zeit an heiklen Stellen', () => {
  const times = [2, 3, 30, 4, 5, 50, 3, 2, 40, 4];
  it('wird richtig zugeordnet, mit Weiß und mit Schwarz', () => {
    expect(pace({ ...game(), times, hard: [4, 10, 16] })).toEqual({ hard: 40, other: 3, places: 3 });
    expect(pace({ ...game({ side: 'black' }), times, hard: [5, 11, 17] })).toEqual({ hard: 40, other: 3, places: 3 });
  });
  it('steht nicht da, wenn es zu wenig gibt', () => { expect(pace({ ...game(), times, hard: [4] })).toBeNull(); expect(pace({ ...game(), times: times.slice(0, 6), hard: [4, 10] })).toBeNull(); expect(pace({ ...game(), times })).toBeNull(); });
  it('alte und kaputte Spielstände bleiben lesbar', () => {
    const s: Save = { ...placed(), games: [game(), game({ hard: [2], lead: 'x:0' })], live: { start: START, moves: [], side: 'white', times: [], foe: 'karin', strength: 900, rated: false, seed: 1, helped: 0 } };
    expect(read(JSON.stringify(s))).toEqual(s);
    const t = read(JSON.stringify({ ...s, games: [{ ...game(), hard: 'x' }], live: { ...s.live!, hard: [null] } }))!; expect(t.games[0]!.hard).toBeUndefined(); expect(t.live!.hard).toEqual([]);
  });
});
it('eine Partie aus der Zeit mit Tipps lässt sich weiter lesen und beenden', () => {
  const s: Save = { ...placed(), live: { start: START, moves: ['e2e4', 'e7e5'], side: 'white', times: [1], tips: [0, 2], foe: 'karin', strength: 900, rated: false, seed: 1, helped: 2 } };
  expect(read(JSON.stringify(s))).toEqual(s); expect(read(JSON.stringify({ ...s, live: { ...s.live!, tips: 'x' } }))!.live!.tips).toEqual([]);
  const done = finished(s, { score: 0, end: 'resign', accuracy: null }, MON); expect(done.live).toBeNull(); expect(done.games.at(-1)).not.toHaveProperty('tips');
});
it('Übungsgegner sind etwas schwächer als man selbst, Wertungsgegner nicht', () => {
  const s: Save = { ...placed(1000), practice: { m: 1000, sd: 60, n: 200 } }; expect(practiceStrength(s)).toBeGreaterThanOrEqual(850); expect(practiceStrength(s)).toBeLessThanOrEqual(930);
  expect(kindOf(as('rated'))).toBe('rated');
});

const FENS = { quiet: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3' };
describe('Nimm dir Zeit', () => {
  const sf = new Stock({ Hash: 32 }); let e: ReturnType<typeof both>;
  beforeAll(async () => { e = both(await maia(1100, 1200, 1500), sf); });
  afterAll(() => sf.quit());
  const at = async (m: string, s = 1000): Promise<{ h: Chess[]; r: number }> => { const h: Chess[] = [readFen(START)]; for (const x of m.split(' ').filter(Boolean)) h.push(after(h.at(-1)!, x)); return { h, r: await risk(h.slice(-8), s, e, (await sf.lines(fenOf(h.at(-1)!), LOOK))[0]!) }; };
  it('nicht in ruhigen Stellungen', async () => { for (const m of ['', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'e2e4 e7e5 g1f3 b8c6 f1c4 c6d4']) expect((await at(m)).r, m).toBeLessThan(HARD); });
  it('wo eine Falle liegt und wo es etwas zu gewinnen gibt, sieht man keinen Unterschied', async () => {
    // Elephant trap: Nxd5 loses a piece. And a queen on c6 that Bb5 pins. Both are clear for every version of Stockfish: where a move lies just at the edge of a serious mistake, the versions differ.
    for (const m of ['d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5', 'e2e4 d7d5 e4d5 d8d5 b1c3 d5c6']) expect((await at(m)).r, m).toBeGreaterThanOrEqual(HARD);
  });
  it('die Leiste zeigt nach dem eigenen Zug, was der Zug wert war', async () => {
    const { h } = await at('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5'), bad = await halt(h, 'c3d5', 1000, e), good = await halt(h, 'e2e3', 1000, e);
    expect(bad.after).toBeLessThan(35); expect(bad.loss).toBeGreaterThan(15); expect(good.after).toBeGreaterThan(48); expect(good.stop).toBeNull();
  });
  it('kein grober Fehler, nach dem man schlechter steht, geht ohne Halt durch', async () => {
    // From games of people. For the first two the app knows no certain reason, in the last two most stronger people go wrong as well.
    for (const [fen, uci, said] of [
      ['r7/pp1B1R1p/1kn5/4p1pq/6Q1/2P5/PP6/1R1K4 b - - 5 23', 'h5g4', /^Der Läufer schlägt deine Dame auf g4\. Danach stehst du schlechter\.$/],
      ['rnb1kr2/ppb3pp/2p5/4p3/2B5/1PPN2P1/P5PP/R1B2RK1 b q - 0 16', 'c8d7', /^Der Turm schlägt deinen Turm auf f8\. Danach stehst du schlechter\.$/],
      ['8/1p3Rpp/2p5/k7/n7/2r3P1/P3B1PP/7K w - - 0 35', 'f7b7', /^Noch ein Zug, dann bist du matt\.$/],
      ['r1bk3r/pp1n2pp/1b2pP2/8/1P6/P5P1/1B2KPBP/3R3R b - - 0 17', 'g7f6', /^Der Läufer greift deinen König und de/],
    ] as const) { const x = await halt([readFen(fen)], uci, 1000, e); expect(x.after, fen).toBeLessThanOrEqual(WORSE); expect(x.stop?.text, fen).toMatch(said); }
  });
  it('bleibt es ausgeglichen und lässt sich kein Grund nennen, geht die Partie weiter', async () => {
    const x = await halt([readFen('rnbk1b1r/ppp2ppp/4p3/4P3/8/1Pn3P1/PBP2PBP/R3K1NR b KQ - 1 9')], 'f8b4', 1000, e); expect(x.after).toBeGreaterThan(WORSE); expect(x.stop).toBeNull();
  });
});
