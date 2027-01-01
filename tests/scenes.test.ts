import { readFileSync } from 'node:fs';
import { Chess as Other } from 'chess.js';
import { afterAll, describe, expect, it } from 'vitest';
import { moves, read } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import { brief, course, pickScene, readScenes, SAME, share, stands } from '../src/core/scenes.ts';
import { win } from '../src/core/win.ts';
import { Stock } from '../tools/engines.ts';

const all = readScenes(readFileSync(new URL('../public/stellungen.tsv', import.meta.url), 'utf8'));
const EVEN = { gleich: 1, vorn: 1, hinten: 1 };
/** Pieces of one side as letters, counted by another library. */
const men = (fen: string, c: 'w' | 'b'): string => new Other(fen).board().flat().flatMap((x) => (x?.color === c ? [x.type] : [])).sort().join('');

describe('Kurzpartien', () => {
  it('es gibt genug, von jeder Art und auf jeder Stufe', () => {
    expect(all.length).toBeGreaterThan(200); expect(new Set(all.map((x) => x.fen)).size).toBe(all.length); expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const mood of ['gleich', 'vorn', 'hinten'] as const) for (const at of [600, 1000, 1400, 1800]) expect(all.filter((x) => x.mood === mood && Math.abs(x.level - at) <= 250).length, `${mood} ${at}`).toBeGreaterThanOrEqual(8);
  });
  it('was am Anfang dasteht, stimmt mit dem Brett überein', () => {
    for (const x of all) {
      const { head, text } = brief(x), me = new Other(x.fen).turn(), mine = men(x.fen, me), theirs = men(x.fen, me === 'w' ? 'b' : 'w'), less = (a: string, b: string): boolean => [...'pnbrq'].some((p) => [...a].filter((y) => y === p).length < [...b].filter((y) => y === p).length);
      if (text.startsWith('Beide haben gleich viel')) expect(mine).toBe(theirs);
      else if (text.startsWith('Dir fehl')) { expect(less(mine, theirs)).toBe(true); expect(less(theirs, mine)).toBe(false); }
      else { expect(text).toMatch(/^Du hast .* mehr/); expect(less(theirs, mine)).toBe(true); }
      expect(head).toBe(x.mood === 'gleich' ? 'Ausgeglichen' : x.mood === 'vorn' ? 'Du stehst besser' : 'Du stehst schlechter');
      // The same words at the start and in the result.
      expect(stands(x.from)).toBe(x.mood === 'gleich' ? 'ausgeglichen' : x.mood === 'vorn' ? 'besser' : 'schlechter');
    }
  });
  it('man hat immer eine echte Wahl und steht nicht im Schach', () => { for (const x of all) { const p = read(x.fen); expect(p.isCheck()).toBe(false); expect(moves(p).length).toBeGreaterThan(12); } });
  it('kommen nie zweimal, solange es neue gibt, und passen zur Stufe', () => {
    const r = rng(4), done: string[] = [];
    for (let i = 0; i < 60; i++) { const x = pickScene(all, 1100, EVEN, done, r); expect(done).not.toContain(x.id); done.push(x.id); if (i < 25) expect(Math.abs(x.level - 1100)).toBeLessThan(450); }
  });
  it('das Ergebnis folgt dem, was aus der Stellung wurde', () => {
    expect(course(50, 50 + SAME)).toBe('besser'); expect(course(80, 74)).toBe('gehalten'); expect(course(30, 20)).toBe('schlechter');
    expect(share(50, 50)).toBe(0.5); expect(share(80, 100)).toBeGreaterThan(0.7); expect(share(80, 20)).toBe(0); expect(share(20, 100)).toBe(1);
  });
});
describe('Kurzpartien vor dem Motor', () => {
  const sf = [0, 1, 2].map(() => new Stock());
  afterAll(() => sf.forEach((x) => x.quit()));
  it('stehen so, wie die App sagt', async () => {
    const list = [...all], off: string[] = [];
    await Promise.all(sf.map(async (e) => { for (let x = list.pop(); x; x = list.pop()) { const v = win((await e.lines(x.fen, 'depth 16'))[0]!.cp); if (Math.abs(v - x.from) > 14 || (x.mood === 'vorn' && v < 62) || (x.mood === 'hinten' && v > 40)) off.push(`${x.id} ${x.mood} ${x.from} jetzt ${v.toFixed(0)}`); } }));
    // The two versions of the engine never agree on everything.
    expect(off.length, off.join('\n')).toBeLessThan(all.length * 0.03);
  }, 300_000); // Alone it takes 40 seconds. Beside the other searches on the same machine it needs room.
});
