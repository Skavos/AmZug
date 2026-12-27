/**
 * Makes the supply of further tasks (`public/nachschub/`), which the app loads bit by bit. Two sources, both CC0 from
 * https://database.lichess.org: puzzles whose difficulty was measured with people, and games of people with an analysis,
 * where somebody made a serious mistake.
 * `node tools/more.ts pool <puzzle.csv.zst> <pool.jsonl>` picks well-tested puzzles, evenly over themes and difficulty.
 * `node tools/more.ts spots <games.pgn.zst> <spots.jsonl> <most>` collects positions before a serious mistake. No names.
 * `node tools/more.ts check <pool.jsonl> <out.jsonl> <seconds>` looks at each with the engine and the app's own sentences.
 * `node tools/more.ts traps <spots.jsonl> <out.jsonl> <seconds>` the same for traps. Both can be repeated until nothing is left.
 * `node tools/more.ts write <out.jsonl> …` sorts everything that holds into small files.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pack } from '../src/core/bank.ts';
import { after, ending, fenOf, keyOf, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { rng, shuffle } from '../src/core/rng.ts';
import { BAND, PART, shelfOf } from '../src/core/stock.ts';
import type { Task } from '../src/core/tasks.ts';
import { blame, explain, fails } from '../src/core/why.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { parse, rows, THEMES, type Raw } from './lichess.ts';
import { inGames, levelOfTrap } from './levels.ts';
import { played } from './people.ts';
import { NETS, trap } from './tasks.ts';

const OUT = new URL('../public/nachschub/', import.meta.url), OLD = new URL('../public/aufgaben.tsv', import.meta.url), BAD = new URL('../data/nachschub-aussortiert.txt', import.meta.url);
/** How many of a theme are looked at per level. Themes and the app's motifs are not the same: of the pins only one in six ends up as one. */
const LOOK: Record<string, number> = { smotheredMate: 1000, doubleCheck: 650, backRankMate: 800, trappedPiece: 2200, skewer: 1500, capturingDefender: 1100, discoveredAttack: 1500, promotion: 1800, deflection: 200, pin: 2600, attraction: 70, fork: 1800, sacrifice: 700, mateIn1: 280, mateIn2: 280, mateIn3: 280, hangingPiece: 850, pawnEndgame: 100, rookEndgame: 100, endgame: 70, middlegame: 140, opening: 100 };
const often = (level: number): boolean => level >= 400 && level < 1800;
/** Most of one motif and level. Enough for years where most of the practice happens. */
const most = (level: number): number => (often(level) ? 1200 : 400);
interface Spot { id: string; h: string[]; last: string; at: number; /** What was played. */ uci: string }
const lines = (f: string): string[] => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);
const known = (): Set<string> => new Set(lines(OLD.pathname).map((l) => { const [, , fen, m] = l.split('\t') as string[]; return keyOf(after(read(fen!), m!.split(' ')[0]!)); }));
/** 53 bits from the position, so the same task keeps its name whenever this runs. */
function name(t: Pick<Task, 'fen' | 'line'>): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of t.fen + t.line[0]) { const x = c.charCodeAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `n${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

if (isMainThread && import.meta.main) {
  const [what, from, to, n] = process.argv.slice(2) as [string, string, string, string?];
  if (what === 'pool') {
    const pools = new Map<string, { n: number; list: Raw[] }>(), r = rng(20261227); let all = 0, good = 0;
    for (const l of rows(from)) {
      const raw = parse(l); all++;
      // Who only gets away with a draw has no win to explain.
      if (!raw || raw.themes.includes('equality')) continue;
      good++;
      const theme = THEMES.find((t) => raw.themes.includes(t)), band = Math.floor(inGames(raw.rating) / BAND); if (!theme || band < 1 || band > 11) continue;
      const key = `${theme}:${band}`, each = Math.round(LOOK[theme]! * (often(band * BAND) ? 1 : 0.3)), x = pools.get(key) ?? { n: 0, list: [] };
      x.n++; if (x.list.length < each) x.list.push(raw); else { const k = Math.floor(r() * x.n); if (k < each) x.list[k] = raw; } pools.set(key, x);
    }
    // Evenly mixed, so an unfinished check still has something of everything.
    const out = [...pools.values()].flatMap((x) => x.list.map((raw, i) => ({ raw, at: i / x.list.length }))).sort((a, b) => a.at - b.at).map((x) => x.raw);
    writeFileSync(to, out.map((x) => JSON.stringify(x)).join('\n') + '\n');
    console.log(`${all} gelesen, ${good} gut geprüft, ${out.length} ausgewählt`);
  } else if (what === 'spots') {
    const out: string[] = []; let g = 0;
    for (const x of played(from)) {
      if (out.length >= Number(n)) break;
      g++; let pos = read(START); const h = [fenOf(pos)], ucis: string[] = [];
      try { for (const san of x.sans) { const m = uciOf(pos, parseSan(pos, san) as NormalMove); ucis.push(m); pos = after(pos, m); h.push(fenOf(pos)); } } catch { continue; }
      const worst: { i: number; lost: number }[] = [];
      for (let i = 5; i + 1 < x.points.length && i < ucis.length; i++) {
        const white = i % 2 === 0, me = white ? x.points[i]! : 100 - x.points[i]!, then = white ? x.points[i + 1]! : 100 - x.points[i + 1]!, was = white ? x.points[i - 1]! : 100 - x.points[i - 1]!;
        // A mistake of the opponent just before would make it a missed chance and no trap.
        if (me >= 30 && me <= 96 && me - then >= 16 && me - was < 10) worst.push({ i, lost: me - then });
      }
      for (const { i } of worst.sort((a, b) => b.lost - a.lost).slice(0, 3)) out.push(JSON.stringify({ id: `${g}.${i}`, h: [h[i - 1]!, h[i]!], last: ucis[i - 1]!, at: i, uci: ucis[i]! } satisfies Spot));
    }
    writeFileSync(to, out.join('\n') + '\n'); console.log(`${g} Partien, ${out.length} Stellen`);
  } else if (what === 'check' || what === 'traps') {
    const stop = Date.now() + Number(n ?? 60) * 1000, done = new Set(lines(to).map((l) => (JSON.parse(l) as { id: string }).id)), open = lines(from).map((l) => JSON.parse(l) as Raw | Spot).filter((x) => !done.has(x.id)), no: Record<string, number> = {};
    let good = 0, next = 0;
    await Promise.all([0, 1, 2, 3].map(() => new Promise<void>((ok) => {
      const t = new Worker(new URL(import.meta.url), { workerData: { more: what } }), give = (): void => { t.postMessage(Date.now() < stop ? open[next++] ?? null : null); };
      t.on('message', (m: { task?: Task; why?: string; id?: string }) => { if (m.why) no[m.why] = (no[m.why] ?? 0) + 1; else if (m.task) good++; if (m.id) appendFileSync(to, JSON.stringify(m.task ? { ...m.task, id: m.id } : { id: m.id, no: m.why }) + '\n'); give(); });
      t.on('exit', () => ok());
    })));
    console.log(`${good} dazu, verworfen:`, no, `offen: ${Math.max(0, open.length - next)}`);
  } else if (what === 'write') {
    const seen = known(), drop = new Set(lines(BAD.pathname)), shelves = new Map<string, Task[]>(), ids = new Set<string>();
    for (const l of process.argv.slice(3).flatMap(lines)) {
      const t = JSON.parse(l) as Task & { no?: string }; if (t.no) continue;
      const key = keyOf(after(read(t.fen), t.line[0]!)), id = name(t); if (seen.has(key) || ids.has(id) || drop.has(id)) continue;
      seen.add(key); ids.add(id);
      const shelf = shelfOf(t), list = shelves.get(shelf) ?? []; list.push({ ...t, id }); shelves.set(shelf, list);
    }
    rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
    const parts: Record<string, number> = {}; let all = 0, size = 0;
    for (const [shelf, list] of [...shelves].sort(([a], [b]) => (a < b ? -1 : 1))) {
      // Mixed by the name, so that every part holds the whole range and stays the same.
      const kept = list.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, most(Number(shelf.split('-')[1])));
      const n = Math.max(1, Math.round(kept.length / PART)), mixed = shuffle(kept, rng(7));
      parts[shelf] = n; all += kept.length;
      for (let i = 0; i < n; i++) { const text = mixed.filter((_, k) => k % n === i).map(pack).join('\n') + '\n'; size += text.length; writeFileSync(new URL(`${shelf}-${i}.tsv`, OUT), text); }
    }
    writeFileSync(new URL('../src/core/parts.ts', import.meta.url), `/** Written by \`tools/more.ts\`: how many files there are per shelf. */\nexport const PARTS: Record<string, number> = ${JSON.stringify(parts)};\n`);
    console.log(`${all} Aufgaben in ${Object.values(parts).reduce((a, b) => a + b, 0)} Dateien, ${Math.round(size / 1e5) / 10} MB`);
    for (const m of new Set(Object.keys(parts).map((x) => x.split('-')[0]!))) console.log(m.padEnd(12), [...shelves].filter(([k]) => k.startsWith(`${m}-`)).sort((a, b) => Number(a[0].split('-')[1]) - Number(b[0].split('-')[1])).map(([k, x]) => `${k.split('-')[1]}:${x.length}`).join(' '));
  }
} else if (!isMainThread && (workerData as { more?: string } | null)?.more) {
  const traps = workerData.more === 'traps', sf = new Stock({ Hash: 32 }), net = traps ? await maia(...NETS) : null;
  const chance = async (x: Raw): Promise<{ task?: Omit<Task, 'id'>; why?: string }> => {
    const start = read(x.fen), first = after(start, x.moves[0]!), need = x.moves.length / 2; let pos = first;
    for (const m of x.moves.slice(1)) pos = after(pos, m);
    // Lichess has searched these positions far deeper. What is needed is how it goes on, and that the win really is one.
    const a = ending(pos) ? null : (await sf.lines(fenOf(pos), 'depth 13'))[0];
    if (!ending(pos) && (!a || win(a.cp) > 42)) return { why: 'kein klarer Gewinn' };
    const full = [...x.moves.slice(1), ...(a?.pv ?? [])], line = [x.moves[0]!, ...full.slice(0, Math.max(need * 2 - 1, Math.min(13, need * 2 + 5)))], said = explain(first, line.slice(1));
    if (!said.text) return { why: 'ohne Satz' };
    return { task: { kind: 'chance', fen: fenOf(start), line, need, level: Math.max(300, inGames(x.rating)), motif: said.motif, measured: true } };
  };
  const danger = async (x: Spot): Promise<{ task?: Omit<Task, 'id'>; why?: string }> => {
    const h = x.h.map(read);
    // The full search takes seconds. Before that a few milliseconds each: what hardly anybody plays tempts nobody, and
    // the punishment has to be one the app can explain.
    const often = (n: number): number => net!.policy(n, h).find((c) => c.uci === x.uci)?.p ?? 0;
    if (often(1500) < 0.12 || NETS.reduce((s, n) => s + often(n), 0) / NETS.length < 0.18) return { why: 'kaum jemand spielt das' };
    const next = after(h[1]!, x.uci), a = ending(next) ? undefined : (await sf.lines(fenOf(next), 'depth 12'))[0];
    if (!a || !blame(fails(h[1]!, x.uci, a.pv, a.mate), 'x').text || !fails(h[1]!, x.uci, a.pv, a.mate).some((c) => c.k === 'wins' || c.k === 'mate')) return { why: 'ohne sicheren Grund' };
    const t = await trap(h, x.last, net!, sf); if (!t) return { why: 'keine Falle' };
    const said = blame(fails(h[1]!, t.line[1]!, t.line.slice(2)), 'x'); if (!said.text) return { why: 'ohne Satz' };
    return { task: { ...t, level: levelOfTrap(t.level), motif: said.motif } };
  };
  parentPort!.on('message', (x: Raw | Spot | null) => {
    if (!x) { sf.quit(); process.exit(0); }
    (traps ? danger(x as Spot) : chance(x as Raw)).then((m) => parentPort!.postMessage({ ...m, id: x.id }), (e) => parentPort!.postMessage({ why: `Fehler ${String(e).slice(0, 60)}`, id: x.id }));
  });
  parentPort!.postMessage({});
}
