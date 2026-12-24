import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/core/foes.ts';
import { dayOf } from '../src/core/memory.ts';
import { DUE_MOST, did, due, finished, foeFor, learned, LEVELS, makeRound, next, openClassics, openingLesson, place, placing, PLACING, ROUND, solved, TARGET, type Item } from '../src/core/plan.ts';
import { expected } from '../src/core/rating.ts';
import { rng, type Rng } from '../src/core/rng.ts';
import { fresh, read, trim, type Save } from '../src/core/save.ts';
import { chance, newSkill, strengthIn } from '../src/core/skill.ts';
import { DAY, MON, paper, solves, type Person } from './helpers.ts';

const big = paper(9000, rng(1));
/** Somebody starts the app, says how well he plays and solves the first tasks. */
function start(p: Person, said: number, r: Rng): Save {
  let s: Save = { ...fresh(), skill: newSkill(said, 250) };
  for (let n = 0; n < PLACING; n++) { const it = placing(s, big, r, n)!; s = solved(s, it, { right: r() < solves(p, (it as Item & { k: 'task' }).task), helped: false, seconds: 12 }, MON); }
  return place(s);
}
/** Plays rounds and answers as this person would. Things that come back are known with the chance memory gives them. */
function days(s: Save, p: Person, from: number, n: number, perDay: number, r: Rng, watch?: (it: Item, right: boolean) => void): Save {
  for (let d = 0; d < n; d++) for (let k = 0; k < perDay; k++) {
    const now = MON + (from + d) * DAY + k * 6e5;
    for (const it of makeRound(s, big, now, r)) {
      const right = it.k === 'task' ? r() < (it.back ? 0.88 : solves(p, it.task)) : r() < 0.85;
      watch?.(it, right);
      s = solved(s, it, { right, helped: false, seconds: 8 + r() * 15 }, now);
    }
    s = did(s, 'round', now);
  }
  return s;
}
const PEOPLE: [string, Person, number][] = [
  ['Anfänger, schätzt sich richtig ein', { m: 620, by: {} }, 650], ['Anfänger, überschätzt sich', { m: 700, by: {} }, 1300], ['Gelegenheitsspieler', { m: 1000, by: { fork: -200 } }, 950],
  ['Geübter, unterschätzt sich', { m: 1500, by: { mate: 150 } }, 950], ['Vereinsspieler', { m: 1850, by: { discovered: -180 } }, 1700],
];

describe('Einstufung', () => {
  for (const [name, p, said] of PEOPLE) it(`${name}: nach ${PLACING} Aufgaben ungefähr richtig, nach einer Woche genau`, () => {
    const off: number[] = [], later: number[] = [];
    for (let i = 0; i < 24; i++) { const r = rng(100 + i), s = start(p, said, r); off.push(s.skill.all.m - p.m); later.push(days(s, p, 0, 7, 2, r).skill.all.m - p.m); }
    const rms = (x: number[]): number => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
    expect(rms(off)).toBeLessThan(Math.abs(said - p.m) > 400 ? 330 : 230);
    expect(rms(later)).toBeLessThan(130);
  });
  it('die vier Antworten liegen in aufsteigender Reihenfolge', () => { expect(LEVELS.map((l) => l.m)).toEqual([...LEVELS.map((l) => l.m)].sort((a, b) => a - b)); });
});

describe('Passend schwer', () => {
  for (const ease of ['locker', 'normal', 'fordernd'] as const) it(`${ease}: neue Aufgaben gelingen so oft wie versprochen, bei allen`, () => {
    for (const [name, p, said] of PEOPLE) {
      let n = 0, right = 0;
      for (let i = 0; i < 6; i++) { const r = rng(7 + i); let s: Save = { ...start(p, said, r), ease }; s = days(s, p, 0, 4, 2, r); days(s, p, 4, 10, 2, r, (it, ok) => { if (!it.back) { n++; right += +ok; } }); }
      expect(right / n, name).toBeGreaterThan(TARGET[ease] - 0.075);
      expect(right / n, name).toBeLessThan(TARGET[ease] + 0.075);
    }
  });
  it('eine Schwäche wird gefunden und öfter geübt', () => {
    const p: Person = { m: 1200, by: { pin: -250 } }, n: Record<string, number> = {}, base: Record<string, number> = {};
    let gap = 0;
    for (let i = 0; i < 10; i++) {
      const r = rng(50 + i), s = days(start(p, 1300, r), p, 0, 21, 2, r, (it) => { if (it.k === 'task' && !it.back) n[it.task.motif!] = (n[it.task.motif!] ?? 0) + 1; });
      gap += (strengthIn(s.skill, 'pin') - s.skill.all.m) / 10;
      const q = rng(50 + i), e = { m: 1200, by: {} }; days(start(e, 1300, q), e, 0, 21, 2, q, (it) => { if (it.k === 'task' && !it.back) base[it.task.motif!] = (base[it.task.motif!] ?? 0) + 1; });
    }
    expect(gap).toBeLessThan(-110);
    expect(n.pin!).toBeGreaterThan(base.pin! * 1.35);
  });
  it('die Aufgaben wachsen mit, wenn jemand besser wird', () => {
    const r = rng(3), p: Person = { m: 1000, by: {} };
    let s = start(p, 950, r); s = days(s, p, 0, 10, 2, r);
    const before = s.skill.all.m;
    for (let w = 1; w <= 8; w++) { p.m += 30; s = days(s, p, w * 10, 7, 2, r); }
    expect(s.skill.all.m - before).toBeGreaterThan(140);
  });
});

