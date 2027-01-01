import { Chess as Other, type Square } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Maia } from '../src/core/net.ts';
import { after, fenOf, keyOf, read, START, type Chess } from '../src/core/chess.ts';
import { slip } from '../src/core/judge.ts';
import { mindOf } from '../src/core/player.ts';
import { evaluate, positions, review, type Play, type Review } from '../src/core/review.ts';
import { rng } from '../src/core/rng.ts';
import { reproach } from '../src/core/judge.ts';
import { win } from '../src/core/win.ts';
import type { Line } from '../src/core/engines.ts';
import { both, maia, Stock } from '../tools/engines.ts';
import { game, HAVE } from '../tools/matches.ts';

/** Whole games of people of different strengths, evaluated as the app does it. A second set of rules and a deeper search look over its shoulder. */
describe('Der Rückblick sagt die Wahrheit', () => {
  const sf = [0, 1, 2].map(() => new Stock({ Hash: 32 })), all: { p: Play; h: Chess[]; v: (Line | null)[]; r: Review; level: number }[] = [];
  let net: Maia;
  beforeAll(async () => {
    net = await maia(...HAVE);
    const who = [[700, 'white'], [900, 'black'], [1100, 'white'], [1300, 'black'], [1500, 'white'], [1700, 'black']] as const;
    // Every engine takes one game after the other, it cannot think about two at once.
    await Promise.all(sf.map(async (_, w) => { for (const k of [w, w + 3]) {
      const [level, side] = who[k]!;
      const e = both(net, sf[k % 3]!), mind = { ...mindOf(level), level: ([1100, 1300, 1500] as const)[Math.floor(k / 2)]!, sight: 0, name: String(level) }, g = await game(mind, mind, net, sf[k % 3]!, rng(Number(process.env.SEED ?? 41) + k));
      const h = g.history.slice(0, 71), moves = h.slice(1).map((q, i) => net.policy(mind.level, h.slice(Math.max(0, i - 7), i + 1), 1).find((c) => keyOf(after(h[i]!, c.uci)) === keyOf(q))!.uci);
      const p: Play = { start: START, moves, side, times: moves.filter((_, i) => (i % 2 === 0) === (side === 'white')).map(() => 9) }, v = await evaluate(positions(p), e);
      all.push({ p, h: positions(p), v, r: await review(p, level, e, v), level });
    } }));
  }, 200_000);
  afterAll(() => sf.forEach((x) => x.quit()));
  const deep = async (fen: string): Promise<number> => win((await sf[0]!.lines(fen, 'nodes 400000'))[0]?.cp ?? 0);

  it('jeder gezeigte bessere Zug ist auch bei tieferer Suche besser als der gespielte, und nie selbst ein Fehler', async () => {
    let n = 0;
    for (const g of all) for (const m of g.r.moments) {
      const top = await deep(fenOf(g.h[m.ply]!)), after1 = async (u: string): Promise<number> => { const q = after(g.h[m.ply]!, u); return q.isCheckmate() ? 100 : 100 - (await deep(fenOf(q))); }, good = await after1(m.better), bad = await after1(m.played);
      expect(good, `${fenOf(g.h[m.ply]!)} ${m.better} statt ${m.played}`).toBeGreaterThan(bad + 6); expect(top - good, `${fenOf(g.h[m.ply]!)} ${m.better}`).toBeLessThan(11); n++;
    }
    expect(n).toBeGreaterThanOrEqual(9); for (const g of all) expect(g.r.moments.length).toBeLessThanOrEqual(3);
  }, 120_000); // Up to 54 independent 400,000-node searches, not an app response-time measurement.
  it('die Bilanz zählt richtig: grobe Fehler, Geschenke des Gegners, fehlerfreie Strecken', () => {
    for (const { p, r, level } of all) {
      const c = r.curve, own = p.moves.map((_, i) => i).filter((i) => (i % 2 === 0) === (p.side === 'white') && c[i]! > 8 && c[i]! < 95), limit = slip(level);
      const slips = own.filter((i) => c[i]! - c[i + 1]! >= limit).length, counted = Object.values(r.tally.slips).reduce((a, b) => a + b, 0);
      expect(r.tally.own).toBe(own.length); expect(Math.abs(counted - slips)).toBeLessThanOrEqual(1); expect(r.tally.taken).toBeLessThanOrEqual(r.tally.given); expect(r.tally.clean).toBeLessThanOrEqual(own.length); if (!counted) expect(r.tally.clean).toBe(own.length);
    }
  });
  it('die Art des Fehlers stimmt mit dem Brett überein', () => {
    const seen = new Map<string, number>();
    for (const { p, h, v, r, level } of all) for (let i = 0; i < p.moves.length; i++) {
      if (r.curve[i] === undefined || Math.abs(r.curve[i]! - r.curve[i + 1]!) < slip(level) || !v[i + 1]) continue;
      const u = p.moves[i]!, reply = v[i + 1]!, why = reproach(h[i]!, u, reply); seen.set(why.cause!, (seen.get(why.cause!) ?? 0) + 1);
      const before = new Other(fenOf(h[i]!)), b = new Other(fenOf(h[i + 1]!)), me = before.turn(), foe = me === 'w' ? 'b' : 'w', from = u.slice(0, 2) as Square, to = u.slice(2, 4) as Square, hit = reply.pv.map((x) => x.slice(2, 4) as Square), at = `${fenOf(h[i]!)} ${u}: ${why.text}`;
      if (why.cause === 'offered') expect(b.attackers(to, foe).length, at).toBeGreaterThan(0);
      if (why.cause === 'overlooked') expect(hit.some((q) => before.get(q)?.color === me && before.attackers(q, foe).length > 0), at).toBe(true);
      if (why.cause === 'unguarded') expect(hit.some((q) => b.get(q)?.color === me && (before.attackers(q, me).includes(from) || b.attackers(q, foe).length > before.attackers(q, foe).length)), at).toBe(true);
      if (why.cause === 'mate') { for (const m of reply.pv) b.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] ?? 'q' }); expect(b.isCheckmate() || (reply.mate ?? 0) > 0, at).toBe(true); }
    }
    expect([...seen.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(20); expect((seen.get('other') ?? 0) / [...seen.values()].reduce((a, b) => a + b, 0)).toBeLessThan(0.55);
  });
  it('„Hier kippte die Partie“ stimmt: danach stand man nie wieder gut', () => { for (const { r } of all) for (const m of r.moments.filter((x) => x.turning)) { expect(r.curve[m.ply]!).toBeGreaterThanOrEqual(40); for (const x of r.curve.slice(m.ply + 1)) expect(x).toBeLessThan(45); } });
  it('wer besser spielt, hat weniger grobe Fehler', () => { const rate = (l: number[]): number => { const g = all.filter((x) => l.includes(x.level)); return g.reduce((s, x) => s + Object.values(x.r.tally.slips).reduce((a, b) => a + b, 0), 0) / g.reduce((s, x) => s + x.r.tally.own, 0); }; expect(rate([700, 900, 1100])).toBeGreaterThan(rate([1300, 1500, 1700]) * 0.9); });
  it('read liest, was fenOf schreibt', () => { for (const { h } of all) for (const q of h) expect(fenOf(read(fenOf(q)))).toBe(fenOf(q)); });
});
