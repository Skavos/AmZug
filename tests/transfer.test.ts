import { describe, expect, it } from 'vitest';
import { Bank } from '../src/core/bank.ts';
import { after, keyOf, read as position } from '../src/core/chess.ts';
import { dayOf } from '../src/core/memory.ts';
import { DUE_MOST, keep, makeRound, solved, TARGET, type Item, type Try } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, read, trim, type Own, type Save } from '../src/core/save.ts';
import { chance, newSkill } from '../src/core/skill.ts';
import type { Task } from '../src/core/tasks.ts';
import { bank, DAY, MON } from './helpers.ts';

const pool = bank(), sample = pool.all.find(t => t.kind === 'chance' && t.motif === 'fork' && t.level >= 700)!;
const own: Own = { fen: sample.fen, last: sample.line[0]!, good: [sample.line[1]!], played: '', better: sample.line[1]!, motif: 'fork', day: dayOf(MON), foe: 'karin', level: 900, gain: '', why: '' };
const source = 'm:' + keyOf(after(position(own.fen), own.last!));
const start = keep(fresh(), own, MON);
const ok = { right: true, helped: false, seconds: 12 }, hint = { ...ok, helped: true }, miss = { ...ok, right: false };
const round = (s: Save, day: number, seed = 12, b = pool): Item[] => makeRound(s, b, MON + day * DAY, rng(seed));
const linked = (x: Item): x is Extract<Item, { k: 'task' }> & { transfer: string } => x.k === 'task' && !!x.transfer;
const repeat = (how: Try = ok) => solved(start, round(start, 1).find(x => x.id === source)!, how, MON + DAY);
const save = (s: Save, day: number): Save => read(JSON.stringify(trim(s, MON + day * DAY)))!;
const key = (t: Task): string => keyOf(after(position(t.fen), t.line[0]!));

