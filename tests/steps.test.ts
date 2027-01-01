import { readFileSync } from 'node:fs';
import { Chess as Other, type Color as C, type PieceSymbol, type Square as Sq } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { unpack } from '../src/core/bank.ts';
import { after, fenOf, makeSquare, moves, read, type Role } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import type { Game } from '../src/core/save.ts';
import { taken } from '../src/core/scenes.ts';
import { refutation, SIGNS as KINDS, solution, upTo } from '../src/core/steps.ts';
import { CALLED, entry, story } from '../src/core/story.ts';
import { deed, does, SIGNS, tell } from '../src/core/tell.ts';
import { explain } from '../src/core/why.ts';
import { replay, untrue } from './told.ts';

/** What can be stepped through: the moves, their names, the signs and the pieces that were taken. */
const P: Record<Role, PieceSymbol> = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' }, V: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const count = (g: Other, c: C): number => g.board().flat().reduce((s, x) => s + (x ? (x.color === c ? 1 : -1) * V[x.type] : 0), 0), sum = (r: Role[]): number => r.reduce((s, x) => s + V[P[x]], 0);
const tasks = readFileSync('public/aufgaben.tsv', 'utf8').trim().split('\n').map(unpack).filter((_, i) => i % 4 === 0);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/** Games of chance, so castling and new queens turn up, and one in which a pawn is taken in passing. */
const games = ['e2e4 a7a6 e4e5 d7d5 e5d6 c7d6'.split(' '), ...Array.from({ length: 20 }, (_, k) => { const r = rng(k + 1), line: string[] = []; let p = read(START); while (line.length < 160) { const m = moves(p); if (!m.length) break; const u = m[Math.floor(r() * m.length)]!; line.push(u); p = after(p, u); } return line; })];

describe('Züge in Worten', () => {
  it('jeder Zug heißt so, wie er wirklich geht', () => {
    const NAME: Record<PieceSymbol, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' }, seen = { castles: 0, passing: 0, grows: 0, twin: 0 };
    for (const line of games.slice(0, 8)) {
      let p = read(START);
      for (const [i, x] of replay(START, line).entries()) {
        const said = tell(p, line[i]!), twin = x.was.moves({ verbose: true }).some((m) => m.to === x.to && m.piece === x.role && m.from !== x.from && x.role !== 'p' && x.role !== 'k');
        if (x.castles) { expect(said).toBe(x.to[0] === 'g' ? 'Kurze Rochade' : 'Lange Rochade'); seen.castles++; }
        else {
          expect(said).toBe(`${NAME[x.role]}${twin ? ` von ${x.from}` : ''} ${x.took ? 'schlägt auf' : 'nach'} ${x.to}${x.grows ? ` und wird ${x.grows === 'q' ? 'zur' : 'zum'} ${NAME[x.grows]}` : ''}`);
          if (x.grows) seen.grows++; if (twin) seen.twin++; if (x.at !== x.to) seen.passing++;
        }
        expect(deed(p, line[i]!).mate).toBe(x.is.isCheckmate());
        for (const mine of ['w', 'b'] as const) expect(untrue(does(p, line[i]!, x.by === mine), [x], 0, mine).bad).toEqual([]);
        p = after(p, line[i]!);
      }
    }
    for (const [k, n] of Object.entries(seen)) expect(n, k).toBeGreaterThan(0);
  });
  it('erkennt die alte Schreibweise, aber keine Felder und Wörter', () => {
    for (const s of ['Nach Sxe6 gewinnst du.', 'Dann Dd8 matt', 'exd5', 'O-O', 'Tad1', 'S5f3', 'dxe8=D']) expect(s).toMatch(SIGNS);
    for (const s of ['Der Turm auf e6 war nicht gedeckt.', 'Bauer nach e4', 'Springer von b1 nach d2', 'Kurze Rochade', 'Zug 12']) expect(s).not.toMatch(SIGNS);
  });
});