describe('Runden', () => {
  const r = rng(9), p: Person = { m: 1100, by: {} };
  let s = start(p, 950, r);
  const rounds: Item[][] = [], now = (d: number): number => MON + d * DAY;
  for (let d = 0; d < 40; d++) { const x = makeRound(s, big, now(d), r); rounds.push(x); for (const it of x) s = solved(s, it, { right: r() < 0.7, helped: false, seconds: 12 }, now(d)); }
  it('haben immer acht Aufgaben, nie eine doppelt', () => { for (const x of rounds) { expect(x).toHaveLength(ROUND); expect(new Set(x.map((i) => i.id)).size).toBe(ROUND); } });
  it('bestehen mindestens zur Hälfte aus Neuem, Neues kommt nie ein zweites Mal als neu', () => {
    const all = rounds.flat().filter((i) => !i.back).map((i) => i.id);
    expect(new Set(all).size).toBe(all.length);
    for (const x of rounds) expect(x.filter((i) => i.back).length).toBeLessThanOrEqual(DUE_MOST);
  });
  it('beginnen und enden mit etwas Neuem, bringen dasselbe Motiv fast nie zweimal nacheinander', () => {
    let same = 0, n = 0;
    for (const x of rounds) { expect(x[0]!.back).toBe(false); expect(x.at(-1)!.back).toBe(false); for (let i = 1; i < x.length; i++) { const a = x[i - 1]!, b = x[i]!; n++; if (a.k === 'task' && b.k === 'task' && a.task.motif === b.task.motif) same++; } }
    expect(same / n).toBeLessThan(0.2);
  });
  it('fangen leichter an und haben eine Kopfnuss', () => {
    const first = rounds.map((x) => chance(s.skill, (x[0] as Item & { k: 'task' }).task)), last = rounds.map((x) => { const t = x.filter((i) => !i.back).at(-2) as Item & { k: 'task' }; return chance(s.skill, t.task); }), mean = (x: number[]): number => x.reduce((a, b) => a + b, 0) / x.length;
    expect(mean(first)).toBeGreaterThan(mean(last) + 0.1);
  });
  it('bringen Fehler nach einem Tag wieder und dann immer seltener', () => {
    let q: Save = { ...fresh(), placed: 1000 };
    const it0 = { k: 'task', id: 't:p1', task: big.get('p1')!, back: false } as const, gaps: number[] = [];
    q = solved(q, it0, { right: false, helped: false, seconds: 9 }, MON);
    let at = dayOf(MON);
    for (let i = 0; i < 4 && q.cards['t:p1']; i++) { const d = q.cards['t:p1'].slip.due; gaps.push(d - at); at = d; q = solved(q, { ...it0, back: true }, { right: true, helped: false, seconds: 9 }, MON + (d - dayOf(MON)) * DAY); }
    expect(gaps[0]).toBeLessThanOrEqual(2);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]!);
  });
  it('nach drei Wochen Pause gibt es keinen Berg, nur eine normale Runde', () => { const x = makeRound(s, big, now(61), r); expect(due(s, now(61)).length).toBeGreaterThan(DUE_MOST); expect(x).toHaveLength(ROUND); expect(x.filter((i) => i.back).length).toBeLessThanOrEqual(DUE_MOST); });
  it('ein Tipp zählt nicht als gewusst', () => { const it = rounds[0]![0]!, q = solved(fresh(), it, { right: true, helped: true, seconds: 5 }, MON); expect(q.cards[it.id]).toBeDefined(); expect(q.skill.all.m).toBeLessThan(fresh().skill.all.m); });
});

describe('Gegner', () => {
  it('passen immer: man holt zwischen einem Drittel und zwei Dritteln der Punkte, solange es jemanden gibt', () => {
    for (let m = 620; m <= 2380; m += 20) for (const ease of ['normal', 'fordernd', 'locker'] as const) {
      const s: Save = { ...place({ ...fresh(), skill: newSkill(m) }), ease }, x = foeFor(s), e = expected(m, x.strength);
      expect(e, `${m} ${ease} ${x.name}`).toBeGreaterThan(0.3); expect(e, `${m} ${ease} ${x.name}`).toBeLessThan(ease === 'locker' ? 0.79 : 0.7);
    }
  });
  it('locker ist nie schwerer als normal, normal nie schwerer als fordernd', () => {
    for (let m = 620; m <= 2380; m += 20) { const s = place({ ...fresh(), skill: newSkill(m) }), f = (ease: Save['ease']): number => foeFor({ ...s, ease }).strength; expect(f('locker')).toBeLessThanOrEqual(f('normal')); expect(f('normal')).toBeLessThanOrEqual(f('fordernd')); }
  });
  it('die Strecke steigt in gleichmäßigen Schritten', () => { for (let i = 1; i < STATIONS.length; i++) { const d = STATIONS[i]!.strength - STATIONS[i - 1]!.strength; expect(d).toBeGreaterThanOrEqual(150); expect(d).toBeLessThanOrEqual(200); } });
});