describe('Aus eigenen Partien lernen', () => {
  it('erst die eigene Stellung ohne Hilfe lösen, dann mit Abstand eine neue', () => {
    expect(round(start, 1).some(linked)).toBe(false);
    for (const t of [hint, miss]) expect(round(repeat(t), 4).some(linked)).toBe(false);
    const s = save(repeat(), 1);
    expect(round(s, 2).some(linked)).toBe(false);
    const items = round(s, 3), next = items.filter(linked);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ transfer: source, back: false, task: { kind: 'chance', motif: 'fork' } });
    expect('m:' + key(next[0]!.task)).not.toBe(source);
    expect(s.seen).toEqual({}); // Preview and leaving before an answer consume nothing.
  });

  it('nach einer neuen Gabel später eine gegnerische verhindern, dann ist die Folge zu Ende', () => {
    const s = repeat(), x = round(s, 3).find(linked)!;
    const a = save(solved(s, x, ok, MON + 3 * DAY), 3);
    expect(a.cards[source]!.slip).toEqual(s.cards[source]!.slip);
    expect(a.rating).toEqual(s.rating);
    expect(a.skill.by.fork!.n).toBe(1);
    expect(round(a, 5).some(linked)).toBe(false);
    // With this pace FSRS wants the original position again on day six.
    const collision = round(a, 6);
    expect(collision.some(linked)).toBe(false);
    const recalled = solved(a, collision.find(z => z.id === source)!, ok, MON + 6 * DAY);
    expect(round(recalled, 7).some(linked)).toBe(false);
    const trap = round(recalled, 8).find(linked)!;
    expect(trap.task).toMatchObject({ kind: 'trap', motif: 'fork' });
    const b = save(solved(recalled, trap, ok, MON + 8 * DAY), 8);
    expect(round(b, 12).some(linked)).toBe(false);
    expect(b.skill.by.fork!.n).toBe(2);
    expect(b.rating).toEqual(s.rating);
  });

  it('Fehler, Tipp und andere gute Züge belegen das Motiv nicht', () => {
    const s = repeat({ ...ok, seconds: 2 }), x = round(s, 3).find(linked)!;
    for (const t of [hint, miss, { ...ok, alternative: true }]) {
      const a = solved(s, x, t, MON + 3 * DAY);
      if (t.helped || !t.right) expect(a.cards[x.id]!.slip.due).toBe(dayOf(MON) + 4);
      expect(round(a, 4).some(linked)).toBe(false);
      const b = a.cards[x.id] ? solved(a, round(a, 4).find(z => z.id === x.id)!, ok, MON + 4 * DAY) : a;
      const y = round(b, 6).find(linked)!;
      expect(y.task.kind).toBe('chance');
      expect(y.id).not.toBe(x.id);
    }
  });

  it('ohne passende Aufgabe bleibt die Runde normal, auch bei gleicher Stellung mit anderer Kennung', () => {
    const other = pool.all.filter(t => t.motif !== 'fork').slice(0, 40);
    const b = new Bank([...other, { ...sample, id: 'anderer-name', level: 750 }, { ...sample, id: 'schwer', level: 2500 }, pool.get('183ypj')!]);
    const items = round(repeat(), 3, 5, b);
    expect(items).toHaveLength(8);
    expect(items.some(linked)).toBe(false);
    const fast = repeat({ ...ok, seconds: 2 });
    const a = solved(fast, round(fast, 3).find(linked)!, ok, MON + 3 * DAY);
    expect(round(a, 6).find(linked)?.task.kind).toBe('trap');
    expect(round(a, 6, 8, new Bank(pool.all.filter(t => t.kind === 'chance'))).some(linked)).toBe(false);
  });

  it('acht verschiedene Aufgaben, wechselnder Platz und passende Schwierigkeit bei drei Spielstärken', () => {
    const slots = new Set<number>();
    for (const m of [650, 1050, 1700]) for (const ease of ['locker', 'normal', 'fordernd'] as const) {
      const s = { ...repeat(), ease, skill: newSkill(m, 100) };
      for (let seed = 0; seed < 8; seed++) {
        const items = round(s, 3, seed), xs = items.filter(linked);
        expect(new Set(items.map(x => x.id)).size).toBe(8);
        expect(xs).toHaveLength(1);
        slots.add(items.indexOf(xs[0]!));
        expect(Math.abs(chance(s.skill, xs[0]!.task) - TARGET[ease])).toBeLessThanOrEqual(0.16);
      }
    }
    expect(slots.size).toBeGreaterThan(3);
    expect([...slots].every(i => i > 0 && i < 7)).toBe(true);
  });

  it('auch wenn die eigene Stellung selbst nicht mehr wiederkommt, geht es mit dem Motiv weiter', () => {
    // Found twice, so it is done with. What was learned from it still has to work elsewhere.
    const once = repeat(), day = once.cards[source]!.slip.due - dayOf(MON), twice = solved(once, { k: 'own', id: source, own, back: true }, ok, MON + day * DAY);
    const later = round(twice, day + 40); expect(later.some((x) => x.id === source)).toBe(false); expect(later.filter(linked)).toHaveLength(1);
  });
  it('mehrere eigene Fehler verdrängen keine fällige Aufgabe', () => {
    const s = repeat(), x = s.cards[source]!;
    const pending = { ...x, own: { ...own, motif: 'mate' as const } };
    const due = pool.all.filter(t => t.motif === 'pin').slice(0, DUE_MOST);
    const cards: Save['cards'] = { ...s.cards, 'm:other': pending };
    for (const t of due) cards[`t:${t.id}`] = { slip: { ...x.slip, n: 1, lapses: 0, due: dayOf(MON) + 2 } };
    const items = round({ ...s, cards }, 3);
    expect(items.filter(linked)).toHaveLength(1);
    expect(items).toHaveLength(8);
    expect(items.filter(x => x.back).map(x => x.id).sort()).toEqual(due.map(t => `t:${t.id}`).sort());
  });

  it('keine zweite Verwendung einer schon gezeigten Stellung, auch nach 45 Tagen', () => {
    const s = repeat();
    const seen = Object.fromEntries(pool.all.filter(t => t.motif === 'fork').map(t => [t.id, dayOf(MON) - 100]));
    const items = round({ ...s, seen }, 3);
    expect(items).toHaveLength(8);
    expect(items.some(linked)).toBe(false);
  });

  it('ein alter Fehler ohne bekanntes Motiv ändert die Mischung nicht', () => {
    const s = keep(fresh(), { ...own, motif: null }, MON);
    const a = solved(s, round(s, 1).find(x => x.id === source)!, ok, MON + DAY);
    expect(a.cards[source]!.transfer).toBeUndefined();
    expect(round(a, 3).map(x => x.id)).toEqual(round(fresh(), 3).map(x => x.id));
  });

  it('eine seltene leichte Falle darf den schweren Platz übernehmen, eine zu schwere bleibt draußen', () => {
    const fast = repeat({ ...ok, seconds: 2 });
    const trained = solved(fast, round(fast, 3).find(linked)!, ok, MON + 3 * DAY);
    const s = { ...trained, skill: newSkill(720, 100) };
    const fillers = pool.all.filter(t => t.kind === 'chance' && t.motif !== 'fork' && t.level >= 440 && t.level < 540);
    const trap = pool.get('183ypj')!;
    expect(chance(s.skill, trap)).toBeGreaterThan(0.5);
    expect(chance(s.skill, trap)).toBeLessThan(0.59);
    const standard = round({ ...s, cards: {} }, 6, 12, new Bank(fillers));
    const withTrap = round(s, 6, 12, new Bank([...fillers, trap]));
    expect(withTrap.find(linked)?.task.id).toBe(trap.id);
    const tooHard = new Bank([...fillers, { ...trap, level: 800 }]);
    expect(round(s, 6, 12, tooHard).some(linked)).toBe(false);
    expect(withTrap[0]!.id).toBe(standard[0]!.id);
    expect(withTrap.at(-1)!.id).toBe(standard.at(-1)!.id);
  });

  it('alte Sicherungen bleiben lesbar, beschädigte Zusatzdaten lassen die eigene Aufgabe intakt', () => {
    expect(save(start, 0)).toEqual(start);
    const s = repeat(), old = s.cards[source]!;
    const restored = read(JSON.stringify({ ...s, cards: { [source]: { ...old, transfer: { step: 'fork', due: 'x' } } } }))!;
    expect(restored.cards[source]!.transfer).toBeUndefined();
    expect(restored.cards[source]!.own).toEqual(own);
    expect(restored.cards[source]!.slip).toEqual(old.slip);
  });
});
