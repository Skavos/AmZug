import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Bank, FORGOTTEN, near } from '../src/core/bank.ts';
import { after, fenOf, moves, read } from '../src/core/chess.ts';
import { PARTS } from '../src/core/parts.ts';
import { makeFocus, makeRound, solved, TARGET } from '../src/core/plan.ts';
import { rng } from '../src/core/rng.ts';
import { fresh, type Save } from '../src/core/save.ts';
import { newSkill } from '../src/core/skill.ts';
import { BAND, LOW, PART, shelfOf, wanted } from '../src/core/stock.ts';
import { trickOf, type Task } from '../src/core/tasks.ts';
import { blame, explain, fails, NAME, type Motif } from '../src/core/why.ts';
import { bank, DAY, MON, solves } from './helpers.ts';

/** The supply: further tasks in small files that the app fetches when they are needed. */
const DIR = new URL('../public/nachschub/', import.meta.url), files = readdirSync(DIR).map((f) => f.replace('.tsv', '')), text = (f: string): string => readFileSync(new URL(`${f}.tsv`, DIR), 'utf8');
const base = bank(), packs = new Map(files.map((f) => [f, Bank.read(text(f)).all] as const)), all = [...packs.values()].flat();

describe('Der Nachschub', () => {
  it('liegt genau dort, wo die App ihn sucht', () => { expect(files.sort()).toEqual(Object.entries(PARTS).flatMap(([s, n]) => Array.from({ length: n }, (_, i) => `${s}-${i}`)).sort()); });
  it('jede Datei ist klein, voll und enthält nur, was darauf steht', () => {
    for (const [f, list] of packs) { expect(statSync(new URL(`${f}.tsv`, DIR)).size, f).toBeLessThan(90_000); expect(list.length, f).toBeLessThanOrEqual(PART * 1.5); expect(new Set(list.map(shelfOf)), f).toEqual(new Set([f.replace(/-\d+$/, '')])); }
  });
  it('bringt viel Neues: keine Aufgabe doppelt, keine gab es schon, auch nicht mit derselben Stellung', () => {
    const at = (t: Task): string => `${t.fen.split(' ').slice(0, 2).join(' ')} ${t.line[0]}`, old = new Set(base.all.flatMap((t) => [t.id, at(t)]));
    expect(all.length).toBeGreaterThan(60_000); expect(new Set(all.map((t) => t.id)).size).toBe(all.length); expect(new Set(all.map(at)).size).toBe(all.length); expect(all.filter((t) => old.has(t.id) || old.has(at(t))).length).toBe(0);
  });
  it('alle Züge gehen, und jeder Satz lässt sich aus dem Brett berechnen', () => {
    const r = rng(3), some = all.filter(() => r() < 0.12); expect(some.length).toBeGreaterThan(6000);
    for (const t of some) {
      let pos = read(t.fen); const at = [pos]; for (const m of t.line) { expect(moves(pos), `${t.id} ${t.fen} ${m}`).toContain(m); pos = after(pos, m); at.push(pos); }
      const said = t.kind === 'chance' ? explain(at[1]!, t.line.slice(1)) : blame(fails(at[1]!, t.line[1]!, t.line.slice(2)), 'x');
      expect(said.text, `${t.id} ${fenOf(at[1]!)} ${t.line.join(' ')}`).toMatch(/\.$/); if (t.kind === 'trap') { expect(t.safe!.length, t.id).toBeGreaterThan(0); expect(t.safe, t.id).not.toContain(t.line[1]); for (const m of t.safe!) expect(moves(at[1]!), t.id).toContain(m); }
    }
  });
});

