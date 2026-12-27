/**
 * Adds tasks from the free puzzle collection of Lichess (CC0, https://database.lichess.org/#puzzles). Real people solved
 * them, so their difficulty is measured.
 * `node tools/lichess.ts pool <puzzle.csv.zst> <pool.jsonl> [each] [low] [high]` picks well-tested ones, evenly over motifs and difficulty.
 * `node tools/lichess.ts check <pool.jsonl> <seconds>` looks at each with the engine and the app's own explanations and
 * appends what holds to `data/raw/lichess.jsonl`. Can be repeated until nothing is left.
 * `node tools/lichess.ts traps <puzzle.csv.zst> <seconds> <pool.jsonl>` turns other puzzles around: before the solution
 * somebody made a mistake in a real game. If many would play it there, that position is a trap (`data/raw/fallen.jsonl`).
 */
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { zstdDecompressSync } from 'node:zlib';
import { makeBoardFen } from 'chessops/fen';
import { after, ending, fenOf, keyOf, moves, read, uciOf, type Chess } from '../src/core/chess.ts';
import { rng } from '../src/core/rng.ts';
import type { Task } from '../src/core/tasks.ts';
import { achieves, motif } from '../src/core/why.ts';
import { win } from '../src/core/win.ts';
import { maia, Stock } from './engines.ts';

import { levelOf, NETS, trap } from './tasks.ts';

const CHANCES = new URL('../data/raw/lichess.jsonl', import.meta.url), FALLEN = new URL('../data/raw/fallen.jsonl', import.meta.url), BAND = 200, EACH = 80;
/** The rarest first: a double check is usually tagged as an attack as well. */
export const THEMES = ['smotheredMate', 'doubleCheck', 'backRankMate', 'trappedPiece', 'skewer', 'capturingDefender', 'discoveredAttack', 'promotion', 'deflection', 'pin', 'attraction', 'fork', 'sacrifice', 'mateIn1', 'mateIn2', 'mateIn3', 'hangingPiece', 'pawnEndgame', 'rookEndgame', 'endgame', 'middlegame', 'opening'];
export interface Raw { id: string; fen: string; moves: string[]; rating: number; themes: string[] }

/** The file is a row of packed pieces, each led by twelve bytes that say how long it is. An unfinished download ends earlier. */
export function* rows(file: string): Generator<string> {
  const f = openSync(file, 'r'), head = Buffer.alloc(12); let at = 0, rest = '';
  while (readSync(f, head, 0, 12, at) === 12) {
    if (head.readUInt32LE(0) !== 0x184d2a50) throw new Error('Unbekanntes Format');
    const size = head.readUInt32LE(8), b = Buffer.alloc(size); if (readSync(f, b, 0, size, at + 12) < size) break;
    const l = (rest + zstdDecompressSync(b).toString('utf8')).split('\n'); rest = l.pop()!; yield* l; at += 12 + size;
  }
  closeSync(f);
}

/** Known precisely, liked by those who solved it, and not too long for a phone. */
export function parse(l: string): Raw | null {
  const [id, fen, line, rating, spread, liked, plays, themes] = l.split(',') as string[], m = line?.split(' ') ?? [];
  return !themes || id === 'PuzzleId' || Number(spread) > 85 || Number(liked) < 88 || Number(plays) < 600 || m.length > 8 ? null : { id: id!, fen: fen!, moves: m, rating: Number(rating), themes: themes.split(' ') };
}
/** Lichess does not say which move came before. This finds the quiet one people are most likely to have played. */
function earlier(pos: Chess, p: (h: Chess, uci: string) => number): { before: Chess; uci: string } | null {
  const them = pos.turn === 'white' ? 'black' : 'white', f = fenOf(pos).split(' '), out: { before: Chess; uci: string; p: number }[] = [];
  for (const at of pos.board[them]) {
    const piece = pos.board.get(at)!; if (piece.role === 'king' || (piece.role === 'rook' && f[2] !== '-')) continue;
    for (let from = 0; from < 64; from++) {
      if (pos.board.occupied.has(from) || (piece.role === 'pawn' && (from !== at + (them === 'white' ? -8 : 8) || from < 8 || from > 55))) continue;
      const b = pos.board.clone(); b.take(at); b.set(from, piece);
      let before: Chess; const uci = uciOf(pos, { from, to: at });
      try { before = read(`${makeBoardFen(b)} ${them[0]} ${f[2]} - ${f[4]} ${f[5]}`); } catch { continue; }
      if (!moves(before).includes(uci) || keyOf(after(before, uci)) !== keyOf(pos)) continue;
      out.push({ before, uci, p: p(before, uci) });
    }
  }
  return out.sort((a, b) => b.p - a.p)[0] ?? null;
}

