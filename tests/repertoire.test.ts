import { describe, expect, it } from 'vitest';
import { after, fenOf, keyOf, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { dayOf, recall } from '../src/core/memory.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { bookOf, depthFor, due, finished, inGames, known, learned, lineNodes, next, openingLesson, repertoire } from '../src/core/plan.ts';
import { nodeAt, NODES, placeOf, readLine, sayNode } from '../src/core/repertoire.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, read as load, type Live, type Save } from '../src/core/save.ts';

const DAY = 864e5, MON = Date.UTC(2026, 0, 5, 12), at = (m: number): Save => ({ ...fresh(), placed: m, rating: { m, sd: 100, n: 9 } });
const uci = (moves: string): string[] => { let p = read(START); return moves.split(' ').map((x) => { const m = uciOf(p, parseSan(p, x) as NormalMove); p = after(p, m); return m; }); };
const taught = (s: Save, id: string, line: number, now: number): Save => openingLesson(s, id, line)!.nodes.reduce((x, n) => learned(x, n, true, now), s);
const game = (s: Save, moves: string[], side: 'white' | 'black', now: number): Save => {
  const live: Live = { start: START, moves, side, times: [], foe: 'karin', strength: 950, rated: false, seed: 1, helped: 0 };
  return finished({ ...s, live }, { score: 1, end: 'mate', accuracy: null }, now);
};

describe('Eröffnungen wählen', () => {
  it('es kommt nur, was zur Wahl passt, und jede Wahl deckt beide Farben ab', () => {
    for (const white of ['e4', 'd4'] as const) for (const black of ['e5', 'c6'] as const) {
      const r = repertoire({ white, black });
      expect(r.filter((o) => o.side === 'white').every((o) => o.choice === white)).toBe(true);
      expect(r.filter((o) => o.side === 'black').map((o) => o.choice).filter(Boolean)).toEqual([black]);
      let s: Save = { ...at(1700), play: { white, black } };
      const seen = new Set<string>();
      for (let l = openingLesson(s), i = 0; l && i < 80; l = openingLesson(s), i++) { seen.add(l.opening); s = l.nodes.reduce((x, n) => learned(x, n, true, MON), s); }
      expect([...seen].sort()).toEqual(r.map((o) => o.id).sort()); expect(openingLesson(s)).toBeNull();
      for (const o of r) expect(known(s, o.id)).toEqual({ have: known(s, o.id).of, of: known(s, o.id).of });
    }
  });
  it('wer umsteigt, verliert nichts: Gelerntes ruht und ist beim Zurückwechseln wieder da', () => {
    const s = taught(at(1080), 'italienisch', 0, MON), later = MON + 40 * DAY, cards = due(s, later).length;
    expect(cards).toBeGreaterThan(3);
    const moved: Save = { ...s, play: { white: 'd4', black: 'e5' } };
    expect(due(moved, later)).toEqual([]); expect(moved.cards).toEqual(s.cards); expect(openingLesson(moved)!.opening).toBe('london');
    expect(due({ ...moved, play: s.play }, later).length).toBe(cards);
  });
  it('der erste Zug ist je nach Wahl ein anderer, auch in der Lektion', () => {
    for (const [id, san] of [['italienisch', 'e4'], ['london', 'd4'], ['offen', 'e5'], ['caro', 'c6']] as const) for (const [i] of OPENINGS.find((o) => o.id === id)!.lines.entries()) expect(sayNode(lineNodes(at(1000), OPENINGS.find((o) => o.id === id)!, i)[0]!)).toBe(san);
  });
  it('jede Linie lässt sich jederzeit üben, auch wenn alles gelernt ist, und ist überall dieselbe', () => {
    const s = taught(at(1080), 'caro', 2, MON), l = openingLesson(s, 'caro', 2)!;
    expect(l.fresh).toBe(0); expect(l.nodes.length).toBe(depthFor(1080));
    for (const o of OPENINGS) for (const [i, x] of o.lines.entries()) { let p = read(START); const want: string[] = []; for (const t of readLine(x.moves)) { const m = uciOf(p, parseSan(p, t.san) as NormalMove); if (t.why) want.push(m); p = after(p, m); } expect(lineNodes(at(1900), o, i).map((n) => n.move), `${o.name}, ${x.name}`).toEqual(want); }
  });
  it('ein alter oder kaputter Stand bekommt die übliche Wahl', () => {
    const { play: _, ...old } = at(1000);
    for (const play of [undefined, { white: 'h4', black: 'e5' }, 'e4']) expect(load(JSON.stringify({ ...old, play }))!.play).toEqual({ white: 'e4', black: 'e5' });
  });
  it('von jeder Linie aus lässt sich weiterspielen', () => {
    for (const n of NODES) { const p = after(placeOf(n), n.move); expect(p.isEnd(), sayNode(n)).toBe(false); }
  });
});

describe('Eröffnungen in echten Partien', () => {
  const s = taught(taught(at(1080), 'italienisch', 0, MON), 'offen', 0, MON), white = 'e4 e5 Nf3 Nc6 Bc4 Bc5';
  it('zählt, wie viele gelernte Züge kamen, bis jemand abweicht', () => {
    expect(bookOf(s, { start: START, moves: uci(`${white} c3 Nf6 d3 d6`), side: 'white' })).toEqual({ right: 5 });
    expect(bookOf(s, { start: START, moves: uci('e4 e5 Nf3 h6 d4 d6'), side: 'white' })).toEqual({ right: 2 });
    const off = bookOf(s, { start: START, moves: uci(`${white} d3 Nf6`), side: 'white' })!;
    expect(off.right).toBe(3); expect(off.missed!.n).toBe(4); expect(off.missed!.id).toBe(nodeAt('white', keyOf(uci(white).reduce((p, m) => after(p, m), read(START))), s.play)!.id);
    expect(bookOf(s, { start: START, moves: uci('e4 e5 Nf3 Nc6 Bb5 Nf6'), side: 'black' })).toEqual({ right: 2 });
  });
  it('ein anderer erster Zug ist eine Entscheidung und kein Fehler, und was nie gelernt wurde, zählt nicht', () => {
    expect(bookOf(s, { start: START, moves: uci('d4 d5 c4'), side: 'white' })).toBeNull();
    expect(bookOf(s, { start: START, moves: uci('e4 c5 Nf3'), side: 'white' })).toEqual({ right: 1 });
    expect(bookOf(at(1080), { start: START, moves: uci(white), side: 'white' })).toBeNull();
    expect(bookOf(s, { start: fenOf(uci(white).reduce((p, m) => after(p, m), read(START))), moves: ['c2c3'], side: 'white' })).toBeNull();
  });
  it('gewusste Züge kommen danach seltener in Runden, vergessene morgen', () => {
    const now = MON + 2 * DAY, id = (n: number): string => `o:${lineNodes(s, OPENINGS[0]!, 0)[n]!.id}`, t = game(s, uci(`${white} d3 Nf6`), 'white', now);
    for (const n of [0, 1, 2]) expect(t.cards[id(n)]!.slip.due).toBeGreaterThan(s.cards[id(n)]!.slip.due);
    expect(t.cards[id(3)]!.slip.due).toBe(dayOf(now) + 1); expect(t.cards[id(4)]).toEqual(s.cards[id(4)]);
    expect(t.games.at(-1)!.book).toEqual({ right: 3, missed: { id: id(3).slice(2), n: 4 } });
    // Three games in one evening are one evening, not three weeks.
    const again = game(t, uci(`${white} c3 Nf6 d3`), 'white', now + 36e5);
    for (const n of [0, 1, 2]) expect(again.cards[id(n)]).toEqual(t.cards[id(n)]);
  });
  it('sagt erst etwas über Partien, wenn es genug sind', () => {
    let x = s; expect(inGames(x)).toBeNull();
    for (let i = 0; i < 3; i++) x = game(x, uci(i ? `${white} c3 Nf6 d3` : `${white} d3 Nf6`), 'white', MON + (i + 2) * DAY);
    expect(inGames(x)).toEqual({ games: 3, right: 13, of: 14 });
  });
  it('nach einer Partie mit vergessenem Zug liegt eine Eröffnung näher als sonst', () => {
    const base: Save = { ...s, done: [{ k: 'opening', d: 1 }, { k: 'ending', d: 1 }, ...Array.from({ length: 4 }, () => ({ k: 'round' as const, d: dayOf(MON) }))], last: dayOf(MON) }, x = { ...game(base, uci(`${white} d3 Nf6`), 'white', MON) };
    expect(['opening', 'ending', 'classic']).toContain(next(x, MON).do);
  });
  it('über drei Monate: Die Züge sitzen in Partien, und die Runden bestehen nicht nur aus Eröffnungen', () => {
    const r = rng(5); let x = at(1300), asked = 0, right = 0, of = 0;
    for (let d = 0; d < 90; d++) {
      const now = MON + d * DAY;
      // One new line every fourth day, what is due is answered as well as memory allows.
      if (d % 4 === 0) { const l = openingLesson(x); if (l) x = l.nodes.reduce((y, n) => learned(y, n, true, now), x); }
      for (const id of due(x, now).filter((i) => i.startsWith('o:')).slice(0, 2)) { asked++; x = learned(x, NODES.find((n) => `o:${n.id}` === id)!, r() < recall(x.cards[id]!.slip, now), now); }
      if (d % 2) continue;
      // A game that follows one of the learned lines, move by move from memory.
      const o = repertoire(x.play).filter((y) => known(x, y.id).have > 3), pick = o[Math.floor(r() * o.length)]!, li = Math.floor(r() * pick.lines.length), n = lineNodes(x, pick, li), moves: string[] = [];
      let p = read(START), i = 0;
      for (const t of readLine(pick.lines[li]!.moves)) {
        let m = uciOf(p, parseSan(p, t.san) as NormalMove);
        if (t.why) { const node = n[i++], c = node && x.cards[`o:${node.id}`]; if (!c) break; if (r() > recall(c.slip, now)) { m = p.turn === 'white' ? 'h2h4' : 'h7h5'; moves.push(m); break; } }
        moves.push(m); p = after(p, m);
      }
      x = game(x, moves, pick.side, now); const b = x.games.at(-1)!.book; if (b && d > 45) { right += b.right; of += b.right + (b.missed ? 1 : 0); }
    }
    expect(right / of).toBeGreaterThan(0.88); expect(asked / 90).toBeLessThan(2); expect(asked).toBeGreaterThan(20);
  });
});
