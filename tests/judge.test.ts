import { describe, expect, it } from 'vitest';
import { after, fenOf, read } from '../src/core/chess.ts';
import type { Engines, Line } from '../src/core/engines.ts';
import { judge, suited } from '../src/core/judge.ts';
import { cpOf, win } from '../src/core/win.ts';

/** The position in which the app once recommended losing the queen: Qe6 pins her against the king, Re6 holds everything. */
const FEN = 'r1k5/ppp1qp1p/2n3r1/5Q2/8/3R2P1/PPP2P1P/3R2K1 b - - 1 27', pos = read(FEN), ROOK = 'g6e6', QUEEN = 'e7e6', AWAY = 'c8b8';
/** An engine that is wrong about one move as long as it looks from this side, and right as soon as it looks from the other. */
const TRUE: Record<string, number> = { [ROOK]: 60, [AWAY]: 27, [QUEEN]: 9 };
const line = (uci: string, p: number): Line => ({ uci, cp: cpOf(p), mate: null, pv: [uci], depth: 13 });
const engine = (sees: Record<string, number>): Engines & { asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    lines: (fen, _limit, n = 1, only = []) => {
      asked.push(fen);
      if (fen === fenOf(pos)) return Promise.resolve(Object.entries(sees).filter(([u]) => !only.length || only.includes(u)).map(([u, p]) => line(u, p)).sort((a, b) => b.cp - a.cp).slice(0, n));
      const u = Object.keys(TRUE).find((x) => fenOf(after(pos, x)) === fen)!;
      return Promise.resolve([line('d3d7', 100 - TRUE[u]!)]);
    },
    policy: () => Promise.resolve([{ uci: QUEEN, p: 0.5 }, { uci: ROOK, p: 0.3 }, { uci: AWAY, p: 0.1 }]),
  };
};
describe('Der Rat wird gegengeprüft', () => {
  it('Punkte und Motorwert lassen sich umrechnen', () => { for (const p of [1, 20, 50, 73, 99]) expect(win(cpOf(p))).toBeCloseTo(p, 6); });
  it('ein Zug, der nur auf den ersten Blick gut aussieht, wird nicht empfohlen', async () => {
    const a = await suited([pos], 1000, engine({ ...TRUE, [QUEEN]: 73 })); expect(a.uci).toBe(ROOK); expect(a.good).toEqual([ROOK]);
  });
  it('sieht die Suche alles richtig, kostet die Prüfung nur einen Blick mehr', async () => {
    const e = engine(TRUE), a = await suited([pos], 1000, e); expect(a.uci).toBe(ROOK); expect(e.asked).toHaveLength(2);
  });
  it('kein Halt, nur weil die Suche einen besseren Zug sieht, den es nicht gibt', async () => {
    expect((await judge(pos, ROOK, engine({ ...TRUE, [QUEEN]: 90 }))).loss).toBeLessThan(1);
    expect((await judge(pos, QUEEN, engine(TRUE))).loss).toBeCloseTo(51, 0);
  });
});
