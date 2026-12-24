import { readFileSync } from 'node:fs';
import { Chess as Other, type Color as C, type Square as Sq } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { unpack } from '../src/core/bank.ts';
import { after, fenOf, makeSquare, read, say } from '../src/core/chess.ts';
import { marks, type Mark } from '../src/core/marks.ts';
import { achieves, blame, explain, fails, glance, main } from '../src/core/why.ts';

/** What the board draws in to explain a move, looked at with another chess library. */
const tasks = readFileSync('public/aufgaben.tsv', 'utf8').trim().split('\n').map(unpack).filter((_, i) => i % 3 === 0);
const sq = (s: number): Sq => makeSquare(s) as Sq;
/** What is wrong with these drawings on this board, seen from the side `by`. */
function wrong(ms: readonly Mark[], fen: string, by: C): string[] {
  const g = new Other(fen), foe = by === 'w' ? 'b' : 'w', out: string[] = [], rings = new Set(ms.filter((m) => m.from === undefined).map((m) => m.at));
  for (const m of ms) {
    if (g.get(sq(m.at))?.color !== foe) out.push(`${sq(m.at)} gehört nicht dem anderen`);
    if (m.from === undefined) continue;
    if (g.get(sq(m.from))?.color !== by) { out.push(`${sq(m.from)} gehört nicht dem, der zog`); continue; }
    if (g.attackers(sq(m.at), by).includes(sq(m.from))) continue;
    // Through a piece in between only when that one has a ring of its own.
    const x = new Other(fen, { skipValidation: true }); for (const r of rings) if (r !== m.at) x.remove(sq(r));
    if (!x.attackers(sq(m.at), by).includes(sq(m.from))) out.push(`${sq(m.from)} wirkt nicht auf ${sq(m.at)}`);
  }
  return out;
}

describe('Zeichnungen auf dem Brett', () => {
  it('jede Linie ist ein echter Angriff, jeder Ring steht um eine gegnerische Figur', () => {
    const bad: string[] = []; let drawn = 0, told = 0;
    for (const t of tasks) {
      const pos = after(read(t.fen), t.line[0]!);
      if (t.kind === 'chance') {
        const said = explain(pos, t.line.slice(1)), next = after(pos, t.line[1]!), m = marks(said.about ?? [], next, pos.turn);
        if (said.about?.some((c) => c.k !== 'wins' && c.k !== 'mating')) told++;
        if (m.length) drawn++;
        for (const w of wrong(m, fenOf(next), pos.turn === 'white' ? 'w' : 'b')) bad.push(`${t.id}: ${w}. ${said.text}`);
      } else {
        const slip = after(pos, t.line[1]!), said = blame(fails(pos, t.line[1]!, t.line.slice(2)), say(slip, t.line[2]!)), next = after(slip, t.line[2]!);
        for (const w of wrong(marks(said.about ?? [], next, slip.turn), fenOf(next), slip.turn === 'white' ? 'w' : 'b')) bad.push(`${t.id}: ${w}. ${said.text}`);
      }
    }
    expect(bad).toEqual([]);
    expect(drawn, `${drawn} von ${told}`).toBeGreaterThan(told * 0.4);
  });
  it('Gabel, Fesselung und Abzug zeichnen genau das ein, was der Satz nennt', () => {
    const seen: Record<string, number> = {};
    for (const t of tasks) if (t.kind === 'chance') {
      const pos = after(read(t.fen), t.line[0]!), top = main(achieves(pos, t.line.slice(1))), next = after(pos, t.line[1]!);
      if (!top || !['fork', 'pin', 'skewer', 'discovered'].includes(top.k)) continue;
      const m = marks([top], next, pos.turn), at = new Set(m.map((x) => x.at));
      seen[top.k] = (seen[top.k] ?? 0) + 1;
      if (top.k === 'fork') expect([...at].sort(), t.id).toEqual(top.targets.slice(0, 3).map((x) => x.sq).sort());
      if (top.k === 'pin' || top.k === 'skewer') expect([...at].sort(), t.id).toEqual([top.front, top.back].sort());
      if (top.k === 'discovered') expect(m, t.id).toEqual([{ from: top.by, at: top.target }]);
    }
    for (const k of ['fork', 'pin', 'skewer', 'discovered']) expect(seen[k], k).toBeGreaterThan(20);
  });
  it('zeichnet nichts ein, was nicht mehr dasteht', () => {
    for (const t of tasks.slice(0, 1500)) if (t.kind === 'chance' && t.line.length > 4) {
      const all = t.line.slice(0, 5).reduce((p, m) => after(p, m), read(t.fen)), pos = after(read(t.fen), t.line[0]!);
      const g = new Other(fenOf(all)), by = pos.turn === 'white' ? 'w' : 'b';
      for (const m of marks(achieves(pos, t.line.slice(1)), all, pos.turn)) { expect(g.get(sq(m.at))?.color, t.id).not.toBe(by); if (m.from !== undefined) expect(g.get(sq(m.from))?.color, t.id).toBe(by); }
    }
  });
  it('beim Zwischenschritt steht nie schon das Ergebnis', () => {
    for (const t of tasks) if (t.kind === 'chance' && t.need > 1) { const x = glance(after(read(t.fen), t.line[0]!), t.line.slice(1)); expect(x.text, t.id).not.toMatch(/gewinnst|unterm Strich/); }
  });
});
