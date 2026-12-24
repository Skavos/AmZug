import { createRequire } from 'node:module';
import { createServer } from 'vite';

/** A real browser with the running app. Playwright is not part of the project: here it is preinstalled, on GitHub the workflow adds it. */
type Pw = typeof import('playwright-core');
let pw: Pw | null = null;
try { pw = createRequire(import.meta.url)('playwright') as Pw; } catch { /* Then these tests are skipped. */ }
export const HAS = pw !== null;
/** The machines at GitHub are slower than a phone. There every time limit counts this many times. */
export const SLOW = Number(process.env.SLOW ?? 1);
export const chromium = (): Promise<import('playwright-core').Browser> => pw!.chromium.launch();
export type Page = import('playwright-core').Page;
export interface Size { w: number; h: number; dark?: boolean; calm?: boolean }

export async function open(): Promise<{ page: (s?: Partial<Size>) => Promise<Page>; url: string; close: () => Promise<void> }> {
  const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls!.local[0]!, b = await pw!.chromium.launch();
  return {
    url,
    page: async ({ w = 412, h = 892, dark = false, calm = false } = {}) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage();
      p.setDefaultTimeout(25_000);
      await p.goto(url); await p.waitForSelector('main');
      return p;
    },
    close: async () => { await b.close(); await server.close(); },
  };
}
/** Somebody who has played for a few weeks. */
export const settle = (p: Page, m = 1080): Promise<void> => p.evaluate(async (m) => {
  const { app: a, part: at } = window as any;
  const { NODES } = await at('src/core/repertoire.ts'), { learned } = await at('src/core/plan.ts');
  const day = Math.floor((Date.now() - 4 * 36e5 - new Date().getTimezoneOffset() * 6e4) / 864e5);
  let s = { ...a.save, placed: m, entry: 'karin', rating: { m, sd: 100, n: 9 }, practice: { m: m + 60, sd: 110, n: 9 }, pace: 12 };
  for (const n of NODES.slice(0, 9)) s = learned(s, n, true, Date.now());
  const k = (d: number, x: number): any => ({ m: x, v: 2500, n: 20, right: d });
  s.skill = { all: { m, v: 3000 }, by: { fork: k(15, 60), pin: k(6, -90), free: k(25, 20), discovered: k(9, -40), mate: k(14, 10) } };
  s.days = [[-40, 960], [-30, 1010], [-21, 990], [-12, 1050], [-3, 1075], [0, m]].map(([d, r]) => ({ d: day + d!, r }));
  s.games = [['karin', true, 1], ['bruno', false, 0.5], ['emil', true, 0], ['karin', false, 1]].map(([foe, rated, score], i) => ({ start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4', 'e7e5'], side: i % 2 ? 'black' : 'white', times: [4], foe, strength: 1000, rated, day: day - 4 + i, score, end: 'mate', loss: 5, looked: true, high: 82, low: 30, tally: { own: 34, slips: { overlooked: 2 - (i % 2), offered: 1, missed: i % 2 }, given: 3, taken: 2, clean: 11 + i } }));
  s.aim = { cause: 'overlooked', day: day - 6, before: 0.055, own: 34, slips: 1 };
  a.store(s); a.home();
}, m);
/** The page after a lost practice game in which the plan worked. */
export const after = (p: Page): Promise<void> => p.evaluate(async () => {
  const a = (window as any).app, { told } = await (window as any).part('src/ui/game.ts'), old = a.save, g = old.games.at(-1), curve = [50, 52, 50, 55, 60, 58, 72, 74, 82, 80, 61, 60, 63, 58, 44, 46, 40, 22, 18, 10, 4];
  a.store({ ...old, rating: { ...old.rating, m: old.rating.m - 20 }, games: [...old.games, { ...g, foe: 'emil', rated: false, score: 0, curve, moves: Array(44).fill('e2e4'), saved: ['queen', 'rook'], back: 2, tally: { own: 22, slips: { answer: 1 }, given: 4, taken: 3, clean: 17 }, stops: [{ ply: 16, turning: true, own: { fen: g.start, last: null, played: 'e2e4', better: 'd2d4', good: ['d2d4'], why: '', gain: '', motif: 'fork', level: 1000, day: g.day, foe: 'emil' } }] }] });
  told(a, old);
});
export const ready = (p: Page): Promise<unknown> => p.waitForFunction(() => document.querySelector('.keys [data-is=tipp], .keys [data-is=zeig], .keys [data-is=mehr], .keys [data-is=regel]'));
/** Goes through the lesson of an opening that is on the screen: every move right, except the one with this number. */
export async function lesson(p: Page, slip = -1): Promise<void> {
  let n = 0;
  for (let i = 0; i < 400 && (await p.locator('.desk').count()); i++) {
    const w = await p.evaluate(async () => {
      const { app, desk, part } = window as any, { nodeAt } = await part('src/core/repertoire.ts'), { keyOf } = await part('src/core/chess.ts'), b = desk.board;
      return { free: Boolean(b.onMove && b.position), go: Boolean(document.querySelector('.go')), uci: b.position ? nodeAt(b.side, keyOf(b.position), app.save.play)?.move : undefined };
    });
    if (w.go) await p.locator('.go').tap(); else if (w.free && w.uci) { if (n++ === slip) await p.getByText('Zug zeigen').tap(); await move(p, w.uci); }
    await p.waitForTimeout(90);
  }
}
const sq = (s: string): number => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97;
export async function tap(p: Page, s: string): Promise<void> { const r = (await p.locator(`[data-sq="${sq(s)}"]`).boundingBox())!; await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); }
export async function move(p: Page, uci: string): Promise<void> { await tap(p, uci.slice(0, 2)); await tap(p, uci.slice(2, 4)); if (uci[4]) await p.locator('.promote button').first().tap(); }
/** The right move of the shown task, and one that is wrong without question. */
export const answers = (p: Page): Promise<{ right: string; wrong: string; need: number }> => p.evaluate(async () => {
  const { moves, after, read } = await (window as any).part('src/core/chess.ts');
  const { it, q, line } = (window as any).quiz, pos = q.last ? after(read(q.fen), q.last) : read(q.fen);
  const trap = it.task?.kind === 'trap', wrong = trap ? it.task.line[1] : moves(pos).find((x: string) => !q.good.includes(x) && x.length === 4 && !after(pos, x).isEnd());
  return { right: trap || !it.task ? q.good[0] : line[0], wrong, need: it.task?.need ?? 1 };
});
