import { describe, expect, it } from 'vitest';
import { dayOf } from '../src/core/memory.ts';
import { CHOICES, example, EXAMPLE, gameNext, kindNext, lostInRow, makeFocus, moods, next, place, practiceStrength, ROUND, weak } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, kindOf, type Game, type Own, type Save } from '../src/core/save.ts';
import { chance, newSkill, strengthIn } from '../src/core/skill.ts';
import { NAME, type Motif } from '../src/core/why.ts';
import { DAY, MON, type Person } from './helpers.ts';
import { big, days, start } from './people.ts';

const game = (x: Partial<Game> = {}): Game => ({ start: '', moves: ['e2e4'], side: 'white', times: [], foe: 'karin', strength: 1000, rated: false, day: dayOf(MON), score: 1, end: 'mate', loss: 4, looked: true, ...x });
const placed = (m = 1000): Save => place({ ...fresh(), skill: newSkill(m) });
const own = (motif: Motif): Own => ({ fen: '', last: null, played: '', better: '', good: [], why: '', gain: '', motif, level: 1000, day: dayOf(MON), foe: 'karin' });

describe('Schwachstellen', () => {
  it('werden erst genannt, wenn genug bekannt ist', () => { expect(weak(fresh(), MON)).toEqual([]); expect(weak({ ...fresh(), skill: { ...newSkill(1000), by: { fork: { m: -50, v: 1, n: 9, right: 1 } } } }, MON)).toEqual([]); });
  it('sind die wirklichen: nach drei Wochen steht die schlechteste fast immer dabei', () => {
    let hit = 0;
    for (let i = 0; i < 20; i++) { const r = rng(300 + i), p: Person = { m: 1150, by: { pin: -260 } }; if (weak(days(start(p, 950, r), p, 0, 21, 2, r), MON + 21 * DAY).includes('pin')) hit++; }
    expect(hit).toBeGreaterThanOrEqual(17);
  });
  it('eigene Fehler aus Partien zählen mit, alte nicht mehr', () => {
    const by = Object.fromEntries((['fork', 'pin', 'free', 'mate'] as Motif[]).map((k) => [k, { m: 0, v: 900, n: 20, right: 15 }])), s: Save = { ...fresh(), skill: { ...newSkill(1000), by } }, slip = { due: 0, s: 1, d: 5, n: 1, lapses: 0, last: MON };
    const t: Save = { ...s, cards: { 'm:1': { slip, own: own('mate') }, 'm:2': { slip, own: own('mate') } } };
    expect(weak(t, MON, 1)).toEqual(['mate']); expect(weak({ ...t, skill: { ...t.skill, by: { ...by, fork: { m: -5, v: 900, n: 20, right: 14 } } } }, MON + 90 * DAY, 1)).toEqual(['fork']);
  });
  it('eine Runde dazu hat acht Aufgaben, drei Viertel vom Motiv, ein Viertel andere', () => {
    for (let i = 0; i < 30; i++) for (const m of [['pin'], ['pin', 'skewer']] as Motif[][]) {
      const x = makeFocus(placed(700 + i * 40), big, m, MON, rng(i)), hit = x.filter((t) => t.k === 'task' && m.includes(t.task.motif!)).length;
      expect(x).toHaveLength(ROUND); expect(new Set(x.map((t) => t.id)).size).toBe(ROUND); expect(hit).toBe(6);
      if (m.length > 1) for (const k of m) expect(x.filter((t) => t.k === 'task' && t.task.motif === k).length).toBe(3);
    }
  });
  it('bei vielen Motiven kommt jedes einmal dran, und die Reihenfolge verrät nichts', () => {
    const six: Motif[] = ['fork', 'pin', 'skewer', 'discovered', 'trapped', 'free'], firsts = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const x = makeFocus(placed(1000), big, six, MON, rng(i)), of = x.flatMap((t, k) => (k % 4 === 2 || t.k !== 'task' ? [] : [t.task.motif])); firsts.add(of[0]!);
      expect(new Set(of).size).toBe(6);
    }
    expect(firsts.size).toBeGreaterThan(3);
    const all = CHOICES.flat(); expect(new Set(all).size).toBe(Object.keys(NAME).length); expect(all.length).toBe(Object.keys(NAME).length);
    expect(makeFocus(placed(1000), big, all, MON, rng(1))).toHaveLength(ROUND);
    // Both kinds of mate stand on one tile and take one turn together.
    const mates = makeFocus(placed(1000), big, ['mate', 'smothered', 'pin'], MON, rng(2)).filter((t) => t.k === 'task' && t.task.motif === 'pin').length; expect(mates).toBe(3);
  });
  it('die Schwierigkeit gilt für diese acht: locker leichter, fordernd schwerer', () => {
    const of = (ease: Save['ease']): number => { let sum = 0, n = 0; for (let i = 0; i < 12; i++) for (const t of makeFocus({ ...placed(1100), ease }, big, ['fork', 'pin'], MON, rng(i))) if (t.k === 'task') { sum += chance(newSkill(1100), t.task); n++; } return sum / n; };
    expect(of('locker')).toBeCloseTo(0.85, 1); expect(of('normal')).toBeCloseTo(0.75, 1); expect(of('fordernd')).toBeCloseTo(0.65, 1); expect(of('locker')).toBeGreaterThan(of('normal') + 0.05); expect(of('normal')).toBeGreaterThan(of('fordernd') + 0.05);
  });
  it('wer sie übt, wird dort schneller besser als mit gemischten Runden, und die App merkt es', () => {
    // Somebody who learns from every task of a motif. This says how the app reacts, not how fast people learn.
    const grow = (focus: boolean): number => {
      let sum = 0;
      for (let i = 0; i < 8; i++) {
        const r = rng(500 + i), p: Person = { m: 1100, by: { pin: -220 } }; let s = days(start(p, 950, r), p, 0, 10, 2, r); const before = strengthIn(s.skill, 'pin');
        for (let d = 10; d < 24; d++) s = days(s, p, d, 1, 1, r, (it) => { if (it.k === 'task' && it.task.motif === 'pin') p.by.pin = Math.min(0, p.by.pin! + 7); }, focus ? ['pin'] : undefined);
        sum += strengthIn(s.skill, 'pin') - before;
      }
      return sum / 8;
    };
    const a = grow(true), b = grow(false);
    expect(a).toBeGreaterThan(b + 30);
  });
  it('ein Beispiel gibt es nur für Schwächere', () => {
    const low = example(placed(900), big, ['pin'], rng(1)); expect(low?.task.motif).toBe('pin'); expect(low?.task.kind).toBe('chance');
    expect(example(placed(EXAMPLE + 200), big, ['pin'], rng(1))).toBeNull();
  });
});

