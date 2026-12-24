import { afterAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { after, fenOf, keyOf, parseSan, read, START, uciOf, type Chess, type NormalMove } from '../src/core/chess.ts';
import { fits, OPENINGS } from '../src/core/openings.ts';
import { nodeAt, readLine } from '../src/core/repertoire.ts';
import { win } from '../src/core/win.ts';
import { attacks, between, kingAttacks } from 'chessops/attacks';
import { SquareSet } from 'chessops/squareSet';
import { parseSquare } from 'chessops/util';
import { Stock } from '../tools/engines.ts';

describe('Eröffnungen', () => {
  for (const o of OPENINGS) for (const l of o.lines) it(`${o.name}, ${l.name}: alle Züge gehen, jeder eigene hat einen Grund`, () => {
    const steps = readLine(l.moves);
    steps.forEach((s, i) => { expect(!!s.why, `${s.san}`).toBe((i % 2 === 0) === (o.side === 'white')); if (s.why) { expect(s.why.endsWith('.')).toBe(true); expect(s.why.length).toBeLessThan(110); } });
  });
  it('dieselbe Stellung hat überall denselben Zug, außer wo man wählt', () => {
    for (const play of [{ white: 'e4', black: 'e5' }, { white: 'd4', black: 'c6' }] as const) { const seen = new Map<string, string>();
    for (const o of OPENINGS.filter((x) => fits(x, play))) for (const l of o.lines) {
      let pos = read(START);
      for (const s of readLine(l.moves)) {
        const uci = uciOf(pos, parseSan(pos, s.san) as NormalMove), key = `${o.side} ${fenOf(pos).split(' ').slice(0, 4).join(' ')}`;
        if (s.why) { expect(seen.get(key) ?? uci, `${l.name} ${s.san}`).toBe(uci); seen.set(key, uci); }
        pos = after(pos, uci);
      }
    } }
  });
  it('jede Wahl hat eine Antwort auf jeden ersten Zug, der oft vorkommt', () => {
    for (const play of [{ white: 'e4', black: 'e5' }, { white: 'd4', black: 'c6' }] as const) {
      const start = read(START), me = nodeAt('white', keyOf(start), play)!, now = after(start, me.move);
      expect(me.move).toBe(play.white === 'e4' ? 'e2e4' : 'd2d4');
      for (const san of play.white === 'e4' ? ['e5', 'c5', 'e6', 'c6', 'd5', 'd6', 'Nf6', 'g6'] : ['d5', 'Nf6', 'e6', 'c5', 'f5', 'd6', 'g6', 'e5']) expect(nodeAt('white', keyOf(after(now, uciOf(now, parseSan(now, san) as NormalMove))), play), san).toBeTruthy();
      for (const uci of ['e2e4', 'd2d4', 'c2c4', 'g1f3', 'b2b3']) expect(nodeAt('black', keyOf(after(start, uci)), play), uci).toBeTruthy();
      expect(nodeAt('black', keyOf(after(start, 'e2e4')), play)!.move).toBe(play.black === 'e5' ? 'e7e5' : 'c7c6');
    }
  });
});

/** What a reason claims is looked up on the board, square by square. */
describe('Eröffnungen: die Gründe stimmen', () => {
  const sq = (s: string): number => parseSquare(s)!, bad: string[] = [];
  let checked = 0;
  for (const o of OPENINGS) for (const l of o.lines) {
    let pos = read(START);
    for (const s of readLine(l.moves)) {
      const m = parseSan(pos, s.san) as NormalMove, uci = uciOf(pos, m), next = after(pos, uci), me = o.side, foe = me === 'white' ? 'black' : 'white', say = (t: string): void => { bad.push(`${o.name}, ${l.name}, ${s.san}: ${t}`); };
      const by = (p: Chess, to: number, c: 'white' | 'black') => p.kingAttackers(to, c, p.board.occupied).union(p.board.king.intersect(p.board[c]).intersect(kingAttacks(to))), hits = (p: Chess, to: number, c: 'white' | 'black'): number => by(p, to, c).size();
      const why = s.why ?? '';
      const to = uci === 'e1g1' || uci === 'e8g8' ? -1 : sq(uci.slice(2, 4)), role = to >= 0 ? next.board.getRole(to) : undefined;
      /** Behind it on the same line counts as well, that is how people say it. */
      const does = (t: string): boolean => by(next, sq(t), me).has(to) || hits(next, sq(t), me) > hits(pos, sq(t), me) || (role !== undefined && role !== 'pawn' && role !== 'knight' && attacks({ role, color: me }, to, SquareSet.empty()).has(sq(t)));
      for (const t of [...why.matchAll(/(?:Deckt|deckt) ((?:[a-h][1-8](?:, | und )?)+)/g)]) for (const x of t[1]!.match(/[a-h][1-8]/g)!) { checked++; if (!does(x) || next.board[foe].has(sq(x))) say(`deckt ${x} nicht`); }
      for (const t of [...why.matchAll(/(?:[Gg]reift|zielt|Zielt|schaut) (?:auf |damit )?((?:[a-h][1-8](?:, | und )?)+)/g)]) for (const x of t[1]!.match(/[a-h][1-8]/g)!) { checked++; if (!does(x)) say(`greift ${x} nicht an`); }
      const role2 = /[Gg]reift (?:den |die )?(Dame|Läufer|Springer|Turm|Läufer c8|Springer an)/.exec(why)?.[1];
      if (role2) { checked++; const r = ({ Dame: 'queen', 'Läufer': 'bishop', Springer: 'knight', Turm: 'rook' } as const)[role2 as 'Dame']!; if (![...next.board.pieces(foe, r)].some((x) => hits(next, x, me) > hits(pos, x, me) || by(next, x, me).has(to))) say(`greift ${role2} nicht an`); }
      if (/[Ff]esselt/.test(why)) { checked++; const line = ['king', 'queen'].some((r) => [...next.board.pieces(foe, r as 'king')].some((k) => between(to, k).intersect(next.board.occupied).size() === 1 && between(to, k).intersect(next.board[foe]).size() === 1)); if (!line) say('fesselt nichts'); }
      for (const t of [...why.matchAll(/öffnet (?:den Läufer|Dame und Läufer|den Läufer) ?([a-h][1-8])?/g)]) { checked++; const free = (p: Chess): number => [...p.board.bishop.intersect(p.board[me])].reduce((n, x) => n + p.dests(x).size(), 0); const q = read(fenOf(next).replace(/ [wb] /, me === 'white' ? ' w ' : ' b ').replace(/ [a-h][36] /, ' - ')); if (free(q) <= free(pos)) say('öffnet keinen Läufer'); if (t[1] && next.board.getRole(sq(t[1])) !== 'bishop') say(`kein Läufer auf ${t[1]}`); }
      if (/König kommt in Sicherheit/.test(why)) { checked++; if (!/O-O/.test(s.san)) say('ist keine Rochade'); }
      if (/Macht die Rochade frei/.test(why)) { checked++; const home = me === 'white' ? ['f1', 'g1'] : ['f8', 'g8']; if (home.some((x) => next.board.occupied.has(sq(x)))) say('Rochade ist nicht frei'); }
      if (/Gibt dem Läufer (\w\d) das Feld (\w\d)|Gibt dem Läufer das Feld (\w\d)/.test(why)) { checked++; const x = /das Feld (\w\d)/.exec(why)![1]!; const q = read(fenOf(next).replace(/ [wb] /, me === 'white' ? ' w ' : ' b ').replace(/ [a-h][36] /, ' - ')); if (![...next.board.pieces(me, 'bishop')].some((b) => q.dests(b).has(sq(x)))) say(`Läufer kommt nicht nach ${x}`); }
      pos = next;
    }
  }
  it('deckt, greift an, fesselt, öffnet und rochiert, wie es dasteht', () => { expect(checked).toBeGreaterThan(150); expect([...new Set(bad)]).toEqual([]); });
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
