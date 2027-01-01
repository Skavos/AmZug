import { Chess as Other } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { START } from '../src/core/chess.ts';
import { AHEAD, leadOf, placeIn } from '../src/core/leads.ts';
import { dayOf } from '../src/core/memory.ts';
import { finished, gameNext, shortFoe } from '../src/core/plan.ts';
import { fresh, read, type Game, type Save } from '../src/core/save.ts';
import { briefOwn, SHORT, stands } from '../src/core/scenes.ts';
import { DAY, MON } from './helpers.ts';

/** A famous short game, here lost on purpose. What counts is only where the points say that White was ahead. */
const MOVES = 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7'.split(' ');
const curve = (from: number, to: number, high = 85): number[] => Array.from({ length: MOVES.length + 1 }, (_, i) => (i >= from && i <= to ? high : 50));
const game = (x: Partial<Game> = {}): Game => ({ start: START, moves: MOVES, side: 'white', times: [], foe: 'karin', strength: 1000, rated: false, day: dayOf(MON) - 2, score: 0, end: 'resign', loss: 8, looked: true, curve: curve(12, 22), ...x });
const save = (...games: Game[]): Save => ({ ...fresh(), placed: 1000, games });
/** The position after so many half moves, counted by another library. */
const at = (n: number): string => { const o = new Other(); for (const m of MOVES.slice(0, n)) o.move({ from: m.slice(0, 2), to: m.slice(2, 4) }); return o.fen(); };
const board = (fen: string): string => fen.split(' ').slice(0, 2).join(' ');

