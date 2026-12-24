import { afterAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { after, fenOf, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { readLine } from '../src/core/repertoire.ts';
import { win } from '../src/core/win.ts';
import { Stock } from '../tools/engines.ts';

describe('Eröffnungen', () => {
  for (const o of OPENINGS) for (const l of o.lines) it(`${o.name}, ${l.name}: alle Züge gehen, jeder eigene hat einen Grund`, () => {
    const steps = readLine(l.moves);
    steps.forEach((s, i) => { expect(!!s.why, `${s.san}`).toBe((i % 2 === 0) === (o.side === 'white')); if (s.why) { expect(s.why.endsWith('.')).toBe(true); expect(s.why.length).toBeLessThan(110); } });
  });
  it('dieselbe Stellung hat überall denselben Zug', () => {
    const seen = new Map<string, string>();
    for (const o of OPENINGS) for (const l of o.lines) {
      let pos = read(START);
      for (const s of readLine(l.moves)) {
        const uci = uciOf(pos, parseSan(pos, s.san) as NormalMove), key = `${o.side} ${fenOf(pos).split(' ').slice(0, 4).join(' ')}`;
        if (s.why) { expect(seen.get(key) ?? uci, `${l.name} ${s.san}`).toBe(uci); seen.set(key, uci); }
        pos = after(pos, uci);
      }
    }
  });
});

// The native engine is only there on the machine where the data is made. The result is the same for everybody.
describe.runIf(existsSync('/usr/games/stockfish'))('Eröffnungen vor dem Motor', () => {
  const sf = new Stock({ Threads: 2 });
  afterAll(() => sf.quit());
  it('kein eigener Zug gibt mehr als 6 von 100 Punkten her', async () => {
    const done = new Set<string>(), bad: string[] = [];
    for (const o of OPENINGS) for (const l of o.lines) {
      let pos = read(START);
      for (const s of readLine(l.moves)) {
        const uci = uciOf(pos, parseSan(pos, s.san) as NormalMove), next = after(pos, uci), key = fenOf(pos) + uci;
        if (s.why && !done.has(key)) {
          done.add(key);
          const best = (await sf.lines(fenOf(pos), 'depth 14'))[0]!, mine = (await sf.lines(fenOf(next), 'depth 14'))[0]!;
          const loss = win(best.cp) - (100 - win(mine.cp));
          if (loss > 6) bad.push(`${o.name}, ${l.name}: ${s.san} verliert ${loss.toFixed(0)}, besser ${best.uci}`);
        }
        pos = next;
      }
    }
    expect(bad).toEqual([]);
  });
});
