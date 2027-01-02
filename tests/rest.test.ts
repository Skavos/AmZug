import { beforeAll, describe, expect, it } from 'vitest';
import type { Bank } from '../src/core/bank.ts';
import { did, due, itemsOf, leftOf, makeFocus, makeRound, next, nextAfter, place, solved, waiting, type Item } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, read, type Save } from '../src/core/save.ts';
import { newSkill } from '../src/core/skill.ts';
import { heading } from '../src/ui/words.ts';
import { bank, DAY, MON } from './helpers.ts';

/** Eight tasks that were left in the middle go on where they stopped, also after the app was closed. */
describe('Angefangene Aufgaben', () => {
  let b: Bank; beforeAll(() => { b = bank(); });
  const H = 36e5, start = (): Save => place({ ...fresh(), skill: newSkill(1000) });
  /** As the page does it: every answer is stored at once, together with what is left. */
  const upTo = (s: Save, items: Item[], marks: boolean[], motifs: ('fork')[] | null = null, now = MON): Save => {
    let q = s; const before = s.skill;
    marks.forEach((right, i) => { q = { ...solved(q, items[i]!, { right, helped: false, seconds: 9 } as never, now), paused: { at: now, ease: s.ease, motifs, items: leftOf(items), marks: marks.slice(0, i + 1), other: [], before } }; });
    return q;
  };
  const closed = (s: Save): Save => read(JSON.stringify(s))!;
  /** Somebody with own mistakes and tasks from earlier, so a round has every kind of item in it. */
  const older = (): Save => { let s = start(); for (let k = 0; k < 4; k++) { const items = makeRound(s, b, MON - (6 - k) * DAY, rng(k)); items.forEach((it, i) => { s = solved(s, it, { right: i % 3 !== 0, helped: false, seconds: 9 } as never, MON - (6 - k) * DAY); }); } return s; };

  it('dieselben acht kommen wieder, auch alte und aus der Liste der eigenen', () => {
    let old = 0;
    for (let seed = 0; seed < 12; seed++) {
      const s = seed % 2 ? older() : start(), items = makeRound(s, b, MON, rng(seed)); old += items.filter((x) => x.back).length;
      for (let n = 1; n < items.length; n++) {
        const q = closed(upTo(s, items, Array.from({ length: n }, (_, i) => i % 2 === 0))), run = waiting(q, MON + H)!;
        expect(run.marks.length).toBe(n); expect(itemsOf(q, b, run)).toEqual(JSON.parse(JSON.stringify(items)));
      }
    }
    expect(old).toBeGreaterThan(3);
  });
  it('der Start bietet genau das an, sagt wie viele noch fehlen, und danach geht es wie sonst weiter', () => {
    const s = start(), items = makeRound(s, b, MON, rng(1)), q = closed(upTo(s, items, [true, false, true]));
    expect(next(q, MON + H)).toEqual({ do: 'rest' }); expect(heading(q, { do: 'rest' }, MON + H)).toEqual({ title: 'Aufgaben', about: 'Noch 5 von 8.', key: 'Fortsetzen' });
    const last = closed(upTo(s, items, [true, false, true, true, true, true, true])); expect(heading(last, { do: 'rest' }, MON + H).about).toBe('Die letzte von 8.');
    const { paused: _, ...rest } = q; expect(nextAfter(q, { do: 'rest' }, MON + H)).toEqual(next(did(rest, 'round', MON + H), MON + H));
  });
  it('gewählte Motive bleiben gewählt', () => {
    const s = start(), items = makeFocus(s, b, ['fork'], MON, rng(3)), q = closed(upTo(s, items, [true, true], ['fork']));
    expect(waiting(q, MON + H)!.motifs).toEqual(['fork']); expect(itemsOf(q, b, q.paused!)).toEqual(JSON.parse(JSON.stringify(items))); expect(heading(q, { do: 'rest' }, MON + H)).toMatchObject({ title: 'Motive', about: 'Noch 6 von 8, Gabel.' });
  });
  it('eine laufende Partie geht vor, am nächsten Tag kommen neue Aufgaben', () => {
    const s = start(), q = upTo(s, makeRound(s, b, MON, rng(4)), [true]);
    expect(next({ ...q, live: { foe: 'karin' } as never }, MON + H)).toEqual({ do: 'resume' });
    expect(waiting(q, MON + DAY)).toBeNull(); expect(next(q, MON + DAY).do).not.toBe('rest');
  });
  it('jede Antwort zählt einmal: liegen lassen ändert nichts am Gelernten', () => {
    const s = older(), items = makeRound(s, b, MON, rng(5)), marks = items.map((_, i) => i !== 2);
    let through: Save = s; items.forEach((it, i) => { through = solved(through, it, { right: marks[i]!, helped: false, seconds: 9 } as never, MON); });
    let q = closed(upTo(s, items, marks.slice(0, 4))); const left = itemsOf(q, b, q.paused!)!; left.slice(4).forEach((it, i) => { q = solved(q, it, { right: marks[i + 4]!, helped: false, seconds: 9 } as never, MON); });
    const { paused: _, ...rest } = q; expect(rest).toEqual(closed(through)); expect(due(rest, MON + 3 * DAY)).toEqual(due(through, MON + 3 * DAY));
  });
  it('fehlt eine der Aufgaben, kommen neue', () => {
    const s = older(), items = makeRound(s, b, MON, rng(6)), q = upTo(s, items, [true]), run = q.paused!;
    expect(itemsOf(q, b, { ...run, items: run.items.map((x, i) => (i === 3 ? { ...x, task: 'kaputt' } : x)).map((x, i) => (i === 3 ? { ...x, id: 't:gibtesnicht' } : x)) })).toBeNull();
    expect(itemsOf(q, b, { ...run, items: [...run.items.slice(0, 7), { id: 'm:weg', back: true }] })).toBeNull();
  });
  it('was daran nicht stimmt, fällt weg, und nur das', () => {
    const s = start(), q = upTo(s, makeRound(s, b, MON, rng(7)), [true, false]), run = q.paused!, { paused: _, ...rest } = q;
    const odd: unknown[] = [null, 1, 'x', [], {}, { ...run, at: 'heute' }, { ...run, ease: 'egal' }, { ...run, marks: [] }, { ...run, marks: run.items.map(() => true) }, { ...run, marks: [1] }, { ...run, items: [{ id: 3, back: true }, {}, {}] }, { ...run, items: 'x' }, { ...run, motifs: ['gibtesnicht'] }, { ...run, before: {} }, { ...run, other: ['x'] }, { ...run, items: Array(50).fill(run.items[0]) }];
    for (const paused of odd) expect(read(JSON.stringify({ ...rest, paused })), JSON.stringify(paused)?.slice(0, 60)).toEqual(closed(rest as Save));
    expect(closed(q).paused).toEqual(JSON.parse(JSON.stringify(run)));
  });
  it('alte Sicherungen kennen das nicht und bleiben lesbar', () => { const old = JSON.stringify(older()); expect(old).not.toContain('paused'); expect(read(old)).not.toHaveProperty('paused'); expect(next(read(old)!, MON).do).not.toBe('rest'); });
});
