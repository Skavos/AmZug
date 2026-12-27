import { based, did, learned, makeFocus, makeRound, next, openingLesson, place, placing, PLACING, practiceStrength, finished, recalled, runs, solved, stated, type Item } from '../src/core/plan.ts';
import { STATIONS } from '../src/core/foes.ts';
import { recall } from '../src/core/memory.ts';
import { expected, lossAt } from '../src/core/rating.ts';
import { rng, type Rng } from '../src/core/rng.ts';
import { fresh, trim, type Save } from '../src/core/save.ts';
import type { Motif } from '../src/core/why.ts';
import { DAY, MON, paper, solves, type Person } from './helpers.ts';

export const big = paper(9000, rng(1));
/** Somebody starts the app, says how well he plays and solves the first tasks. */
export function start(p: Person, said: number, r: Rng): Save {
  let s: Save = { ...fresh(), skill: stated(said) };
  for (let n = 0; n < PLACING; n++) { const it = placing(s, big, r, n)!; s = solved(s, it, { right: r() < solves(p, (it as Item & { k: 'task' }).task), helped: false, seconds: 12 }, MON); }
  return place(s);
}
/** Plays rounds and answers as this person would. Things that come back are known with the chance memory gives them. */
export function days(s: Save, p: Person, from: number, n: number, perDay: number, r: Rng, watch?: (it: Item, right: boolean) => void, focus?: readonly Motif[]): Save {
  for (let d = 0; d < n; d++) for (let k = 0; k < perDay; k++) {
    const now = MON + (from + d) * DAY + k * 6e5;
    for (const it of focus ? makeFocus(s, big, focus, now, r) : makeRound(s, big, now, r)) {
      const right = it.k === 'task' ? r() < (it.back ? 0.88 : solves(p, it.task)) : r() < 0.85;
      watch?.(it, right);
      s = solved(s, it, { right, helped: false, seconds: 8 + r() * 15 }, now);
    }
    s = did(s, focus ? 'focus' : 'round', now);
  }
  return s;
}
export const PEOPLE: [string, Person, number][] = [
  ['Anfänger, schätzt sich richtig ein', { m: 620, by: {} }, 650], ['Anfänger, überschätzt sich', { m: 700, by: {} }, 1300], ['Gelegenheitsspieler', { m: 1000, by: { fork: -200 } }, 950],
  ['Geübter, unterschätzt sich', { m: 1500, by: { mate: 150 } }, 950], ['Vereinsspieler', { m: 1850, by: { discovered: -180 } }, 1700],
];

/** What help in practice games is worth to these people. The app does not know it and has to find out. */
export const HELP = 90;
const normal = (r: Rng): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** Four months of the whole app: rounds, games, lessons. */
export function career(p: Person, said: number, months: number, seed: number, grow = 0): { s: Save; steps: string[]; seen: Set<string> } {
  const r = rng(seed), careful = 0.15 * normal(r); let s = start(p, said, r); const steps: string[] = [], seen = new Set<string>();
  for (let d = 0; d < months * 30; d++) {
    if (r() < 0.3) continue; // Not every day.
    p.m += grow;
    for (let k = 0; k < 3; k++) {
      const now = MON + d * DAY + k * 6e5, x = next(s, now); steps.push(x.do); seen.add(x.do);
      if (x.do === 'round' || x.do === 'focus') s = days(s, p, d, 1, 1, r, undefined, x.do === 'focus' ? x.motifs : undefined);
      else if (x.do === 'game') {
        const f = STATIONS.find((y) => y.id === x.foe)!, w = r(), strength = x.kind === 'rated' ? f.strength : practiceStrength(s), e = expected(p.m + (x.kind === 'rated' ? 0 : HELP), strength), score = w < e - 0.05 ? 1 : w < e + 0.05 ? 0.5 : 0;
        s = { ...s, live: { start: '', moves: ['e2e4'], side: 'white', times: [], foe: x.foe, strength, rated: x.kind === 'rated', ...(x.kind === 'short' ? { short: { scene: 'x', from: 50 } } : {}), seed: 1, helped: 0 } };
        // How exactly somebody plays scatters from game to game, and people of one strength differ in it as well.
        const loss = Math.exp(Math.log(lossAt(p.m) + 0.5) + careful + normal(r) * 2.5 / Math.sqrt(30)) - 0.5;
        s = finished(s, { score, end: 'mate', accuracy: x.kind === 'rated' ? { loss: Math.max(0, loss), moves: 30 } : null }, now);
        s = { ...s, games: s.games.map((g) => ({ ...g, looked: true })) };
      } else if (x.do === 'opening') { const l = openingLesson(s, x.id)!; for (const n of l.nodes) s = learned(s, n, true, now); s = did(s, 'opening', now); }
      else if (x.do === 'drill') { for (const l of runs(s, now, x.id)) for (const n of l.nodes) s = recalled(s, n, r() < recall(s.cards[`o:${n.id}`]!.slip, now), now); s = did(s, 'opening', now); }
      else if (x.do === 'basic') { s = did(based(s, x.id, r() < 0.8 ? 4 : 2, 4, (s.basics[x.id]?.at ?? 0) + 4, now), 'basic', now); }
      else if (x.do === 'ending') { s = { ...s, endings: { ...s.endings, [x.id]: { slip: { due: d + 1e5, s: 9, d: 5, n: 1, lapses: 0, last: now }, done: 1 } } }; s = did(s, 'ending', now); }
      else if (x.do === 'classic') { s = did({ ...s, classics: { ...s.classics, [x.id]: { found: 3, of: 6 } } }, 'classic', now); }
    }
    s = trim(s, MON + d * DAY);
  }
  return { s, steps, seen };
}