describe('Eigene Partien: weiterspielen, wo man besser stand', () => {
  it('es beginnt drei eigene Züge, bevor der Vorteil zuletzt da war, und man ist selbst am Zug', () => {
    expect(placeIn(game())).toBe(16);
    const l = leadOf(save(game()), MON)!; expect(board(l.fen)).toBe(board(at(16))); expect(l).toMatchObject({ side: 'white', from: 85, foe: 'karin', score: 0 });
    const black = game({ side: 'black', curve: curve(13, 23) }), b = leadOf(save(black), MON)!; expect(placeIn(black)).toBe(17); expect(board(b.fen)).toBe(board(at(17))); expect(new Other(b.fen).turn()).toBe('b');
  });
  it('der Zug, bei dem es kippte, liegt in den acht Zügen, ist aber nie der erste', () => {
    for (let from = 2; from < 20; from++) for (let to = from + 2; to < 29; to++) {
      const g = game({ curve: curve(from, to) }), n = placeIn(g), last = to - (to % 2); // The last own turn with the lead.
      if (last - from < 2) { expect(n).toBeNull(); continue; } // Only one own turn.
      expect(n, `${from} ${to}`).not.toBeNull(); expect(n! % 2).toBe(0); expect(g.curve![n!]).toBeGreaterThanOrEqual(AHEAD);
      const tipped = (last - n!) / 2 + 1; expect(tipped).toBeGreaterThan(1); expect(tipped).toBeLessThanOrEqual(SHORT);
    }
  });
  it('ein Vorteil für nur einen Zug zählt nicht, den hat der Gegner gleich zurückgenommen', () => { expect(placeIn(game({ curve: curve(12, 13) }))).toBeNull(); expect(placeIn(game({ curve: curve(12, 22, AHEAD - 1) }))).toBeNull(); expect(placeIn(game({ curve: [] }))).toBeNull(); });
  it('gewonnene Partien, Kurzpartien und solche ohne Rückblick kommen nicht vor, Remis schon', () => {
    expect(placeIn(game({ score: 1 }))).toBeNull(); expect(placeIn(game({ short: { scene: 'x', from: 80 } }))).toBeNull(); const { curve: _, ...bare } = game(); expect(placeIn(bare)).toBeNull(); expect(placeIn(game({ score: 0.5 }))).toBe(16);
  });
  it('nicht am selben Tag, und die neueste Partie zuerst', () => {
    expect(leadOf(save(game({ day: dayOf(MON) })), MON)).toBeNull(); expect(leadOf(save(game({ day: dayOf(MON) })), MON + DAY)).not.toBeNull();
    expect(leadOf(save(game(), game({ foe: 'emil', curve: curve(4, 12) })), MON)!.foe).toBe('emil');
  });
  const again = (to: number, x: Partial<Game> = {}): Game => game({ start: leadOf(save(game()), MON)!.fen, moves: [], end: 'short', day: dayOf(MON) - 1, short: { scene: 'g:', from: 85, to }, ...x });
  it('gehalten: dann kommt die Stelle nicht mehr. Wieder verloren: noch einmal, aber nicht öfter', () => {
    expect(leadOf(save(game(), again(84)), MON)).toBeNull(); expect(leadOf(save(game(), again(40)), MON)).not.toBeNull(); expect(leadOf(save(game(), again(40, { day: dayOf(MON) })), MON)).toBeNull();
    expect(leadOf(save(game(), again(40), again(30)), MON)).toBeNull(); expect(leadOf(save(game(), again(40), again(90)), MON)).toBeNull();
  });
  it('zu Ende gespielt zählt das Ergebnis', () => { const { short: _, ...whole } = again(0, { end: 'mate' }); expect(leadOf(save(game(), { ...whole, score: 1 }), MON)).toBeNull(); expect(leadOf(save(game(), { ...whole, score: 0 }), MON)).not.toBeNull(); });
  it('was noch nie dran war, geht vor', () => { expect(leadOf(save(game({ foe: 'emil', curve: curve(4, 12) }), game(), again(40)), MON)!.foe).toBe('emil'); });
  it('aus dem Rückblick weitergespielt und gewonnen: erledigt', () => { expect(leadOf(save(game(), game({ score: 1, day: dayOf(MON) - 1 })), MON)).toBeNull(); expect(leadOf(save(game(), game({ score: 1, moves: MOVES.slice(0, 10), day: dayOf(MON) - 1 })), MON)).not.toBeNull(); });
  it('ein beschädigter Spielstand hält nichts auf', () => { expect(leadOf(save(game({ moves: MOVES.map(() => 'a1a1') })), MON)).toBeNull(); expect(leadOf(save(game({ foe: 'niemand' })), MON)).toBeNull(); });
  it('in der Kurzpartie sitzt derselbe Gegner da, und nach acht Zügen ist die Stelle erledigt', () => {
    const s: Save = { ...save(game(), game({ foe: 'bruno', rated: true, score: 0, curve: curve(2, 1) })) }, step = gameNext(s, MON), l = leadOf(s, MON)!;
    expect(step).toEqual({ do: 'game', foe: 'karin', kind: 'short' }); expect(shortFoe(save(), MON)).not.toBe('');
    const live: Save = { ...s, live: { start: l.fen, moves: [], side: l.side, times: [], foe: l.foe, strength: 1000, rated: false, seed: 1, helped: 0, short: { scene: 'g:', from: l.from, was: { foe: l.foe, score: l.score } } } };
    const done = finished(live, { score: 0.5, end: 'short', accuracy: { loss: 3, moves: 8 }, curve: [85, 88] }, MON);
    expect(done.games.at(-1)!.short).toEqual({ scene: 'g:', from: 85, to: 88, was: { foe: 'karin', score: 0 } }); expect(leadOf(done, MON + 3 * DAY)).toBeNull();
    // It comes back from the storage as it was.
    expect(read(JSON.stringify(done))!.games.at(-1)!.short).toEqual(done.games.at(-1)!.short);
  });
  it('am Anfang steht, was stimmt: wie man steht, wer mehr hat und wie es ausging', () => {
    const l = leadOf(save(game()), MON)!; expect(briefOwn(l.fen, l.from, 'Karin', 0)).toEqual({ head: `Du stehst ${stands(85)}`, text: expect.stringMatching(/ Die Partie gegen Karin hast du danach verloren\.$/) }); expect(briefOwn(l.fen, l.from, 'Karin', 0.5).text).toMatch(/Die Partie gegen Karin wurde danach remis\.$/);
  });
});
