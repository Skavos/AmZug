import { describe, expect, it } from 'vitest';
import { CAUSES, follow, HABIT, habits, longest, pickAim, PROOF, sum, TIRED, usual, type Cause, type Tally } from '../src/core/aim.ts';
import { rng, type Rng } from '../src/core/rng.ts';
import { fresh, read, type Game, type Save } from '../src/core/save.ts';
import { START } from '../src/core/chess.ts';

const tally = (own: number, slips: Tally['slips'], clean = 5): Tally => ({ own, slips, given: 0, taken: 0, clean });
const game = (t: Tally): Game => ({ start: START, moves: ['e2e4'], side: 'white', times: [], foe: 'karin', strength: 1000, rated: false, day: 1, score: 1, end: 'mate', loss: 4, looked: true, tally: t });
/** One game of somebody who makes each kind of mistake with these chances per move. */
const play = (per: Partial<Record<Cause, number>>, own: number, r: Rng): Tally => { const s: Tally['slips'] = {}; for (let i = 0; i < own; i++) for (const c of CAUSES) if (r() < (per[c] ?? 0)) s[c] = (s[c] ?? 0) + 1; return tally(own, s); };
const PLAIN: Partial<Record<Cause, number>> = { overlooked: 0.05, offered: 0.03, answer: 0.02, missed: 0.02, unguarded: 0.01, mate: 0.005 };
const season = (r: Rng, games: number, at: (i: number, s: Save) => Partial<Record<Cause, number>>): Save => { let s = fresh(); for (let i = 0; i < games; i++) { const t = play(at(i, s), 15 + Math.floor(r() * 25), r); s = { ...s, games: [...s.games, game(t)] }; s = { ...s, ...follow(s, t, i) }; } return s; };

describe('Vorsatz', () => {
  it('kommt erst, wenn genug bekannt ist, und meint den häufigsten Fehler', () => {
    expect(pickAim([], 1)).toBeNull(); expect(pickAim([game(tally(30, { overlooked: 9 }))], 1)).toBeNull(); expect(pickAim([game(tally(80, { overlooked: 2, offered: 2 }))], 1)).toBeNull();
    expect(pickAim([game(tally(80, { overlooked: 5, offered: 3, other: 9 }))], 1)!.cause).toBe('overlooked'); expect(pickAim([game(tally(80, { overlooked: 5, offered: 3 }))], 1, 'overlooked')!.cause).toBe('offered');
  });
  it('trifft bei simulierten Spielern den wirklich häufigsten oder den zweiten', () => { let hit = 0; for (let i = 0; i < 100; i++) { const s = season(rng(i), 8, () => PLAIN); if (s.aim && ['overlooked', 'offered'].includes(s.aim.cause)) hit++; } expect(hit).toBeGreaterThan(72); });
  it('sagt selten „geschafft“, wenn sich nichts geändert hat', () => { let luck = 0; for (let i = 0; i < 300; i++) if (season(rng(1000 + i), 8 + 9, () => PLAIN).reached.length) luck++; expect(luck / 300).toBeLessThan(0.12); });
  it('merkt es, wenn jemand den Fehler wirklich seltener macht', () => {
    let done = 0; for (let i = 0; i < 200; i++) { let worked: Cause | null = null; const s = season(rng(2000 + i), 20, (_, s) => { worked ??= s.aim?.cause ?? null; return worked ? { ...PLAIN, [worked]: PLAIN[worked]! * 0.15 } : PLAIN; }); if (s.reached.some((x) => x.cause === worked)) done++; }
    expect(done / 200).toBeGreaterThan(0.7);
  });
  it('bleibt lange genug, um etwas zu sagen, und wird irgendwann neu gewählt', () => {
    const aim = { cause: 'overlooked' as const, day: 1, before: 0.05, own: 0, slips: 0 }, s = { ...fresh(), aim, games: [game(tally(100, { offered: 9 }))] };
    expect(follow(s, tally(PROOF - 1, {}), 2).aim!.cause).toBe('overlooked'); expect(follow(s, tally(PROOF + 45, {}), 2)).toMatchObject({ aim: { cause: 'offered' }, reached: [{ cause: 'overlooked', after: 0 }] });
    expect(follow(s, tally(TIRED, { overlooked: 13 }), 2)).toMatchObject({ aim: { cause: 'offered', own: 0 }, reached: [] }); expect(follow(s, undefined, 2).aim).toEqual(aim);
  });
  it('jeder Fehler hat einen eigenen Namen und einen Plan als Wenn und Dann', () => { const all = Object.values(HABIT); expect(new Set(all.map((x) => x.name)).size).toBe(CAUSES.length); expect(new Set(all.map((x) => x.plan)).size).toBe(CAUSES.length); for (const x of all) expect(x.plan).toMatch(/^Wenn (ich|der Gegner) .+, (schaue|suche) ich\b.+\.$/); });
});
describe('Bilanz', () => {
  it('vergleicht nur mit genug eigenen Partien und für gleich viele Züge', () => { const g = [game(tally(40, { offered: 4 })), game(tally(20, { missed: 2 })), game(tally(40, { mate: 4 }))]; expect(usual(g.slice(0, 2), 20)).toBeNull(); expect(usual(g, 20)).toBeCloseTo(2); expect(usual(g, 40, (t) => t.slips.mate ?? 0)).toBeCloseTo(1.6); });
  it('zeigt früher und jetzt', () => { const old = Array.from({ length: 5 }, () => game(tally(40, { offered: 4 }))), late = Array.from({ length: 4 }, () => game(tally(40, { offered: 1 }))); expect(habits([...old, ...late])[0]).toEqual({ cause: 'offered', now: 1, was: 4 }); expect(habits(late.slice(0, 1))).toEqual([]); expect(longest([game(tally(9, {}, 7)), game(tally(9, {}, 3))])).toBe(7); expect(sum(tally(1, { mate: 2, other: 1 }))).toBe(3); });
  it('kaputte Daten fallen heraus, der Rest bleibt', () => { const s = { ...fresh(), aim: { cause: 'quatsch' }, reached: [{ cause: 'mate', day: 1, before: 1, after: 0 }, 7], games: [{ ...game(tally(5, {})), tally: { own: 'x' } }] }, x = read(JSON.stringify(s))!; expect(x.aim).toBeNull(); expect(x.reached).toHaveLength(1); expect(x.games).toHaveLength(1); expect(x.games[0]!.tally).toBeUndefined(); });
});
