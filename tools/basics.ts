/**
 * Positions for the basics (`public/grundlagen.tsv`), from games of people on Lichess with an analysis and from puzzles
 * (both CC0, https://database.lichess.org). Taken are moves that good players really played, that carry out the idea of a
 * lesson, and that the engine confirms: hardly anything else is as good, and nothing is won by a trick.
 * `node tools/basics.ts find <games.pgn.zst> <spots.jsonl> <seconds>`, then `check <spots.jsonl> <out.jsonl> <seconds>`,
 * `mates <pool.jsonl> <out.jsonl>` for the mates, `motifs <chances.jsonl> <out.jsonl>` for the motifs, `prove <proof.jsonl> <seconds> <out.jsonl> …` looks at the chosen ones once
 * more and far deeper, and `write <proof.jsonl> <out.jsonl> …` keeps what held. No names, no games leave this script.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LESSONS, lessonById } from '../src/core/basics.ts';
import { after, fenOf, keyOf, moves, moveOf, parseSan, read, START, uciOf, type NormalMove } from '../src/core/chess.ts';
import { GOOD } from '../src/core/judge.ts';
import { achieves } from '../src/core/why.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';
import { inGames } from './levels.ts';
import type { Raw } from './lichess.ts';
import { played } from './people.ts';
import { levelOf, NETS } from './tasks.ts';

const OUT = new URL('../public/grundlagen.tsv', import.meta.url), EACH = 60, MOST = 6000;
interface Spot { id: string; lesson: string; fen: string; last: string; uci: string }
export interface Found { id: string; lesson: string; fen: string; last: string; good: string[]; line: string[]; level: number; /** Share of the other moves that are clearly worse. */ sharp: number }
const lines = (f: string): string[] => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);
const MATES = ['helfer', 'grundreihe', 'gespann'], TRICK = 'forcieren';
/** Lessons about a motif take tasks that were checked already (`tools/more.ts check`). */
const MOTIFS = ['ungedeckt', 'gabel', 'fesselung', 'spiess', 'abzug', 'verteidiger', 'gefangen', 'opfer', 'umwandeln'], BAND = 200, PER = 14;

/** Lessons that are about taking or about mate. */
const TAKES = ['wert', 'abtausch', ...MATES, TRICK, ...MOTIFS];

/** What a deep search says: the good moves that really are, the one meant first. Empty when that one is not. */
interface Proof { id: string; good: string[] }
/** The clearest positions of every lesson. */
function chosen(files: string[]): Map<string, Found[]> {
  const all = files.flatMap(lines).map((l) => JSON.parse(l) as Found & { no?: string }).filter((x) => !x.no), out = new Map<string, Found[]>();
  for (const l of LESSONS) {
    // One per game, and where the move takes a piece by the way, that would be the reason for it and not the lesson.
    const seen = new Set<string>();
    out.set(l.id, all.filter((x) => {
      if (x.lesson !== l.id) return false;
      const pos = after(read(x.fen), x.last), game = x.id.split('.')[0]!, k = keyOf(pos), to = pos.board.get(moveOf(pos, x.good[0]!).to);
      if (seen.has(k) || seen.has(game) || (to && to.color !== pos.turn && to.role !== 'pawn' && !TAKES.includes(l.id))) return false;
      seen.add(k); seen.add(game); return true;
    }).sort((a, b) => b.sharp - a.sharp || (a.id < b.id ? -1 : 1)));
  }
  return out;
}

