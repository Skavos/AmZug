import { readdirSync, readFileSync } from 'node:fs';
import { Chess as Other, type Color as C, type PieceSymbol, type Square as Sq } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { unpack } from '../src/core/bank.ts';
import { after, fenOf, makeSquare, read, say, type Role } from '../src/core/chess.ts';
import { achieves, blame, explain, fails, later, warn, type Claim } from '../src/core/why.ts';

/**
 * Everything the app says about a move is checked here with another chess library that knows nothing of ours.
 * Checked on every task that comes with the app, for the good move as well as for the mistake.
 */
const P: Record<Role, PieceSymbol> = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const V: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const flip = (c: C): C => (c === 'w' ? 'b' : 'w'), sq = (s: number): Sq => makeSquare(s) as Sq;
const go = (g: Other, uci: string): void => { g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) }); };
const count = (g: Other, c: C): number => g.board().flat().reduce((s, x) => s + (x ? (x.color === c ? 1 : -1) * V[x.type] : 0), 0);
const isAt = (g: Other, s: Sq, r: Role, c: C): boolean => { const p = g.get(s); return p?.type === P[r] && p.color === c; };
const isRole = (g: Other, s: Sq, r: PieceSymbol, c: C): boolean => { const p = g.get(s); return p?.type === r && p.color === c; };
const takes = (g: Other, s: Sq): boolean => g.moves({ verbose: true }).some((m) => m.to === s && m.captured);
/** The same position with the other side to move. */
const passed = (g: Other): Other | null => { const f = g.fen().split(' '); f[1] = flip(g.turn()); f[3] = '-'; try { return new Other(f.join(' ')); } catch { return null; } };

/** `line` starts with the move the claim is about. Returns what is wrong, or nothing. */
function wrong(c: Claim, fen: string, line: readonly string[], paid = 0): string | null {
  const a = new Other(fen), us = a.turn(), them = flip(us), b = new Other(fen);
  go(b, line[0]!);
  const all = new Other(fen); const states = [new Other(fen)];
  for (const m of line) { go(all, m); states.push(new Other(all.fen())); }
  const first = line[0]!.slice(0, 2) as Sq, to = line[0]!.slice(2, 4) as Sq, ok = (x: boolean, why: string): string | null => (x ? null : why);
  switch (c.k) {
    case 'mate': return ok(all.isCheckmate() && line.length === c.n * 2 - 1, 'kein Matt nach so vielen Zügen');
    case 'mating': return null;
    case 'smothered': case 'backRank': {
      const k = sq(c.king), f = k.charCodeAt(0), r = Number(k[1]);
      if (!isAt(all, k, 'king', them)) return 'kein König';
      const around: Sq[] = [];
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { const g = f + x, h = r + y; if ((x || y) && g > 96 && g < 105 && h > 0 && h < 9) around.push(`${String.fromCharCode(g)}${h}` as Sq); }
      if (c.k === 'smothered') return ok(around.every((s) => all.get(s)?.color === them), 'nicht erstickt');
      return ok(r === (them === 'w' ? 1 : 8) && around.filter((s) => Number(s[1]) !== r).every((s) => all.get(s)?.color === them), 'keine Grundreihe');
    }
    case 'free': return ok(isAt(a, sq(c.sq), c.role, them) && a.attackers(sq(c.sq), them).length === 0 && !takes(b, to), 'war gedeckt');
    case 'dear': return ok(isAt(a, sq(c.sq), c.role, them) && isAt(a, first, c.by, us) && V[P[c.role]] > V[P[c.by]], 'kein guter Tausch');
    case 'fork': return ok(new Set(c.targets.map((t) => t.sq)).size > 1 && c.targets.every((t) => isAt(b, sq(t.sq), t.role, them) && b.attackers(sq(t.sq), us).includes(sq(c.by))) && sq(c.by) === to, 'greift nicht beide an');
    case 'pin': case 'skewer': {
      if (!isAt(b, sq(c.front), c.frontRole, them) || !isAt(b, sq(c.back), c.backRole, them) || !b.attackers(sq(c.front), us).includes(sq(c.by)) || b.attackers(sq(c.back), us).includes(sq(c.by))) return 'steht nicht so';
      const x = new Other(b.fen());
      x.remove(sq(c.front));
      if (!x.attackers(sq(c.back), us).includes(sq(c.by))) return 'nicht auf einer Linie';
      return ok(c.k === 'pin' ? c.backRole === 'king' || V[P[c.backRole]] > V[P[c.frontRole]] : c.frontRole === 'king' || V[P[c.frontRole]] > V[P[c.backRole]], 'falsch herum');
    }
    case 'tied': return ok(a.attackers(sq(c.target), them).includes(sq(c.guard)) && isAt(a, sq(c.guard), c.role, them) && !takes(b, to) && c.back === 'king', 'kann doch schlagen');
    case 'discovered': return ok(b.attackers(sq(c.target), us).includes(sq(c.by)) && !a.attackers(sq(c.target), us).includes(sq(c.by)) && isAt(b, sq(c.target), c.targetRole, them) && isAt(b, sq(c.by), c.role, us), 'kein Abzug');
    case 'double': { const k = b.board().flat().find((x) => x?.type === 'k' && x.color === them)!.square; return ok(b.attackers(k, us).length > 1, 'kein Doppelschach'); }
    case 'guardGone': { const s = states[2]!; const at = (c.role === 'pawn' && first[0] !== to[0] && !a.get(to) ? `${to[0]}${first[1]}` : to) as Sq; return ok(isAt(a, at, c.role, them) && a.attackers(sq(c.target), them).includes(at) && Boolean(s.get(sq(c.target))), 'hat nicht gedeckt'); }
    case 'trapped': return ok(isAt(b, sq(c.sq), c.role, them) && b.moves({ square: sq(c.sq), verbose: true }).every((m) => { const x = new Other(b.fen()); x.move(m); return takes(x, m.to); }) && b.attackers(sq(c.sq), us).length > 0, 'hat ein sicheres Feld');
    case 'promotes': return ok(line.some((m, i) => i % 2 === 0 && m[4] === P[c.role]), 'wird nicht umgewandelt');
    // A pawn taken in passing disappears from beside the square the other pawn lands on.
    case 'offer': return ok(isAt(b, to, c.role, us) && states[2]!.get(to)?.color !== us, 'wird nicht genommen');
    case 'wins': {
      const sum = (r: Role[]): number => r.reduce((s, x) => s + V[P[x]], 0), told = sum(c.won) - sum(c.lost);
      return ok(told > 0 && states.some((s) => count(s, us) - count(a, us) - paid === told), 'Rechnung stimmt nicht');
    }
    case 'stepped': return ok(isAt(a, sq(c.sq), c.role, them) && isAt(a, first, c.by, us) && to === sq(c.sq), 'schlägt das nicht');
    // Both need the position before the mistake and are checked below.
    case 'left': case 'ignored': return null;
  }
}
/**
 * `PART=2/4` checks only every fourth task, so four of them can run side by side. Without it all are checked. Of the
 * supply it is every twentieth, or all of them with `SUPPLY=1`, which is due whenever the files are made anew.
 */