describe('Was die App holt', () => {
  const as = (m: number): Save => ({ ...fresh(), placed: m, skill: newSkill(m) }), motifs = Object.keys(NAME).filter((m) => Object.keys(PARTS).some((x) => x.startsWith(`${m}-`))) as Motif[];
  it('am Anfang nichts, denn es ist genug da', () => { for (const m of [700, 1000, 1400]) expect(wanted(newSkill(m), 0.75, {}, base, new Set(), ['fork', 'free', 'mate'])).toEqual([]); });
  it('sobald die Aufgaben eines Motivs zur Neige gehen, genau dieses Motiv in der passenden Schwere', () => {
    const s = as(1000), x = near(s.skill, 'fork', 0.75, 'chance'), seen = Object.fromEntries(base.all.filter((t) => t.motif === 'fork').map((t) => [t.id, 1])), w = wanted(s.skill, 0.75, seen, base, new Set());
    expect(w.some((f) => f.startsWith('fork-'))).toBe(true); for (const f of w.filter((y) => y.startsWith('fork-'))) { const low = Number(f.split('-')[1]); expect(low).toBeLessThan(x.high); expect(low + BAND).toBeGreaterThan(x.low); }
    expect(wanted(s.skill, 0.75, seen, base, new Set(w))).not.toEqual(w);
  });
  it.each([[800], [1050], [1500]])('wer mit Stärke %s ein halbes Jahr jeden Tag 24 Aufgaben löst, bekommt keine Chance zweimal als neu, und immer sind Fallen dabei', (m) => {
    const b = bank(), have = new Set<string>(), r = rng(m), p = { m, by: {} }; let s = as(m); const shown = new Map<string, number>(); let again = 0, n = 0, hit = 0, traps = 0, late = 0;
    for (let d = 0; d < 180; d++) for (let k = 0; k < 3; k++) {
      const now = MON + d * DAY + k * 6e5, only = k === 2 ? motifs.slice(d % motifs.length, (d % motifs.length) + 2) : undefined;
      for (const f of wanted(s.skill, TARGET[s.ease], s.seen, b, have, only).slice(0, 3)) { b.add(text(f)); have.add(f); }
      for (const it of only ? makeFocus(s, b, only, now, r) : makeRound(s, b, now, r)) {
        if (it.k !== 'task') continue; const right = r() < solves(p, it.task);
        if (!it.back) { const was = shown.get(it.task.id); if (was !== undefined) { if (it.task.kind === 'trap') expect(d - was).toBeGreaterThanOrEqual(FORGOTTEN); else again++; } shown.set(it.task.id, d); n++; hit += +right; if (!only && d > 120) { late++; traps += +(it.task.kind === 'trap'); } }
        s = solved(s, it, { right, helped: false, seconds: 9 }, now);
      }
    }
    expect(n).toBeGreaterThan(3000); expect(again).toBe(0); expect(hit / n).toBeGreaterThan(0.66); expect(hit / n).toBeLessThan(0.84);
    // Without traps there would always be something to win, and knowing that is half the answer. One in three is asked for, fewer fit.
    expect(traps / late).toBeGreaterThan(m < 900 ? 0.1 : 0.14);
    // What was fetched for it is a few photos' worth at most, not the whole supply.
    expect([...have].reduce((x, f) => x + statSync(new URL(`${f}.tsv`, DIR)).size, 0)).toBeLessThan(6e6);
  });
  it('was dazukam, wird auch gefunden, genau wie in einer Sammlung, die von Anfang an so groß war', () => {
    const some = bank(), whole = new Bank([...base.all, ...all]); for (const f of files) some.add(text(f));
    for (const m of [700, 1000, 1400]) for (const kind of ['chance', 'trap'] as const) expect(some.pick(newSkill(m), {}, { target: 0.75, kind }, rng(m))?.id).toBe(whole.pick(newSkill(m), {}, { target: 0.75, kind }, rng(m))?.id);
    const gone = Object.fromEntries(base.all.map((t) => [t.id, 1])); expect(some.pick(newSkill(1000), gone, { target: 0.75, kind: 'trap' }, rng(1))?.extra).toBe(true);
  });
  it('derselbe Trick kommt auch im Nachschub oft genug vor', () => { const n = new Map<string, number>(); for (const t of all) n.set(trickOf(t), (n.get(trickOf(t)) ?? 0) + 1); expect([...n.values()].filter((x) => x >= LOW).length).toBeGreaterThan(20); });
});
