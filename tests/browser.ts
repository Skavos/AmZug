import { createRequire } from 'node:module';
import { createServer } from 'vite';

/** A real browser with the running app. Playwright is not part of the project: here it is preinstalled, on GitHub the workflow adds it. */
type Pw = typeof import('playwright-core');
let pw: Pw | null = null;
if (process.env.CHROMIUM) pw = createRequire(import.meta.url)('playwright-core') as Pw;
else {
  try { pw = createRequire(import.meta.url)('playwright') as Pw; }
  catch (error) {
    if (process.env.CI) throw error;
    console.warn('Browserprüfungen übersprungen. CHROMIUM auf den Browser setzen oder Playwright installieren.');
  }
}
export const HAS = pw !== null;
/** The machines at GitHub are slower than a phone. There every time limit counts this many times. */
export const SLOW = Number(process.env.SLOW ?? 1);
export const chromium = (): Promise<import('playwright-core').Browser> => pw!.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
export type Page = import('playwright-core').Page;
export interface Size { w: number; h: number; dark?: boolean; calm?: boolean }

export async function open(): Promise<{ page: (s?: Partial<Size>) => Promise<Page>; url: string; close: () => Promise<void> }> {
  const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls!.local[0]!, b = await chromium();
  return {
    url,
    page: async ({ w = 412, h = 892, dark = false, calm = false } = {}) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage();
      p.setDefaultTimeout(25_000);
      // While pages change places the old one is only a picture that leaves. It cannot be tapped, so nobody looks for anything in it.
      const find = p.locator.bind(p), here = <T extends object>(l: T): T => (l as ReturnType<Page['locator']>).and(find(':not(.ghost *)')) as unknown as T;
      p.locator = ((...a: Parameters<Page['locator']>) => here(find(...a))) as Page['locator'];
      for (const k of ['getByText', 'getByLabel', 'getByRole'] as const) { const by = (p[k] as (...a: unknown[]) => object).bind(p); (p as unknown as Record<string, unknown>)[k] = (...a: unknown[]) => here(by(...a)); }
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
/** The page after eight tasks, two of them not solved at once. */
export const eight = (p: Page): Promise<void> => p.evaluate(async () => {
  const { app, part } = window as any, { makeRound } = await part('src/core/plan.ts'), { rng } = await part('src/core/rng.ts'), { roundEnd } = await part('src/ui/round.ts');
  const items = makeRound(app.save, await app.bank(), Date.now(), rng(11));
  roundEnd(app, items.map((_: unknown, i: number) => (i === 2 || i === 5 ? 'fehler' : 'gut')), items, app.save.skill, false, new Set());
});
/** A game against Karin two days ago: White was ahead for a while and lost. */
export const lostLead = (p: Page): Promise<void> => p.evaluate(() => {
  const { app } = window as any, g = app.save.games.at(-1), moves = 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7'.split(' ');
  const day = Math.floor((Date.now() - 4 * 36e5 - new Date().getTimezoneOffset() * 6e4) / 864e5), curve = [...moves.map((_, i) => (i < 9 ? 55 : i < 23 ? 88 : 30)), 20];
  app.store({ ...app.save, done: ['round', 'basic', 'round'].map((k) => ({ k, d: day })), games: [...app.save.games, { ...g, foe: 'karin', rated: false, score: 0, side: 'white', moves, curve, high: 88, low: 20, day: day - 2, looked: true, end: 'resign' }] }); app.home();
});
export const ready = (p: Page): Promise<unknown> => p.waitForFunction(() => document.querySelector('.keys [data-is=tipp], .keys [data-is=zeig], .keys [data-is=mehr], .keys [data-is=regel]'));
/** Goes through the lesson of an opening that is on the screen: every move right, except the one with this number. */
export async function lesson(p: Page, slip = -1): Promise<void> {
  let n = 0;
  for (let i = 0; i < 400 && (await p.locator('.desk').count()); i++) {
    const w = await p.evaluate(async () => {
      const { app, desk, part } = window as any, { nodeAt } = await part('src/core/repertoire.ts'), { keyOf } = await part('src/core/chess.ts'), b = desk.board;
      return { free: Boolean(b.onMove && b.position), go: Boolean(document.querySelector('main:not(.ghost main) .go')), uci: b.position ? nodeAt(b.side, keyOf(b.position), app.save.play)?.move : undefined };
    });
    if (w.go) await p.locator('.go').tap(); else if (w.free && w.uci) { if (n++ === slip) await p.getByText('Zug zeigen').tap(); await move(p, w.uci); }
    await p.waitForTimeout(90);
  }
}
const sq = (s: string): number => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97;
/** Pages slide, and the small board from the start page grows into the big one. Measured in between, the square would be somewhere else a moment later. */
export async function tap(p: Page, s: string): Promise<void> { await p.waitForFunction(() => ['.frame', 'main', '.ghost'].every((x) => !document.querySelector(x)?.getAnimations().length)); const r = (await p.locator(`[data-sq="${sq(s)}"]`).boundingBox())!; await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); }
export async function move(p: Page, uci: string): Promise<void> { await tap(p, uci.slice(0, 2)); await tap(p, uci.slice(2, 4)); if (uci[4]) await p.locator('.promote button').first().tap(); }
/** Start a round with a known mistake. A move missing from the answer key could still be good. */
export async function mistakeRound(p: Page): Promise<void> {
  await p.evaluate(async () => {
    const { app, part } = window as any, { prepare } = await part('src/ui/round.ts');
    const { items } = await prepare(app), task = (await app.bank()).get('1x9wxax');
    items[0] = { k: 'task', task, id: `t:${task.id}`, back: false };
    app.do({ do: 'round' });
  });
  await ready(p);
}
export const mistake = 'b5a3'; // Misses mate in 1x9wxax.
/** A move in the shown task that the app itself holds to be clearly worse. */
export const poor = (p: Page): Promise<string> => p.evaluate(async () => {
  const w = window as any, { moves, after, read } = await w.part('src/core/chess.ts'), { judge } = await w.part('src/core/judge.ts'), { engines } = await w.part('src/ui/engines.ts');
  const { q } = w.quiz, pos = q.last ? after(read(q.fen), q.last) : read(q.fen);
  for (const x of moves(pos) as string[]) if (!q.good.includes(x) && x.length === 4 && !after(pos, x).isEnd() && (await judge(pos, x, engines)).loss > 15) return x;
  throw new Error(`no bad move in ${q.fen}`);
});
export const answers = (p: Page): Promise<{ right: string; need: number }> => p.evaluate(() => {
  const { it, q, line } = (window as any).quiz;
  return { right: it.task?.kind === 'chance' ? line[0] : q.good[0], need: it.task?.need ?? 1 };
});