const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number) as [number, number];
const rows = (f: string): string[] => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8').trim().split('\n');
const more = readdirSync(new URL('../public/nachschub/', import.meta.url)).flatMap((f) => rows(`nachschub/${f}`)).filter((_, i) => i % Number(process.env.SUPPLY ?? 20) === 0);
const tasks = [...rows('aufgaben.tsv'), ...more].filter((_, i) => i % parts === part - 1).map(unpack);

// Every sentence of more than 20,000 tasks takes a few minutes.
describe('Was die App über Züge sagt, stimmt', { timeout: 400_000 }, () => {
  it('es gibt genug Aufgaben für die Prüfung', () => { expect(tasks.length).toBeGreaterThan(500); });
  it('gute Züge', () => {
    const bad: string[] = [];
    for (const t of tasks) {
      const pos = after(read(t.fen), t.line[0]!), line = t.kind === 'chance' ? t.line.slice(1) : null;
      if (!line) continue;
      const first = achieves(pos, line), then = later(pos, line, first);
      for (const c of first) { const w = wrong(c, fenOf(pos), line); if (w) bad.push(`${t.id} ${fenOf(pos)} ${line.join(' ')} ${JSON.stringify(c)}: ${w}`); }
      // The reason that lies in a later move, checked from there.
      if (then) { const p = line.slice(0, then.at).reduce((q, m) => after(q, m), pos), l = line.slice(then.at); for (const c of then.claims) { const w = wrong(c, fenOf(p), l); if (w) bad.push(`${t.id} später ${fenOf(p)} ${l.join(' ')} ${JSON.stringify(c)}: ${w}`); } }
    }
    expect(bad).toEqual([]);
  });
  it('Fehler, auch die des Gegners', () => {
    const bad: string[] = [];
    for (const t of tasks) {
      const before = t.kind === 'chance' ? read(t.fen) : after(read(t.fen), t.line[0]!), uci = t.line[t.kind === 'chance' ? 0 : 1]!, line = t.line.slice(t.kind === 'chance' ? 1 : 2);
      const a = new Other(fenOf(before)), me = a.turn(), b = new Other(fenOf(before)); go(b, uci);
      const paid = -(count(a, me) - count(b, me)) * +!uci[4];
      for (const c of fails(before, uci, line)) {
        let w: string | null;
        if (c.k === 'left') { const from = uci.slice(0, 2) as Sq, to = uci.slice(2, 4) as Sq; w = isAt(a, from, c.role, me) && a.attackers(sq(c.target), me).includes(from) && !b.attackers(sq(c.target), me).includes(to) && isAt(b, sq(c.target), c.targetRole, me) ? null : 'hat nicht gedeckt'; }
        else if (c.k === 'ignored') { const x = passed(a); w = x && takes(x, sq(c.sq)) && isAt(a, sq(c.sq), c.role, me) ? null : 'war nicht angegriffen'; }
        else w = wrong(c, b.fen(), line, paid);
        if (w) bad.push(`${t.id} ${fenOf(before)} ${uci} ${line.join(' ')} ${JSON.stringify(c)}: ${w}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('jeder Satz passt zum Brett: Züge gibt es wirklich, Figuren stehen auf ihrem Feld und gehören dem, der genannt wird', () => {
    const ROLE: Record<string, PieceSymbol> = { Bauer: 'p', Bauern: 'p', Springer: 'n', Läufer: 'b', Turm: 'r', Dame: 'q', König: 'k' }, LETTER: Record<string, string> = { N: 'S', B: 'L', R: 'T', Q: 'D', K: 'K' };
    const bad: string[] = []; let named = 0, moves = 0, bare = 0;
    for (const t of tasks) {
      const pos = after(read(t.fen), t.line[0]!), mine = pos.turn[0] as C, trap = t.kind === 'trap', line = t.line.slice(1);
      const said = trap ? blame(fails(pos, line[0]!, line.slice(1)), say(after(pos, line[0]!), line[1]!)).text : explain(pos, line).text;
      const warned = trap ? warn(fails(pos, line[0]!, line.slice(1)), say(pos, line[0]!), say(after(pos, line[0]!), line[1]!)) : '';
      if (/^Du gewinnst/.test(said)) bare++;
      // Every position of the line with the move that leads on, as the other library writes it.
      const g = new Other(fenOf(pos)), steps: { san: string; was: Other; is: Other }[] = [];
      for (const u of line) { const was = new Other(g.fen()); go(g, u); steps.push({ san: g.history().at(-1)!.replace(/[NBRQ]/g, (x) => LETTER[x]!).replace(/[+#]/g, ''), was, is: new Other(g.fen()) }); }
      for (const text of [said, warned]) for (const sentence of text.split(/(?<=\.) /).filter(Boolean)) {
        const sans = [...sentence.matchAll(/(?<![\wäöüß])(?:O-O(?:-O)?|[SLTDK]?[a-h]?[1-8]?x?[a-h][1-8](?:=[SLTD])?)(?![\w])/g)].filter((m) => !/(?:auf|Auf) $/.test(sentence.slice(0, m.index))).map((m) => m[0]);
        const at = sans.map((m) => steps.findIndex((x) => x.san === m));
        moves += sans.length;
        if (at.includes(-1)) { bad.push(`${t.id} ${sentence}: den Zug gibt es nicht`); continue; }
        // A move can come twice in a line, then either of them may be meant.
          const near = (at.length ? steps.filter((x) => x.san === sans[0]) : steps.slice(0, 2)).flatMap((x) => [x.was, x.is]);
        for (const m of sentence.matchAll(/(dein(?:en?)?|de[rn]|die) (Bauern?|Springer|Läufer|Turm|Dame|König)\b(?: auf ([a-h][1-8]))?/gi)) {
          const own = /^dein/i.test(m[1]!) ? mine : flip(mine), role = ROLE[m[2]!]!, on = m[3] as Sq | undefined; named++;
          if (!near.some((b) => (on ? isRole(b, on, role, own) : b.board().flat().some((x) => x?.type === role && x.color === own)))) bad.push(`${t.id} ${sentence}: ${m[0]}`);
        }
      }
    }
    expect(bad.slice(0, 12)).toEqual([]);
    expect(named).toBeGreaterThan(5000 / parts); expect(moves).toBeGreaterThan(5000 / parts);
    // Only a few tasks where nothing but the result can be said for certain.
    expect(bare / tasks.length).toBeLessThan(0.05);
  });
  it('jede Aufgabe hat einen Satz, ohne Reste von Platzhaltern', () => {
    for (const t of tasks) {
      const pos = after(read(t.fen), t.line[0]!), s = t.kind === 'chance' ? explain(pos, t.line.slice(1)) : blame(fails(pos, t.line[1]!, t.line.slice(2)), 'Dxh7#');
      expect(s.text.length, t.id).toBeGreaterThan(8);
      expect(s.text).not.toMatch(/undefined|null|NaN| {2}/);
      expect(s.text.split(/(?<=[.!?]) /).length, s.text).toBeLessThanOrEqual(3);
    }
  });
});
