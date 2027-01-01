import { describe, expect, it } from 'vitest';
import { after, fenOf, keyOf, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { dayOf, recall } from '../src/core/memory.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { bookOf, depthFor, due, finished, gapOf, inGames, known, learned, lineNodes, next, openingLesson, recalled, repertoire, RUNS, runs, taste } from '../src/core/plan.ts';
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
    for (const [id, said] of [['italienisch', 'Bauer nach e4'], ['london', 'Bauer nach d4'], ['offen', 'Bauer nach e5'], ['caro', 'Bauer nach c6']] as const) for (const [i] of OPENINGS.find((o) => o.id === id)!.lines.entries()) expect(sayNode(lineNodes(at(1000), OPENINGS.find((o) => o.id === id)!, i)[0]!)).toBe(said);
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

describe('Die eigenen Partien bestimmen, was als Nächstes kommt', () => {
  const sicilian = 'e4 c5 Nf3 d6', done = (s: Save, moves: string, side: 'white' | 'black', d = 0): Save => game(s, uci(moves), side, MON + d * DAY);
  it('ohne Partien bleibt die Reihenfolge, die den meisten hilft', () => { const l = openingLesson(at(1000))!; expect([l.opening, l.line, l.met]).toEqual(['italienisch', 0, null]); });
  it('was in der letzten Partie kam und noch fehlt, ist als Nächstes dran', () => {
    const s = done(taught(at(1000), 'italienisch', 0, MON), sicilian, 'white'), l = openingLesson(s)!;
    // The opponent went on with d6, so that line comes before the others with the same start. The reason is still there when the line is asked for.
    expect(l.opening).toBe('sizilianisch'); expect(l.name).toBe('Schwarz spielt d6'); expect(l.met).toEqual({ times: 1, last: true }); expect(openingLesson(s, l.opening, l.line)).toEqual(l);
    // Once learned, it is not recommended again for the same game.
    expect(openingLesson(l.nodes.reduce((x, n) => learned(x, n, true, MON), s))!.met).toBeNull();
    // With black it is the answer to the first move of white that decides.
    expect(openingLesson(done(taught(at(1000), 'italienisch', 0, MON), 'd4 Nf6 c4 g6', 'black'))!.opening).toBe('damengambit');
  });
  it('einmal vor langer Zeit zählt wenig, mehrmals zählt mehr als die übliche Reihenfolge', () => {
    let s = done(at(1000), sicilian, 'white'); for (let i = 0; i < 9; i++) s = done(s, 'a4 e5', 'white', i);
    expect(openingLesson(s)!.opening).toBe('italienisch'); for (let i = 0; i < 2; i++) s = done(s, sicilian, 'white', 10 + i);
    expect(openingLesson(s)!.opening).toBe('sizilianisch'); expect(openingLesson(s)!.met).toEqual({ times: 3, last: true });
  });
  it('was als Grund dasteht, stimmt: Die Stellung stand in so vielen Partien wirklich auf dem Brett', () => {
    const r = rng(8); let said = 0;
    for (let k = 0; k < 60; k++) {
      let s: Save = { ...at(700 + r() * 1200), play: { white: r() < 0.5 ? 'e4' : 'd4', black: r() < 0.5 ? 'e5' : 'c6' } };
      for (let i = 0; i < 5; i++) { const n = NODES[Math.floor(r() * NODES.length)]!; s = game(s, r() < 0.5 ? n.path.concat(n.move) : n.path.concat(uciOf(placeOf(n), [...[...placeOf(n).allDests()].flatMap(([from, to]) => [...to].map((x): NormalMove => ({ from, to: x })))][0]!)), n.opening.side, MON + i * DAY); if (r() < 0.4) s = taught(s, n.opening.id, 0, MON + i * DAY); }
      const l = openingLesson(s); if (!l?.met) continue; said++;
      const o = OPENINGS.find((x) => x.id === l.opening)!, open = new Set(l.nodes.filter((n) => !s.cards[`o:${n.id}`] && n.path.length).map((n) => keyOf(placeOf(n))));
      const met = s.games.filter((g) => { if (g.side !== o.side) return false; let p = read(START); return g.moves.some((m) => { const hit = open.has(keyOf(p)); p = after(p, m); return hit; }); }).length;
      expect(l.met.times).toBeGreaterThan(0); expect(l.met.times).toBeLessThanOrEqual(met); expect(l.fresh).toBeGreaterThan(0);
    }
    expect(said).toBeGreaterThan(20);
  });
  it('fehlte in der letzten Partie ein gelernter Zug, kommt genau diese Linie zuerst noch einmal, aber nur einmal', () => {
    const base: Save = { ...taught(at(1000), 'italienisch', 0, MON), done: [{ k: 'round', d: dayOf(MON) }, { k: 'round', d: dayOf(MON) }] };
    const s = { ...done(base, 'e4 e5 Nf3 Nc6 Nc3', 'white') }; expect(s.games.at(-1)!.book?.missed).toBeTruthy();
    const x = next({ ...s, games: s.games.map((g) => ({ ...g, looked: true })) }, MON); expect(x).toMatchObject({ do: 'opening', id: 'italienisch', line: 0 });
    const after1 = next({ ...s, games: s.games.map((g) => ({ ...g, looked: true })), done: [...s.done, { k: 'opening', d: dayOf(MON) }, ...Array.from({ length: 4 }, () => ({ k: 'round' as const, d: dayOf(MON) }))] }, MON);
    expect(after1).not.toMatchObject({ do: 'opening', id: 'italienisch', line: 0 });
  });
  it('wer meist anders beginnt, als eingestellt ist, erfährt es', () => {
    let s = at(1000); for (let i = 0; i < 3; i++) s = done(s, 'd4 d5', 'white', i); expect(taste(s, 'white')).toBeNull();
    s = done(s, 'd4 d5', 'white', 4); expect(taste(s, 'white')).toBe('d4'); expect(taste({ ...s, play: { ...s.play, white: 'd4' } }, 'white')).toBeNull();
    for (let i = 0; i < 4; i++) s = done(s, 'e4 c6', 'black', 5 + i); expect(taste(s, 'black')).toBe('c6'); expect(gapOf(s, s.games.at(-1)!)?.opening.id).toBe('offen');
    for (let i = 0; i < 5; i++) s = done(s, 'e4 e5', 'white', 9 + i); expect(taste(s, 'white')).toBeNull();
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
  it('Durchspielen nimmt nur gelernte Linien, vom ersten Zug an, und zuerst, was am ehesten vergessen ist', () => {
    let x = at(1100); expect(runs(x, MON)).toEqual([]);
    for (let d = 0; d < 12; d++) { const l = openingLesson(x); if (l) x = l.nodes.reduce((y, n) => learned(y, n, true, MON + d * DAY), x); }
    const now = MON + 40 * DAY, all = runs(x, now), weak = all.map((y) => Math.min(...y.nodes.map((n) => recall(x.cards[`o:${n.id}`]!.slip, now))));
    expect(all.length).toBeGreaterThan(2); expect(all.length).toBeLessThanOrEqual(RUNS); expect(weak).toEqual([...weak].sort((a, b) => a - b)); expect(new Set(all.map((y) => `${y.opening.id}:${y.line}`)).size).toBe(all.length);
    for (const y of all) { expect(y.nodes.every((n) => x.cards[`o:${n.id}`])).toBe(true); expect(Math.min(...y.nodes.map((n) => n.path.length))).toBeLessThan(2); }
  });
  it('mehrmals am selben Tag durchspielen verschiebt nichts, ein anderer Tag schon, ein Fehler immer', () => {
    const x = taught(at(1100), openingLesson(at(1100))!.opening, 0, MON), n = runs(x, MON)[0]!.nodes[0]!, due = (s: Save): number => s.cards[`o:${n.id}`]!.slip.due;
    let same = x; for (let i = 1; i < 6; i++) same = recalled(same, n, true, MON + i * 6e5);
    expect(due(same)).toBe(due(x)); expect(due(recalled(x, n, true, MON + 5 * DAY))).toBeGreaterThan(due(x) + 2);
    expect(due(recalled(recalled(x, n, true, MON + 9 * DAY), n, false, MON + 9 * DAY + 6e5))).toBeLessThanOrEqual(dayOf(MON + 10 * DAY));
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