describe('Zugfolge zum Blättern', () => {
  it('geht Zug für Zug auf, abwechselnd, und endet, wo man den Gewinn sieht', () => {
    let all = 0, soon = 0;
    for (const t of tasks) {
      const pos = after(read(t.fen), t.line[0]!), line = t.line.slice(1), trap = t.kind === 'trap', w = trap ? refutation(pos, line[0]!, line.slice(1)) : solution(pos, line, line.length > 1 ? t.need * 2 - 1 : 1);
      const g = new Other(fenOf(pos)), us = g.turn();
      expect(w.steps[0]!.sign, t.id).toBe(trap ? 'fehler' : undefined);
      for (const [i, s] of w.steps.entries()) {
        expect(new Other(fenOf(s.from)).fen(), t.id).toBe(g.fen()); expect(s.own, t.id).toBe(i % 2 === 0); expect(s.uci, t.id).toBe(line[i]); expect(s.text, t.id).toMatch(/\.$/);
        g.move({ from: s.uci.slice(0, 2), to: s.uci.slice(2, 4), ...(s.uci[4] ? { promotion: s.uci[4] } : {}) });
        expect(new Other(fenOf(s.to)).fen(), t.id).toBe(g.fen());
      }
      if (!trap) expect(w.steps.length, t.id).toBeGreaterThanOrEqual(Math.min(line.length, t.need * 2 - 1));
      expect(w.steps.length, t.id).toBeLessThanOrEqual(14);
      if (!w.loot) continue;
      // What is shown as won or lost lies beside the board at that very move. Until then it says "am Ende", and the last move gets there.
      expect(w.steps.at(-1)!.hand!.soon, t.id).toBe(false); all++; const first = new Other(fenOf(pos));
      for (const [i, s] of w.steps.entries()) {
        const { won, lost, soon: wait } = s.hand!, now = new Other(fenOf(s.to)); if (wait) { expect(sum(won) - sum(lost), t.id).toBe(sum(w.loot.won) - sum(w.loot.lost)); soon++; continue; }
        expect(sum(won) - sum(lost), `${t.id} ${i}`).toBe((trap ? -1 : 1) * (count(now, us) - count(first, us)));
        // Not only as many points, but these very pieces. Of two that are worth the same one may stand for the other.
        const gone = (c: C): number[] => (['p', 'n', 'b', 'r', 'q'] as const).flatMap((k) => Array.from({ length: Math.max(0, first.findPiece({ type: k, color: c }).length - now.findPiece({ type: k, color: c }).length) }, () => V[k]));
        const theirs = gone(trap ? us : us === 'w' ? 'b' : 'w'), mine = gone(trap ? us === 'w' ? 'b' : 'w' : us); for (const r of won) expect(theirs, `${t.id} ${i} ${r}`).toContain(V[P[r]]); for (const r of lost) expect(mine, `${t.id} ${i} ${r}`).toContain(V[P[r]]);
      }
    }
    expect(all).toBeGreaterThan(1000); expect(soon).toBeGreaterThan(1000);
  });
  it('ein Zug gewinnt nur, was er selbst nimmt, auch wenn der Gegner danach noch mehr hergibt', () => {
    // The king takes a knight that nobody guards. Afterwards White gives up the rook as well, but that is another matter.
    const p = read('8/pp3r2/8/2p5/8/P6k/1PP1KpN1/5R2 b - - 0 55'), line = 'h3g2 f1f2 f7f2 e2d3 g2f1 d3c3'.split(' '), w = solution(p, line);
    expect(w.steps.map((s) => s.uci)).toEqual(['h3g2']); expect(w.steps[0]).toMatchObject({ text: 'Du schlägst den Springer auf g2. Er war nicht gedeckt.', hand: { won: ['knight'], lost: [], soon: false } });
    expect(explain(p, line).text).toBe('Du schlägst den Springer auf g2. Er war nicht gedeckt.');
    // A task in which both moves have to be found counts both.
    expect(solution(p, line, 3).steps.at(-1)!.hand).toMatchObject({ won: ['rook', 'knight'], lost: ['pawn'], soon: false });
  });
  it('was erst noch kommt, heißt auch so', () => {
    const p = read('4k3/8/8/1N6/8/8/r7/4K3 w - - 0 1'), q = read('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1'), line = ['b5c7', 'e8d7', 'c7a8'], w = solution(q, line);
    expect(solution(p, ['b5c7']).loot).toBeNull(); expect(w.steps.map((s) => s.hand)).toEqual([{ won: ['rook'], lost: [], soon: true }, { won: ['rook'], lost: [], soon: true }, { won: ['rook'], lost: [], soon: false }]);
    expect(explain(q, line).text).toBe('Dein Springer greift den König und den Turm gleichzeitig an. So gewinnst du den Turm.');
  });
  it('ohne sicheren Grund steht nur die Antwort da, sonst nichts', () => {
    const p = read(START), w = refutation(p, 'a2a3', ['e7e5', 'e2e4', 'g8f6']);
    expect(w).toMatchObject({ sure: false, loot: null, motif: null }); expect(w.steps.map((s) => s.uci)).toEqual(['a2a3', 'e7e5']);
    expect(upTo(p, ['e2e4', 'e7e5', 'g1f3'], 1).length).toBeGreaterThan(0);
  });
});

