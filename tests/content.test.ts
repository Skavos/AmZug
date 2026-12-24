import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { after, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { CLASSICS } from '../src/core/classics.ts';
import { ENDINGS } from '../src/core/endings.ts';
import { win } from '../src/core/win.ts';
import { Stock } from '../tools/engines.ts';

describe('Meisterpartien', () => {
  for (const c of CLASSICS) it(`${c.name}: alle Züge gehen, der erste eigene gehört der richtigen Seite`, () => {
    let pos = read(START);
    const sans = c.moves.split(' ');
    sans.forEach((san, i) => {
      const m = parseSan(pos, san);
      expect(m, `${i} ${san}`).toBeTruthy();
      if (i === c.from) expect(pos.turn).toBe(c.side);
      pos = after(pos, uciOf(pos, m as NormalMove));
      if (san.endsWith('+')) expect(pos.isCheck(), san).toBe(true);
    });
    expect(pos.isCheckmate()).toBe(sans.at(-1)!.endsWith('#'));
    expect(sans.length - c.from).toBeGreaterThan(4);
  });
});
describe('Endspiele', () => {
  for (const e of ENDINGS) it(`${e.name}: mögliche Stellungen, der Spieler zieht`, () => {
    for (const s of e.starts) { const p = read(s); expect(p.isEnd()).toBe(false); expect(p.isCheck()).toBe(false); expect(p.turn).toBe(e.goal === 'win' ? 'white' : 'black'); }
  });
});
describe.runIf(existsSync('/usr/games/stockfish'))('Endspiele vor dem Motor', () => {
  const sf = new Stock({ Threads: 2, Hash: 128 });
  afterAll(() => sf.quit());
  for (const e of ENDINGS) it(`${e.name}: ${e.goal === 'win' ? 'gewonnen' : 'zu halten'}`, async () => {
    for (const s of e.starts) {
      const l = await sf.lines(s, 'depth 26', 2), v = win(l[0]!.cp);
      if (e.goal === 'win') expect(v, `${s} ${JSON.stringify(l[0])}`).toBeGreaterThan(85);
      else { expect(v, `${s} ${l[0]!.cp}`).toBeGreaterThan(40); expect(v).toBeLessThan(60); }
    }
  });
});
