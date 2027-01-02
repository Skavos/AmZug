import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { KEY } from '../src/core/save.ts';
import { chromium, HAS, SLOW, type Page } from './browser.ts';

/** The finished app the way GitHub serves it: built, with its security rules, then with the server gone. */
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.tsv': 'text/tab-separated-values' };
const PHONE = { viewport: { width: 412, height: 892 }, hasTouch: true, isMobile: true } as const;

describe.runIf(HAS)('Fertige App', () => {
  const dir = mkdtempSync(join(tmpdir(), 'amzug-')), asked: { path: string; bytes: number }[] = [];
  let server: Server, url: string, b: Awaited<ReturnType<typeof chromium>>;
  beforeAll(async () => {
    // Its own process: inside the tests Vite would build the version for developers.
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: new URL('..', import.meta.url), env: { ...process.env, NODE_ENV: 'production', GITHUB_REPOSITORY: '' }, stdio: 'pipe' });
    server = createServer((q, r) => {
      const path = q.url!.split('?')[0]!.replace(/^\/AmZug\//, '') || 'index.html';
      try { const f = readFileSync(join(dir, path)), z = /\.(js|html|css|tsv|wasm)$/.test(path) ? gzipSync(f) : f; asked.push({ path, bytes: z.length }); r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', ...(z === f ? {} : { 'content-encoding': 'gzip' }) }); r.end(z); }
      catch { r.writeHead(404); r.end(); }
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done)); url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/AmZug/`; b = await chromium();
  }, 60_000);
  afterAll(async () => { await b?.close(); server?.closeAllConnections(); server?.close(); rmSync(dir, { recursive: true, force: true }); });

  /** The page that is there. While pages change places the old one is still seen leaving. */
  const HERE = 'main:not(.ghost main)';
  const save = (p: Page): Promise<any> => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), KEY);
  /** Plays any legal move for the side below. If the board changes meanwhile, the next turn tries again. */
  const any = async (p: Page, n: number): Promise<void> => {
    const men = p.locator('.board .man'), own = await p.evaluate(() => (document.querySelector('.board')!.textContent!.trim().startsWith('1') ? 'black' : 'white'));
    const all = await men.evaluateAll((l, own) => l.map((m, i) => [i, (m as HTMLElement).dataset.p!.startsWith(own)] as const).filter((x) => x[1]).map((x) => x[0]), own);
    for (let k = 0; k < all.length; k++) {
      const m = men.nth(all[(n * 7 + k) % all.length]!), r = await m.boundingBox({ timeout: 300 }).catch(() => null); if (!r) return;
      await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      const to = p.locator('.tile.to, .tile.hit'); if (!(await to.count())) continue;
      const t = await to.first().boundingBox({ timeout: 300 }).catch(() => null); if (!t) return; await p.touchscreen.tap(t.x + t.width / 2, t.y + t.height / 2); await p.waitForTimeout(120);
      if (await p.locator('.promote button').count()) { await p.waitForTimeout(400); await p.locator('.promote button').first().tap(); }
      return;
    }
  };

  it('der erste Aufruf ist klein und schnell, auch auf einem langsamen Handy im Mobilfunknetz', async () => {
    const c = await b.newContext(PHONE), p = await c.newPage(), cdp = await c.newCDPSession(p);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 75e4 / 8 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    asked.length = 0; const t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('main'); const took = Date.now() - t, store = asked.findIndex((x, i) => i > 0 && x.path === 'index.html'), first = asked.slice(0, store < 0 ? undefined : store).filter((x) => !/\.(tsv|png|bin)$|^stockfish/.test(x.path));
    expect(took).toBeLessThan(3000 * SLOW); expect(first.reduce((s, x) => s + x.bytes, 0), first.map((x) => `${x.path} ${x.bytes}`).join(', ')).toBeLessThan(150_000);
    await c.close();
  });
  it('spielt nach dem ersten Laden ganz ohne Netz, ohne fremde Server und ohne Verstoß gegen die Sicherheitsregeln', async () => {
    const c = await b.newContext(PHONE), p = await c.newPage(), bad: string[] = [], foreign: string[] = []; p.setDefaultTimeout(20_000);
    p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); c.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) foreign.push(r.url()); });
    await p.goto(url); await p.waitForSelector('main'); await p.evaluate(async () => { await navigator.serviceWorker.ready; });
    await p.waitForFunction(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n >= 25; });
    // From here on there is no server any more.
    await c.setOffline(true); server.closeAllConnections(); await new Promise<void>((done) => server.close(() => done())); expect(bad).toEqual([]);
    await p.reload(); await p.getByText('Ich spiele ab und zu').tap();
    let turns = 0;
    for (let n = 0; turns < 1500 && !(await p.locator('.result').count()); turns++) {
      if (await p.locator('[data-is=loesung]').count()) await p.locator('[data-is=loesung]').tap(); else if (await p.locator('.go').count()) await p.locator('.go').first().tap(); else if (await p.locator('.keys [data-is=tipp]').count()) await any(p, n++);
      await p.waitForTimeout(100);
    }
    const s = await save(p); expect(await p.locator('.result').count(), `${turns}: ${await p.locator(HERE).innerText()}`).toBe(1); expect(s.rating.m).toBeLessThan(700); expect(s.tasks).toBe(10);
    // A whole move against an opponent: both engines work.
    await p.reload(); await p.waitForSelector('.go'); await p.locator('.tabs button', { hasText: 'Partie' }).tap(); await p.getByText('Übungspartie', { exact: true }).tap(); await p.locator('.start .go').tap(); await p.waitForSelector('.keys [data-is=mehr]');
    const n = (await save(p)).live.moves.length;
    for (let k = 0; k < 40 && (await save(p)).live.moves.length < n + 2; k++) { if (await p.getByText('Trotzdem spielen').count()) await p.getByText('Trotzdem spielen').tap(); else if (await p.locator('.keys [data-is=mehr]').count()) await any(p, k); await p.waitForTimeout(400); }
    expect((await save(p)).live.moves.length).toBeGreaterThanOrEqual(n + 2);
    const moves = (await save(p)).live.moves; await p.reload(); await p.waitForSelector('.go'); expect(await p.locator('.next').innerText()).toMatch(/Fortsetzen$/); expect((await save(p)).live.moves).toEqual(moves);
    // The long texts lie in a file of their own. It is there as well.
    await p.getByLabel('Einstellungen').tap(); await p.getByText('Studien', { exact: true }).tap(); await p.waitForSelector('details'); expect(await p.locator('details').count()).toBeGreaterThan(20);
    expect(bad).toEqual([]); expect(foreign).toEqual([]); await c.close();
  }, 110_000 * SLOW);
  it('alles zusammen braucht weniger Platz als drei Fotos, und die Seite erlaubt nur sich selbst', () => {
    const list = readFileSync(join(dir, 'sw.js'), 'utf8').match(/url:\s*["'][^"']+/g)!.map((x) => x.replace(/^url:\s*["']/, '')); expect(list.length).toBeGreaterThan(20); expect(list.reduce((s, x) => s + statSync(join(dir, x)).size, 0)).toBeLessThan(9.5e6); // The 2.4 MB of tasks travel as 1 MB.
    const html = readFileSync(join(dir, 'index.html'), 'utf8'), csp = html.match(/Content-Security-Policy" content="([^"]+)/)![1]!.replaceAll('&#39;', "'"); expect(csp).toContain("default-src 'self'"); expect(csp).toContain("connect-src 'self'"); expect(csp.replace(/https?:|\*/, 'X')).not.toContain('X'); expect(html).not.toMatch(/https?:\/\/(?!www\.w3)/);
  });
});