if (isMainThread && import.meta.main && process.argv[2] === 'pool') {
  const each = Number(process.argv[5] ?? EACH), low = Number(process.argv[6] ?? 0), high = Number(process.argv[7] ?? 9999);
  const used = new Set(existsSync(CHANCES) ? readFileSync(CHANCES, 'utf8').trim().split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { id: string }).id) : []);
  const pools = new Map<string, { n: number; list: Raw[] }>(), r = rng(20261224); let all = 0, good = 0;
  for (const l of rows(process.argv[3]!)) {
    const raw = parse(l); all++; if (!raw || raw.rating < low || raw.rating >= high || used.has(raw.id)) continue;
    good++;
    const theme = THEMES.find((t) => raw.themes.includes(t)); if (!theme) continue;
    const key = `${theme}:${Math.floor(raw.rating / BAND)}`, x = pools.get(key) ?? { n: 0, list: [] };
    x.n++; if (x.list.length < each) x.list.push(raw); else { const k = Math.floor(r() * x.n); if (k < each) x.list[k] = raw; } pools.set(key, x);
  }
  // One of each kind in turn, so an unfinished check is still even.
  const out: Raw[] = []; for (let i = 0; i < each; i++) for (const x of pools.values()) if (x.list[i]) out.push(x.list[i]!);
  writeFileSync(process.argv[4]!, out.map((x) => JSON.stringify(x)).join('\n') + '\n');
  console.log(`${all} gelesen, ${good} gut geprüft, ${out.length} ausgewählt`);
  for (const t of THEMES) console.log(t.padEnd(18), [...pools].filter(([k]) => k.startsWith(`${t}:`)).sort((a, b) => Number(a[0].split(':')[1]) - Number(b[0].split(':')[1])).map(([k, x]) => `${Number(k.split(':')[1]) * BAND}:${x.n}`).join(' '));
} else if (isMainThread && import.meta.main && (process.argv[2] === 'check' || process.argv[2] === 'traps')) {
  const traps = process.argv[2] === 'traps', RAW = traps ? FALLEN : CHANCES, listed = readFileSync(process.argv[traps ? 5 : 3]!, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Raw), used = new Set(listed.map((x) => x.id));
  const pool = traps ? [...rows(process.argv[3]!)].filter((_, i) => i % 5 === 0).map(parse).filter((x) => x !== null && !used.has(x.id)) as Raw[] : listed, stop = Date.now() + Number(process.argv[4] ?? 60) * 1000;
  const done = new Set(existsSync(RAW) ? readFileSync(RAW, 'utf8').trim().split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { id: string }).id) : []), open = pool.filter((x) => !done.has(x.id)), no: Record<string, number> = {};
  let n = 0, next = 0;
  await Promise.all([0, 1, 2, 3].map(() => new Promise<void>((ok) => {
    const t = new Worker(new URL(import.meta.url), { workerData: { lichess: true, traps } }), give = (): void => { t.postMessage(Date.now() < stop ? open[next++] ?? null : null); };
    t.on('message', (m: { task?: unknown; why?: string; id?: string }) => { if (m.why) no[m.why] = (no[m.why] ?? 0) + 1; else if (m.task) n++; if (m.id) appendFileSync(RAW, JSON.stringify(m.task ?? { id: m.id, no: m.why }) + '\n'); give(); });
    t.on('exit', () => ok());
  })));
  console.log(`${n} dazu, verworfen:`, no, `offen: ${Math.max(0, open.length - next)}`);
} else if (!isMainThread && (workerData as { lichess?: boolean } | null)?.lichess) {
  const net = await maia(...NETS), sf = new Stock({ Hash: 32 }), W = (cp: number): number => win(cp);
  const look = async (x: Raw): Promise<{ task?: unknown; why?: string }> => {
    const start = read(x.fen), h = [start, after(start, x.moves[0]!)], p = NETS.map(() => 1), need = x.moves.length / 2; let tail: string[] = [];
    for (let i = 0; i < need; i++) {
      const pos = h.at(-1)!, own = x.moves[1 + i * 2]!, [a] = await sf.lines(fenOf(pos), 'depth 14'), next = after(pos, own), end = ending(next);
      if (!a) return { why: 'keine Antwort' };
      if (a.uci !== own && end !== 'mate') { const b = (await sf.lines(fenOf(next), 'depth 14'))[0]; if (!b || W(a.cp) - (100 - W(b.cp)) > 5) return { why: 'Motor sieht es anders' }; }
      if (!i && W(a.cp) < 45) return { why: 'hält nur' };
      NETS.forEach((l, k) => { p[k]! *= net.policy(l, h).filter((c) => c.uci === own || (end === 'mate' && after(pos, c.uci).isCheckmate())).reduce((s, c) => s + c.p, 0); });
      h.push(next); if (end) break;
      if (i === need - 1) tail = (await sf.lines(fenOf(next), 'depth 13'))[0]?.pv ?? []; else h.push(after(next, x.moves[2 + i * 2]!));
    }
    const full = [...x.moves.slice(1), ...tail], claims = achieves(h[1]!, full.slice(0, 13));
    if (!claims.length) return { why: 'ohne Satz' };
    const line = [x.moves[0]!, ...full.slice(0, Math.max(need * 2 - 1, Math.min(13, need * 2 + 5)))];
    return { task: { id: x.id, kind: 'chance', fen: fenOf(start), line, need, level: levelOf(p), motif: motif(claims), rating: x.rating, themes: x.themes } satisfies Task & { rating: number; themes: string[] } };
  };
  /** The position in which somebody made the mistake the puzzle punishes. */
  const turned = async (x: Raw): Promise<{ task?: unknown; why?: string }> => {
    const pos = read(x.fen), p = (h: Chess, uci: string): number => net.policy(1500, [h]).find((c) => c.uci === uci)?.p ?? 0;
    if (p(pos, x.moves[0]!) < 0.15) return { why: 'spielt kaum jemand' };
    const t = await trap([pos, pos], '', net, sf); if (!t) return { why: 'keine Falle' };
    const came = earlier(pos, p); if (!came) return { why: 'kein Zug davor' };
    return { task: { ...t, id: x.id, fen: fenOf(came.before), line: [came.uci, ...t.line.slice(1)] } };
  };
  parentPort!.on('message', (x: Raw | null) => {
    if (!x) { sf.quit(); process.exit(0); }
    ((workerData as { traps?: boolean }).traps ? turned : look)(x).then((m) => parentPort!.postMessage({ ...m, id: x.id }), () => parentPort!.postMessage({ why: 'Fehler', id: x.id }));
  });
  parentPort!.postMessage({});
}
