import { afterAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { after, fenOf, parseSan, read, START, uciOf, type Chess, type NormalMove } from '../src/core/chess.ts';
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
  const sf = [0, 1, 2].map(() => new Stock());
  afterAll(() => sf.forEach((x) => x.quit()));
  // Every position once, shared between three engines.
  const jobs = new Map<string, { name: string; pos: Chess; next: Chess }>();
  for (const o of OPENINGS) for (const l of o.lines) {
    let pos = read(START);
    for (const s of readLine(l.moves)) {
      const uci = uciOf(pos, parseSan(pos, s.san) as NormalMove), next = after(pos, uci);
      if (s.why) jobs.set(fenOf(pos) + uci, { name: `${o.name}, ${l.name}: ${s.san}`, pos, next });
      pos = next;
    }
  }
  it('kein eigener Zug gibt mehr als 6 von 100 Punkten her', async () => {
    const list = [...jobs.values()], bad: string[] = [];
    await Promise.all(sf.map(async (e) => {
      for (let j = list.pop(); j; j = list.pop()) {
        const best = (await e.lines(fenOf(j.pos), 'depth 14'))[0]!, mine = (await e.lines(fenOf(j.next), 'depth 14'))[0]!, loss = win(best.cp) - (100 - win(mine.cp));
        // As in the app: the engine's own favourite never counts as a mistake, even if two looks differ a little.
        if (loss > 6 && !fenOf(after(j.pos, best.uci)).startsWith(fenOf(j.next))) bad.push(`${j.name} verliert ${loss.toFixed(0)}, besser ${best.uci}`);
      }
    }));
    expect(bad).toEqual([]);
  }, 180_000);
});