describe('Geschlagene Figuren', () => {
  it('stimmen nach jedem Zug mit dem überein, was wirklich geschlagen wurde', () => {
    let grown = 0;
    for (const line of games) {
      let p = read(START); const gone: Record<C, PieceSymbol[]> = { w: [], b: [] }; let strange = false;
      for (const [i, x] of replay(START, line).entries()) {
        p = after(p, line[i]!);
        // A piece that once was a pawn is missing as a pawn afterwards. Which one it was nobody can see on the board.
        if (x.grows) { strange = true; grown++; }
        if (x.took) gone[x.by === 'w' ? 'b' : 'w'].push(x.took);
        for (const [side, c, d] of [['white', 'w', 'b'], ['black', 'b', 'w']] as const) {
          const t = taken(p, side);
          expect(t.more, line.slice(0, i + 1).join(' ')).toBe(count(x.is, c));
          if (strange) continue;
          expect(t.mine.map((r) => P[r]).sort()).toEqual([...gone[c]].sort()); expect(t.theirs.map((r) => P[r]).sort()).toEqual([...gone[d]].sort());
        }
      }
    }
    expect(grown).toBeGreaterThan(3);
    // Right after a promotion the pawn counts as what it became, not as taken.
    expect(taken(read('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'), 'white').mine.filter((r) => r === 'pawn')).toHaveLength(7);
    expect(taken(read('Q3k3/8/8/8/8/8/PPPPPPP1/RNBQKBNR b KQ - 0 1'), 'white').mine).toEqual([]);
  });
});

describe('Partie ansehen', () => {
  const base = { start: START, side: 'white', times: [], foe: 'emil', strength: 900, rated: false, day: 1, score: 0, end: 'mate' } as unknown as Game;
  it('erzählt jeden Zug, Zeichen stehen nur an wenigen Stellen', () => {
    for (const line of games.slice(0, 12)) {
      const at = Math.min(6, line.length - 1) & ~1, g: Game = { ...base, moves: line, curve: line.map((_, i) => 50 + (i % 5)).concat(50), signs: [{ n: at, is: 'fehler' }, { n: at + 1, is: 'stark' }] }, list = story(g, 'Emil'), all = replay(START, line);
      expect(list).toHaveLength(line.length);
      for (const [i, b] of list.entries()) {
        expect(new Other(fenOf(b.to)).fen()).toBe(all[i]!.is.fen()); expect(b.n).toBe(Math.floor(i / 2) + 1); expect(b.own).toBe(i % 2 === 0);
        expect(b.sign).toBe(i === at ? 'fehler' : i === at + 1 ? 'stark' : undefined); expect(b.stand).toBe(g.curve![i + 1]); expect(b.text).not.toMatch(SIGNS);
        if (/^(Du|Emil): /.test(b.text)) expect(b.text.startsWith(b.own ? 'Du: ' : 'Emil: ')).toBe(true); else expect(untrue(b.text, all, i, 'w').bad).toEqual([]);
      }
      expect(entry(g)).toBe(at);
    }
  });
  it('kommt mit alten und beschädigten Partien zurecht', () => {
    const old: Game = { ...base, moves: ['e2e4', 'e7e5', 'g1f3'] };
    expect(story(old, 'Emil').map((b) => b.text)).toEqual(['Du: Bauer nach e4.', 'Emil: Bauer nach e5.', 'Du: Springer nach f3.']); expect(entry(old)).toBe(2);
    expect(story({ ...old, moves: ['e2e4', 'e2e4'] }, 'Emil')).toHaveLength(1);
    // Before signs were stored a game still knew the places of its look back.
    const stops = { ...old, stops: [{ ply: 2, turning: true, own: { why: 'Auf f3 schlägt die Dame deinen Springer.' } }] } as unknown as Game;
    expect(story(stops, 'Emil')[2]).toMatchObject({ sign: 'fehler', text: 'Auf f3 schlägt die Dame deinen Springer.' }); expect(entry(stops)).toBe(2);
  });
  it('jedes Zeichen hat ein Wort', () => { for (const k of KINDS) expect(CALLED[k].length, k).toBeGreaterThan(4); });
  it('Felder heißen überall gleich', () => { expect(makeSquare(0) as Sq).toBe('a1'); });
});