/** Four months of the whole app: rounds, games, lessons. */
function career(p: Person, said: number, months: number, seed: number, grow = 0): { s: Save; steps: string[]; seen: Set<string> } {
  const r = rng(seed); let s = start(p, said, r); const steps: string[] = [], seen = new Set<string>();
  for (let d = 0; d < months * 30; d++) {
    if (r() < 0.3) continue; // Not every day.
    p.m += grow;
    for (let k = 0; k < 3; k++) {
      const now = MON + d * DAY + k * 6e5, x = next(s, now); steps.push(x.do); seen.add(x.do);
      if (x.do === 'round') s = days(s, p, d, 1, 1, r);
      else if (x.do === 'game') {
        const f = STATIONS.find((y) => y.id === x.foe)!, w = r(), e = expected(p.m, f.strength), score = w < e - 0.05 ? 1 : w < e + 0.05 ? 0.5 : 0;
        s = { ...s, live: { start: '', moves: ['e2e4'], side: 'white', times: [], foe: x.foe, rated: x.rated, seed: 1, helped: 0 } };
        s = finished(s, { score, end: 'mate', accuracy: null }, now);
        s = { ...s, games: s.games.map((g) => ({ ...g, looked: true })) };
      } else if (x.do === 'opening') { const l = openingLesson(s, x.id)!; for (const n of l.nodes) s = learned(s, n, true, now); s = did(s, 'opening', now); }
      else if (x.do === 'ending') { s = { ...s, endings: { ...s.endings, [x.id]: { slip: { due: d + 1e5, s: 9, d: 5, n: 1, lapses: 0, last: now }, done: 1 } } }; s = did(s, 'ending', now); }
      else if (x.do === 'classic') { s = did({ ...s, classics: { ...s.classics, [x.id]: { found: 3, of: 6 } } }, 'classic', now); }
    }
    s = trim(s, MON + d * DAY);
  }
  return { s, steps, seen };
}
describe('Über Monate', () => {
  it('kommt alles vor, Runden und Partien am meisten', () => {
    const { steps, seen } = career({ m: 1050, by: {} }, 950, 4, 5), n = (k: string): number => steps.filter((x) => x === k).length / steps.length;
    for (const k of ['round', 'game', 'opening', 'ending', 'classic']) expect(seen).toContain(k);
    expect(n('round')).toBeGreaterThan(0.3); expect(n('game')).toBeGreaterThan(0.2); expect(n('opening') + n('ending') + n('classic')).toBeGreaterThan(0.1); expect(n('opening') + n('ending') + n('classic')).toBeLessThan(0.35);
  });
  it('jeder Tag beginnt mit einer Runde', () => { const s: Save = { ...place(fresh()), done: [{ k: 'game', d: dayOf(MON) }] }; expect(next(s, MON + DAY).do).toBe('round'); });
  it('die Spielstärke findet die wahre und folgt ihr', () => {
    const off: number[] = [], gained: number[] = [];
    for (let i = 0; i < 12; i++) { const p: Person = { m: 1000, by: {} }, { s } = career(p, 950, 4, 20 + i, 2.5); off.push(s.rating.m - p.m); gained.push(s.rating.m - 1000); }
    const rms = Math.sqrt(off.reduce((a, b) => a + b * b, 0) / off.length);
    expect(rms).toBeLessThan(150);
    expect(gained.filter((x) => x > 60).length).toBeGreaterThanOrEqual(10);
  });
  it('wer besser wird, erreicht neue Stationen und öffnet Meisterpartien', () => { const a = career({ m: 900, by: {} }, 950, 1, 3), b = career({ m: 900, by: {} }, 950, 5, 3, 3); expect(openClassics(b.s)).toBeGreaterThan(openClassics(a.s)); });
  it('der Spielstand bleibt klein und kommt unverändert zurück', () => { const { s } = career({ m: 1200, by: {} }, 1300, 8, 4), t = JSON.stringify(s); expect(t.length).toBeLessThan(400_000); expect(read(t)).toEqual(s); });
});
describe('Spielstand', () => {
  it('Fremdes wird abgelehnt, Kaputtes einzeln ersetzt', () => {
    expect(read(null)).toBeNull(); expect(read('{')).toBeNull(); expect(read('{"format":"kilo"}')).toBeNull(); expect(read('[]')).toBeNull();
    const s = read(JSON.stringify({ format: 'amzug-spielstand', placed: 'x', rating: { m: 'a' }, cards: { 'm:1': { slip: 3 } }, games: [1, null], live: 7, days: 'x', ease: 'hart', entry: 'niemand' }))!;
    expect({ ...s, skill: 0 }).toEqual({ ...fresh(), skill: 0 });
  });
});