describe('Drei Arten von Partien', () => {
  it('wechseln sich ab, die erste ist eine Übungspartie', () => {
    let s = placed(); const seen = [];
    for (let i = 0; i < 7; i++) { const g = gameNext(s, MON); seen.push(g.kind); s = { ...s, games: [...s.games, game({ foe: g.foe, rated: g.kind === 'rated', ...(g.kind === 'short' ? { short: { scene: 'x', from: 50, to: 50 } } : {}) })] }; }
    expect(seen).toEqual(['practice', 'rated', 'short', 'practice', 'rated', 'short', 'practice']); expect(kindNext(s)).toBe('rated'); expect(kindOf(s.games[2]!)).toBe('short');
  });
  it('wer klare Vorteile nicht gewinnt, bekommt öfter welche zum Behalten', () => {
    const s = placed(), g = (score: number): Game => game({ score, high: 85, low: 40 });
    expect(moods({ ...s, games: [g(0), g(0.5), g(0)] }).vorn).toBeGreaterThan(moods({ ...s, games: [g(1), g(1), g(1)] }).vorn * 2);
  });
  it('nach zwei Niederlagen wird der Übungsgegner leichter, nach einer nicht, nach einem Sieg ist das vorbei', () => {
    const s: Save = { ...placed(), practice: { m: 1000, sd: 100, n: 50 } }, a = (...x: number[]): number => practiceStrength({ ...s, games: x.map((score) => game({ score })) });
    expect(a(1, 0)).toBe(a(1)); expect(a(1, 0, 0)).toBeLessThan(a(1)); expect(a(1, 0, 0, 0)).toBeLessThan(a(1, 0, 0)); expect(a(0, 0, 0, 0, 0, 0, 0)).toBeGreaterThanOrEqual(a(1) - 180); expect(a(0, 0, 0, 1)).toBe(a(1));
    expect(lostInRow({ ...s, games: [game({ score: 0 }), game({ score: 0.5 }), game({ score: 0 })] })).toBe(1);
  });
});
it('jede vierte Runde ist für Schwachstellen, aber nur wenn welche bekannt sind', () => {
  const by = Object.fromEntries((['fork', 'pin', 'free'] as Motif[]).map((k, i) => [k, { m: -i * 30, v: 900, n: 20, right: 12 }])), d = dayOf(MON) - 1, three: Save['done'] = [{ k: 'round', d }, { k: 'round', d }, { k: 'round', d }];
  const s: Save = { ...placed(), done: three };
  expect(next(s, MON).do).toBe('round');
  const t: Save = { ...s, skill: { ...s.skill, by } };
  expect(next(t, MON)).toEqual({ do: 'focus', motifs: ['free', 'pin'] });
  expect(next({ ...t, done: [...three, { k: 'focus', d }] }, MON).do).toBe('round');
});