if (isMainThread && import.meta.main) {
  const [what, from, to, secs] = process.argv.slice(2) as [string, string, string, string?], stop = Date.now() + Number(secs ?? 60) * 1000;
  if (what === 'find') {
    const n: Record<string, number> = {}, out: string[] = [], seen = new Set<string>(), list = LESSONS.filter((l) => ![...MATES, TRICK, ...MOTIFS].includes(l.id)); let g = 0;
    for (const x of played(from)) {
      if (Date.now() > stop) break;
      if (Math.min(x.white, x.black) < 1500) continue;
      g++; let pos = read(START), before = pos, last = '', per = 0;
      for (const [i, san] of x.sans.entries()) {
        const m = parseSan(pos, san); if (!m) break;
        const uci = uciOf(pos, m as NormalMove), white = i % 2 === 0, at = (k: number): number => (white ? x.points[k] ?? 50 : 100 - (x.points[k] ?? 50));
        if (i > 4 && at(i) >= 20 && at(i) <= 97 && at(i) - at(i + 1) < 3 && per < 6) for (const l of list) {
          if ((n[l.id] ?? 0) >= MOST) continue;
          let s = null; try { s = l.see(pos, [uci], before); } catch (e) { console.log(l.id, fenOf(pos), uci, e); process.exit(1); }
          if (!s) continue;
          const key = `${l.id}${keyOf(pos)}`; if (seen.has(key)) continue; seen.add(key);
          n[l.id] = (n[l.id] ?? 0) + 1; per++;
          out.push(JSON.stringify({ id: `${g}.${i}.${l.id}`, lesson: l.id, fen: fenOf(before), last, uci } satisfies Spot));
        }
        before = pos; last = uci; pos = after(pos, uci);
      }
    }
    // Rare ideas first, so all lessons get their share of the time.
    const rare = new Map(Object.entries(n)), per = new Map<string, number>();
    const sorted = out.map((l) => { const id = (JSON.parse(l) as Spot).lesson, k = per.get(id) ?? 0; per.set(id, k + 1); return { l, k: k / 1, r: rare.get(id)! }; }).sort((a, b) => a.k - b.k || a.r - b.r).map((x) => x.l);
    writeFileSync(to, sorted.join('\n') + '\n'); console.log(g, 'Partien', n);
  } else if (what === 'check') {
    const done = new Set(lines(to).map((l) => (JSON.parse(l) as { id: string }).id)), have: Record<string, number> = {}, no: Record<string, Record<string, number>> = {}, most = Number(process.argv[6] ?? 90);
    for (const l of lines(to)) { const x = JSON.parse(l) as Found & { no?: string }; if (!x.no) have[x.lesson] = (have[x.lesson] ?? 0) + 1; }
    const open = lines(from).map((l) => JSON.parse(l) as Spot).filter((x) => !done.has(x.id)); let next = 0;
    const take = (): Spot | null => { while (next < open.length && Date.now() < stop) { const x = open[next++]!; if ((have[x.lesson] ?? 0) < most) return x; } return null; };
    await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 4) }, () => new Promise<void>((ok) => {
      const t = new Worker(new URL(import.meta.url), { workerData: { basics: true } });
      t.on('message', (m: { found?: Found; why?: string; x?: Spot }) => {
        if (m.x) { appendFileSync(to, JSON.stringify(m.found ?? { id: m.x.id, lesson: m.x.lesson, no: m.why }) + '\n'); if (m.found) have[m.x.lesson] = (have[m.x.lesson] ?? 0) + 1; else { const n = (no[m.x.lesson] ??= {}); n[m.why!] = (n[m.why!] ?? 0) + 1; } }
        t.postMessage(take());
      });
      t.on('exit', () => ok());
    })));
    console.log('gefunden', have, 'verworfen', no, `offen ${open.length - next}`);
  } else if (what === 'mates') {
    const out: string[] = [], n: Record<string, number> = {};
    for (const l of lines(from)) {
      const x = JSON.parse(l) as Raw, pos = after(read(x.fen), x.moves[0]!);
      const say = (lesson: string, line: string[]): void => { if ((n[lesson] ?? 0) >= 400) return; n[lesson] = (n[lesson] ?? 0) + 1; out.push(JSON.stringify({ id: `${x.id}.${lesson}`, lesson, fen: x.fen, last: x.moves[0]!, good: lesson === TRICK ? [line[0]!] : [line[0]!, ...moves(pos).filter((m) => m !== line[0] && after(pos, m).isCheckmate())], line, level: Math.max(300, inGames(x.rating)), sharp: 1 } satisfies Found)); };
      if (x.moves.length === 2) for (const id of MATES) if (lessonById(id)!.see(pos, [x.moves[1]!])) say(id, [x.moves[1]!]);
      // The check is the start, the win comes with the next own move, and it is over with that.
      if (x.moves.length === 4 && inGames(x.rating) < 1500) { const line = x.moves.slice(1); if (lessonById(TRICK)!.see(pos, line) && achieves(pos, line).some((c) => c.k === 'fork' || c.k === 'skewer' || c.k === 'discovered')) say(TRICK, line); }
    }
    writeFileSync(to, out.join('\n') + '\n'); console.log(n);
  } else if (what === 'motifs') {
    // Alike many from every band of difficulty, with the idea in the very first move and the win soon after.
    const out: string[] = [], n: Record<string, number> = {};
    for (const l of lines(from)) {
      const x = JSON.parse(l) as { id: string; no?: string; fen: string; line: string[]; need: number; level: number }; if (x.no || x.need > 2 || x.level < 300 || x.level >= 1700) continue;
      const pos = after(read(x.fen), x.line[0]!), line = x.line.slice(1), hit = MOTIFS.find((id) => lessonById(id)!.see(pos, line)), key = `${hit}-${Math.floor((x.level - 300) / BAND)}`;
      if (!hit || (n[key] ?? 0) >= PER) continue;
      // Not all alike: a king that takes, a queen that forks and a pawn that promotes at once are by far the most common.
      const role = pos.board.getRole(moveOf(pos, line[0]!).from), same = (hit === 'ungedeckt' && role === 'king') || (hit === 'gabel' && role === 'queen') || (hit === 'umwandeln' && line[0]!.length === 5);
      if (same) { if ((n[`${key}+`] ?? 0) >= PER / 3) continue; n[`${key}+`] = (n[`${key}+`] ?? 0) + 1; }
      n[key] = (n[key] ?? 0) + 1; out.push(JSON.stringify({ id: `${x.id}.${hit}`, lesson: hit, fen: x.fen, last: x.line[0]!, good: [line[0]!], line, level: x.level, sharp: 1 } satisfies Found));
    }
    writeFileSync(to, out.join('\n') + '\n'); console.log(Object.fromEntries(MOTIFS.map((id) => [id, Array.from({ length: 7 }, (_, i) => n[`${id}-${i}`] ?? 0).join(' ')])));
  } else if (what === 'prove') {
    const end = Date.now() + Number(to) * 1000, done = new Set(lines(from).map((l) => (JSON.parse(l) as Proof).id)), open = [...chosen(process.argv.slice(5)).values()].flatMap((x) => x.slice(0, EACH + 10).map((y, i) => ({ y, i }))).sort((a, b) => a.i - b.i).map((x) => x.y).filter((x) => !done.has(x.id)); let next = 0, bad = 0;
    await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 4) }, () => new Promise<void>((ok) => {
      const t = new Worker(new URL(import.meta.url), { workerData: { prove: true } });
      t.on('message', (m: Proof | null) => { if (m) { appendFileSync(from, JSON.stringify(m) + '\n'); if (!m.good.length) bad++; } t.postMessage(Date.now() < end ? open[next++] ?? null : null); });
      t.on('exit', () => ok());
    })));
    console.log(`${Math.min(next, open.length)} nachgesehen, ${bad} halten nicht, offen ${Math.max(0, open.length - next)}`);
  } else if (what === 'write') {
    const proofs = new Map(lines(from).map((l) => { const x = JSON.parse(l) as Proof; return [x.id, x] as const; })), out: string[] = [], n: Record<string, number> = {};
    const held = [...chosen(process.argv.slice(4))].map(([id, list]) => [id, list.flatMap((x) => { const p = proofs.get(x.id); return p?.good.length ? [{ ...x, good: [...new Set(p.good)] }] : []; })] as const);
    // Some positions carry out two ideas at once. They go to the lesson that has fewer to choose from.
    const taken = new Set<string>(), mine = new Map(held.toSorted((a, b) => a[1].length - b[1].length).map(([id, list]) => { const own = list.filter((x) => !taken.has(x.fen)).slice(0, EACH); for (const x of own) taken.add(x.fen); return [id, own]; }));
    for (const [id] of held) {
      const kept = mine.get(id)!.sort((a, b) => a.level - b.level);
      n[id] = kept.length;
      for (const x of kept) out.push([id, x.fen, x.last, x.good.join(' '), x.line.slice(0, id === TRICK || MOTIFS.includes(id) ? 9 : 1).join(' '), x.level].join('\t'));
    }
    writeFileSync(OUT, out.join('\n') + '\n'); console.log(n);
  }
} else if (!isMainThread && (workerData as { prove?: boolean } | null)?.prove) {
  const sf = new Stock({ Hash: 64 });
  parentPort!.on('message', (x: Found | null) => {
    if (!x) { sf.quit(); process.exit(0); }
    void (async () => {
      // A move that gives mate at once needs no search.
      const pos = after(read(x.fen), x.last), mates = x.good.filter((m) => after(pos, m).isCheckmate());
      if (mates.includes(x.good[0]!)) return { id: x.id, good: mates };
      const best = win((await sf.lines(fenOf(pos), 'nodes 500000'))[0]!.cp), each = await sf.lines(fenOf(pos), 'nodes 500000', x.good.length, x.good), off = (m: string): number => best - win(each.find((a) => a.uci === m)?.cp ?? -9999);
      return { id: x.id, good: off(x.good[0]!) < 3.5 ? x.good.filter((m) => off(m) < GOOD) : [] };
    })().then((m) => parentPort!.postMessage(m satisfies Proof));
  });
  parentPort!.postMessage(null);
} else if (!isMainThread && (workerData as { basics?: boolean } | null)?.basics) {
  const net = await maia(...NETS), sf = new Stock({ Hash: 32 }), W = win;
  const check = async (x: Spot): Promise<{ found?: Found; why?: string }> => {
    const before = read(x.fen), pos = after(before, x.last), all = moves(pos), l = lessonById(x.lesson)!;
    if (all.length < 8 || pos.isCheck()) return { why: 'kaum Züge' };
    // First whether the move is really among the best, then what else there is.
    const quick = await sf.lines(fenOf(pos), 'nodes 60000', 5), best = W(quick[0]!.cp);
    if (best < 25 || best > 97 || quick[0]!.mate !== null) return { why: 'schon entschieden' };
    if (!quick.some((a) => a.uci === x.uci && best - W(a.cp) < 2.5)) return { why: 'nicht der beste' };
    if (quick.length < 5 || best - W(quick[4]!.cp) < GOOD) return { why: 'vieles geht' };
    const deep = await sf.lines(fenOf(pos), 'nodes 500000', 6), top = W(deep[0]!.cp), mine = deep.find((a) => a.uci === x.uci);
    if (!mine || top - W(mine.cp) >= 3) return { why: 'nicht der beste' };
    const good = deep.filter((a) => top - W(a.cp) < GOOD); if (good.length > 4) return { why: 'vieles geht' };
    // A trick would be the real reason then, and those are practised elsewhere.
    if (achieves(pos, mine.pv.slice(0, 9), mine.mate).some((c) => c.k !== 'offer' && c.k !== 'wins') && !['wert', 'schaffen', 'laufen'].includes(x.lesson)) return { why: 'Trick' };
    if (!l.see(pos, [x.uci], before)) return { why: 'passt nicht' };
    const p = NETS.map((n) => net.policy(n, [before, pos]).filter((c) => good.some((g) => g.uci === c.uci)).reduce((s, c) => s + c.p, 0));
    return { found: { id: x.id, lesson: x.lesson, fen: x.fen, last: x.last, good: [x.uci, ...good.map((g) => g.uci).filter((u) => u !== x.uci)], line: mine.pv.slice(0, 6), level: levelOf(p), sharp: Math.round((top - W((deep[good.length] ?? deep.at(-1)!).cp)) * 10) / 10 + (deep[0]!.uci === x.uci ? 5 : 0) + (good.length < 3 ? 5 : 0) } };
  };
  parentPort!.on('message', (x: Spot | null) => {
    if (!x) { sf.quit(); process.exit(0); }
    check(x).then((m) => parentPort!.postMessage({ ...m, x }), (e) => parentPort!.postMessage({ why: `Fehler ${String(e).slice(0, 80)}`, x }));
  });
  parentPort!.postMessage({});
}
