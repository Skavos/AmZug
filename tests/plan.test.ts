import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/core/foes.ts';
import { dayOf } from '../src/core/memory.ts';
import { DUE_MOST, due, foeFor, LEVELS, makeRound, place, PLACING, ROUND, solved, TARGET, type Item } from '../src/core/plan.ts';
import { expected } from '../src/core/rating.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, read, type Save } from '../src/core/save.ts';
import { chance, increased, newSkill, strengthIn } from '../src/core/skill.ts';
import { bank, DAY, MON, type Person } from './helpers.ts';
import { big, days, PEOPLE, start } from './people.ts';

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
  it('Chancen und Fallen passen beide, auch wenn jemand das eine viel besser kann oder Fallen falsch eingeschätzt sind', () => {
    for (const traps of [-350, 350]) {
      const p: Person = { m: 1200, by: {}, traps }, hit = { chance: [0, 0], trap: [0, 0] }; let off = 0;
      for (let i = 0; i < 12; i++) { const r = rng(70 + i); let s = days(start(p, 950, r), p, 0, 12, 2, r); s = days(s, p, 12, 14, 2, r, (it, ok) => { if (it.k === 'task' && !it.back) { hit[it.task.kind][0]!++; hit[it.task.kind][1]! += +ok; } }); off += (s.skill.all.m - p.m) / 12; }
      for (const k of ['chance', 'trap'] as const) { expect(hit[k][0]!).toBeGreaterThan(100); expect(Math.abs(hit[k][1]! / hit[k][0]! - TARGET.normal), `${k} ${traps}`).toBeLessThan(0.09); }
      expect(Math.abs(off), String(traps)).toBeLessThan(70);
    }
  });
  it('häufige Motive kommen öfter, seltene kommen trotzdem', () => {
    const b = bank(), n: Record<string, number> = {}, r = rng(1), s = { ...fresh(), skill: newSkill(1200, 80) };
    for (let i = 0; i < 1200; i++) { const t = b.pick(s.skill, {}, { target: 0.75, kind: 'chance' }, r)!; n[t.motif ?? 'none'] = (n[t.motif ?? 'none'] ?? 0) + 1; }
    expect(n.free!).toBeGreaterThan(n.pin! * 2); for (const k of ['fork', 'pin', 'skewer', 'discovered', 'double', 'smothered', 'backRank', 'guardGone', 'offer', 'trapped', 'promotes']) expect(n[k] ?? 0, k).toBeGreaterThan(8);
    expect(Math.max(...Object.values(n)) / 1200).toBeLessThan(0.4);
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
  it('kein Platz in der Runde verrät, ob eine Falle kommt', () => {
    const b = bank(), player = { ...fresh(), skill: newSkill(1250, 120) }, random = rng(5);
    const patterns = Array.from({ length: 24 }, () => makeRound(player, b, MON, random).map((x) => x.k === 'task' && x.task.kind));
    for (let i = 0; i < ROUND; i++) expect(new Set(patterns.map((row) => row[i]))).toEqual(new Set(['chance', 'trap']));
  });
  it('haben immer acht Aufgaben, nie eine doppelt', () => { for (const x of rounds) { expect(x).toHaveLength(ROUND); expect(new Set(x.map((i) => i.id)).size).toBe(ROUND); } });
  it('bestehen mindestens zur Hälfte aus Neuem, Neues kommt nie ein zweites Mal als neu', () => {
    const all = rounds.flat().filter((i) => !i.back).map((i) => i.id);
    expect(new Set(all).size).toBe(all.length);
    for (const x of rounds) expect(x.filter((i) => i.back).length).toBeLessThanOrEqual(DUE_MOST);
  });
  it('beginnen und enden mit etwas Neuem, bringen dasselbe Motiv fast nie zweimal nacheinander', () => {
    let same = 0, n = 0; for (const x of rounds) { expect(x[0]!.back).toBe(false); expect(x.at(-1)!.back).toBe(false); }
    for (let k = 0; k < 8; k++) {
      const r = rng(30 + k); let q = start(p, 950, r);
      for (let d = 0; d < 10; d++) { const x = makeRound(q, big, now(d), r), m = x.map((i) => (i.k === 'task' ? i.task.motif ?? 'none' : i.id)), most = Math.max(...m.map((y) => m.filter((z) => z === y).length)); for (let i = 1; i < m.length; i++) { n++; if (m[i] === m[i - 1]) same++; } same -= Math.max(0, most * 2 - m.length - 1); q = days(q, p, d, 1, 2, r); }
    }
    // Apart from rounds that are mostly one motif, because its mistakes all come back that day.
    expect(same / n).toBeLessThan(0.04);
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

describe('Spielstand', () => {
  it('Fremdes wird abgelehnt, Kaputtes einzeln ersetzt', () => {
    expect(read(null)).toBeNull(); expect(read('{')).toBeNull(); expect(read('{"format":"kilo"}')).toBeNull(); expect(read('[]')).toBeNull();
    const s = read(JSON.stringify({ format: 'amzug-spielstand', placed: 'x', rating: { m: 'a' }, cards: { 'm:1': { slip: 3 } }, games: [1, null], live: 7, days: 'x', ease: 'hart', entry: 'niemand' }))!;
    expect({ ...s, skill: 0 }).toEqual({ ...fresh(), skill: 0 });
  });
});

describe('Schätzung nach der Runde', () => {
  const withFork = (m: number, right: number) => ({ ...newSkill(m, 30), by: { fork: { m: 0, v: 3000, n: 7, right } } });
  it('kein Zuwachs durch andere Motive oder unveränderte gerundete Werte', () => {
    expect(increased(withFork(900, 2), withFork(1050, 2), 'fork', 900)).toBeNull();
    expect(increased(withFork(2050, 2), withFork(2070, 3), 'fork', 600)).toBeNull();
    const higher = increased(withFork(900, 2), withFork(1050, 3), 'fork', 900);
    expect(higher?.was).toBe(50);
    expect(higher?.is).toBeGreaterThan(50);
  });
});

it('liest gültige Teile neben defekten Motiven, Tageswerten und Einträgen', () => {
  const skill = { ...newSkill(1150), by: { fork: null, pin: { m: 40, v: 50, right: 3, n: 6 } }, traps: { v: -1, m: 0 } };
  const s = read(JSON.stringify({ ...place(fresh()), skill, days: [null, { d: 12, r: 1110 }], done: [null, { d: 12, k: 'game' }], placement: [true] }))!;
  expect(s.skill.by).toEqual({ pin: skill.by.pin });
  expect(s.skill.traps).toBeUndefined();
  expect(s.skill.all).toEqual(skill.all);
  expect(s.days).toEqual([{ d: 12, r: 1110 }]);
  expect(s.done).toEqual([{ d: 12, k: 'game' }]);
  expect(s.placement).toBeUndefined();
});
