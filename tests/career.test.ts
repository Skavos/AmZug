import { describe, expect, it } from 'vitest';
import { dayOf } from '../src/core/memory.ts';
import { next, openClassics, place } from '../src/core/plan.ts';
import { expected } from '../src/core/rating.ts';
import { fresh, read, type Save } from '../src/core/save.ts';
import { DAY, MON, type Person } from './helpers.ts';
import { career, HELP, PEOPLE } from './people.ts';

describe('Mal gewinnt man, mal verliert man', () => {
  for (const [name, p0, said] of PEOPLE) it(name, () => {
    let longest = 0, n = 0, sum = 0, first = 0;
    for (let i = 0; i < 8; i++) {
      const p = { ...p0, by: p0.by }, { s } = career(p, said, 3, 70 + i, 1), games = s.games.filter((g) => !g.rated);
      let run = 0;
      for (const [k, g] of games.entries()) { sum += g.score; n++; if (k < 6) first += g.score; run = g.score === 0 ? run + 1 : 0; longest = Math.max(longest, run); }
    }
    // The aim is about two of three points.
    expect(sum / n).toBeGreaterThan(0.58); expect(sum / n).toBeLessThan(0.74);
    // Fits early on already, and nobody loses endlessly.
    expect(first / 48).toBeGreaterThan(0.48); expect(first / 48).toBeLessThan(0.84);
    expect(longest).toBeLessThanOrEqual(5);
  });
  it('ohne Anpassung wäre es deutlich schlechter', () => {
    // The same people against somebody of the strength they named at the start.
    const off = PEOPLE.map(([, p, said]) => Math.abs(expected(p.m + HELP, said) - 0.55));
    expect(off.reduce((a, b) => a + b, 0) / off.length).toBeGreaterThan(0.15);
  });
});
describe('Über Monate', () => {
  it('kommt alles vor, Aufgaben und Partien am meisten', () => {
    const { steps, seen } = career({ m: 1050, by: {} }, 950, 4, 5), n = (k: string): number => steps.filter((x) => x === k).length / steps.length;
    for (const k of ['round', 'focus', 'game', 'opening', 'basic', 'ending', 'classic']) expect(seen).toContain(k);
    expect(n('round') + n('focus')).toBeGreaterThan(0.3); expect(n('game')).toBeGreaterThan(0.2); const all = n('opening') + n('drill') + n('basic') + n('ending') + n('classic'); expect(all).toBeGreaterThan(0.1); expect(all).toBeLessThan(0.35);
  });
  it('jeder Tag beginnt mit Aufgaben', () => { const s: Save = { ...place(fresh()), done: [{ k: 'game', d: dayOf(MON) }] }; expect(next(s, MON + DAY).do).toBe('round'); });
  it('die Spielstärke findet die wahre und folgt ihr', { timeout: 300_000 }, () => {
    const off: number[] = [], gained: number[] = [];
    // With 24 of them the result swings by 15 points either way, from the same way of reckoning. 60 settle it.
    let real = 0; const mean = (x: number[]): number => x.reduce((a, b) => a + b, 0) / x.length;
    for (let i = 0; i < 60; i++) { const p: Person = { m: 1000, by: {} }, { s } = career(p, 950, 4, 20 + i, 2.5); off.push(s.rating.m - p.m); gained.push(s.rating.m - 1000); real += (p.m - 1000) / 60; }
    expect(Math.sqrt(mean(off.map((x) => x * x)))).toBeLessThan(130);
    // Somebody who improves by 50 a month sees more than half of it at once, and most see a clear step.
    // Over 240 of them 78 % saw that step, and a sample of 60 strays by up to 11 points.
    expect(mean(gained) / real).toBeGreaterThan(0.5); expect(gained.filter((x) => x > 60).length / 60).toBeGreaterThan(0.67);
  });
  it('wer besser wird, erreicht neue Stationen und öffnet Meisterpartien', () => { const open = (months: number, grow: number): number => [3, 4, 5, 6].reduce((n, seed) => n + openClassics(career({ m: 900, by: {} }, 950, months, seed, grow).s), 0); expect(open(5, 3)).toBeGreaterThan(open(1, 0)); });
  it('der Spielstand bleibt klein und kommt unverändert zurück', () => { const { s } = career({ m: 1200, by: {} }, 1300, 8, 4), t = JSON.stringify(s); expect(t.length).toBeLessThan(400_000); expect(read(t)).toEqual(s); });
});
