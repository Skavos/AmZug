import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { answers, HAS, SLOW, lesson, move, open, ready, settle, tap, type Page } from './browser.ts';

/** What makes a good game for the phone: starts at once, forgives every interruption, works with one thumb. */
const say = (p: Page): Promise<string> => p.evaluate(() => [...document.querySelectorAll('.say h2, .say p')].filter((x) => !(x as HTMLElement).hidden).map((x) => x.textContent).join(' | '));
const main = (p: Page): Promise<string> => p.locator('.go').first().innerText();
/** A running game from any position. */
const live = (p: Page, start: string, more: object = {}): Promise<void> => p.evaluate(([start, more]) => { const a = (window as any).app; a.store({ ...a.save, live: { start, moves: [], side: (start as string).split(' ')[1] === 'w' ? 'white' : 'black', times: [], foe: 'karin', strength: 1000, rated: false, seed: 5, helped: 0, ...(more as object) } }); a.do({ do: 'resume' }); }, [start, more] as const);
const moves = (p: Page): Promise<string[]> => p.evaluate(() => (window as any).app.save.live?.moves ?? []);
const mine = (p: Page): Promise<unknown> => p.waitForSelector('.keys [data-is=mehr]');
const best = (p: Page): Promise<string> => p.evaluate(async () => { const at = (window as any).part, { positions } = await at('src/core/review.ts'), { engines } = await at('src/ui/engines.ts'), { fenOf } = await at('src/core/chess.ts'); return (await engines.lines(fenOf(positions((window as any).app.save.live).at(-1)), 'depth 8'))[0].uci; });
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe.runIf(HAS)('Am Handy', () => {
  let s: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => { s = await open(); const p = await s.page(); await settle(p); await p.context().close(); }, 60_000);
  afterAll(() => s?.close());
  const on = async (f: (p: Page) => Promise<void>, size = {}): Promise<void> => { const p = await s.page(size), bad: string[] = []; p.on('pageerror', (e) => bad.push(e.message)); p.on('dialog', (d) => { bad.push(`Fenster: ${d.message()}`); void d.dismiss(); }); try { await f(p); expect(bad).toEqual([]); } finally { await p.context().close(); } };

  it('beim ersten Start sind es zwei Tipps bis zum ersten Zug, ohne Anmeldung und ohne Anleitung', () => on(async (p) => {
    expect(await p.locator('input, a, dialog').count()).toBe(0);
    const t = Date.now(); await p.getByText('Ich spiele ab und zu').tap(); await ready(p);
    expect(Date.now() - t).toBeLessThan(4000 * SLOW); expect(await say(p)).toMatch(/^(Weiß|Schwarz) am Zug$/);
  }));
  it('danach ist es einer: die Hauptaktion startet sofort', () => on(async (p) => { await settle(p); const t = Date.now(); await p.locator('.go').tap(); await p.waitForSelector('.board, .page .row'); expect(Date.now() - t).toBeLessThan(1500 * SLOW); }));
  it('gleich nach der Einstufung stimmt schon alles: dieselbe Zahl, nichts ist angeblich gelernt, die Hauptaktion passt zur Zeile', () => on(async (p) => {
    for (const m of [230, 620, 1010, 1640]) {
      await p.evaluate(async (m) => { const a = (window as any).app, { place, did } = await (window as any).part('src/core/plan.ts'), { newSkill } = await (window as any).part('src/core/skill.ts'), { fresh } = await (window as any).part('src/core/save.ts'); a.store(did(place({ ...fresh(), skill: newSkill(m, 170) }), 'round', Date.now())); a.home(); }, m);
      await p.waitForTimeout(700); expect(Number(await p.locator('.power .flaps').getAttribute('aria-label'))).toBe(Math.round(m / 50) * 50);
      const t = (await p.locator('main').innerText()).replace(/\s+/g, ' '); expect(t).toContain('geschätzt nach zehn Aufgaben'); expect(t, String(m)).not.toMatch(/Alles gelernt|undefined|NaN/); expect(await p.locator('.departures .lit').count()).toBe(1);
      const lit = (await p.locator('.departures .lit').innerText()).split('\n')[0]!; expect((await p.locator('.go').innerText()).toLowerCase()).toContain(lit.toLowerCase());
    }
  }));
  it('ein falscher Zug wird sofort beantwortet, ein richtiger auch', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'round' })); await ready(p);
    const a = await answers(p); await move(p, a.wrong); const t = Date.now(); await p.waitForSelector('[data-is=nochmal]'); expect(Date.now() - t).toBeLessThan(2500 * SLOW);
    expect((await say(p)).split(' | ')[1]!.length).toBeGreaterThan(10);
    await p.locator('[data-is=nochmal]').tap(); await ready(p);
    if (a.need === 1) { const u = Date.now(); await move(p, a.right); await p.waitForSelector('[data-is=weiter]'); expect(Date.now() - u).toBeLessThan(700 * SLOW); }
  }));
  it('eine Partie übersteht das Schließen der App, Zug für Zug', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'e2e4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 2); await mine(p);
    const before = await moves(p), at = await p.locator('.board').innerHTML();
    await p.reload(); await p.waitForSelector('.go'); expect(await main(p)).toMatch(/^Partie fortsetzen/);
    await p.locator('.go').tap(); await mine(p); expect(await moves(p)).toEqual(before); expect((await p.locator('.board [data-sq]').count())).toBe(64); expect(at.length).toBeGreaterThan(100);
  }));
  it('auch wenn sie mitten im Nachdenken des Gegners schließt', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'd2d4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length > 0); await p.reload();
    await p.waitForSelector('.go'); await p.locator('.go').tap(); await mine(p); expect(await moves(p)).toHaveLength(2);
  }));
  it('die Zurück-Geste führt immer eine Seite zurück und nie aus der App', () => on(async (p) => {
    await settle(p); const page = (): Promise<string> => p.evaluate(() => document.body.dataset.page!), back = async (): Promise<void> => { await p.evaluate(() => history.back()); await p.waitForTimeout(150); };
    await p.locator('button[aria-label=Einstellungen]').tap(); await p.getByText('Studien').first().tap(); expect(await page()).toBe('studien');
    await back(); expect(await page()).toBe('einstellungen'); await back(); expect(await page()).toBe('start');
    await live(p, START); await mine(p); await back(); expect(await page()).toBe('start'); expect(await main(p)).toMatch(/fortsetzen/);
    await p.evaluate(() => (window as any).app.do({ do: 'round' })); await ready(p); await back(); expect(await page()).toBe('start');
  }));
  it('Umwandeln: Der Finger, der den Bauern absetzt, wählt noch nichts aus', () => on(async (p) => {
    await settle(p); await live(p, '8/P5pk/7p/8/8/7P/6PK/8 w - - 0 1'); await mine(p); await tap(p, 'a7'); await tap(p, 'a8'); await p.waitForTimeout(400);
    expect(await p.locator('.promote button').count()).toBe(4); expect(await moves(p)).toEqual([]);
    for (const b of await p.locator('.promote button').all()) { const r = (await b.boundingBox())!; expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44); expect(await b.getAttribute('aria-label')).toBeTruthy(); }
    await p.locator('.promote button').first().tap(); await p.waitForFunction(() => (window as any).app.save.live?.moves.length > 0 || (window as any).app.save.games.length > 4); expect((await moves(p))[0]).toBe('a7a8q');
  }));
  it('eine Eröffnung: antippen, lernen, sehen was dazukam, gleich damit spielen', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.openings()); await p.getByText('Zuerst d4').tap(); await p.getByText('Londoner System').tap(); await p.getByText('Schwarz spielt Db6').tap();
    await p.waitForSelector('.desk'); await lesson(p, 7); expect(await p.locator('.result h2').innerText()).toBe('Schwarz spielt Db6');
    expect(await p.locator('.result p').first().innerText()).toBe('4 Züge dazugelernt. Ein Zug kommt morgen noch einmal.'); expect(await p.locator('.result .track i').count()).toBe(5); expect(await p.locator('.result .track .neu').count()).toBe(4);
    expect(await main(p)).toMatch(/^Gleich damit spielen/); await p.locator('.go').tap(); await mine(p);
    expect(await say(p)).toMatch(/^Londoner System \| .*Weiß ist am Zug\.$/); const l = await p.evaluate(() => (window as any).app.save.live); expect(l.short.scene).toBe('o:london'); expect(l.start.split(' ')[0]).toContain('/1q'); expect(l.short.from).toBeGreaterThan(38); expect(l.short.from).toBeLessThan(72);
    // Whoever leaves in the middle finds that game again, and nothing else starts over it.
    await p.evaluate(() => (window as any).app.home()); expect(await main(p)).toMatch(/fortsetzen/); await p.evaluate(() => (window as any).app.do({ do: 'game', foe: 'karin', kind: 'rated' })); expect(await p.locator('.row:not(:disabled)').count()).toBe(0); expect(await main(p)).toMatch(/fortsetzen/);
  }));
  it('weicht man in einer Übungspartie vom Gelernten ab, steht es da, ohne zu unterbrechen', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'e2e4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 2); await mine(p);
    const reply = (await moves(p))[1]; if (reply !== 'e7e5') return;
    await move(p, 'd2d3'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 4); await mine(p); expect(await say(p)).toMatch(/^Du bist am Zug \| Hier war Sf3 geplant\.$/);
  }));
  it('Halt kommt vor dem Schaden, erst als Frage, und lässt sich zurücknehmen', () => on(async (p) => {
    // The queen goes where a pawn takes it.
    await settle(p); await live(p, 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3'); await mine(p); const t = Date.now(); await move(p, 'f3f6'); await p.waitForSelector('[data-is=zurueck]');
    expect(Date.now() - t).toBeLessThan(5000 * SLOW); expect(await say(p)).toMatch(/^Halt \| Siehst du, was .* jetzt hat\?$/); expect(await moves(p)).toEqual([]);
    await p.locator('[data-is=zeigen]').tap(); await p.waitForTimeout(250); expect(await say(p)).toMatch(/Dame/);
    await p.locator('[data-is=zurueck]').tap(); await mine(p); expect(await moves(p)).toEqual([]); expect(await p.evaluate(() => Object.keys((window as any).app.save.cards).filter((k) => k.startsWith('m:')).length)).toBeGreaterThan(0);
  }));
  it('in der Wertungspartie kommt keiner', () => on(async (p) => { await settle(p); await live(p, 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3', { rated: true }); await mine(p); expect(await p.locator('[data-is=tipp]').count()).toBe(0); await move(p, 'f3f6'); await p.waitForFunction(() => (window as any).app.save.live.moves.length > 0, null, { timeout: 5000 }); }));
  it('eine Kurzpartie endet nach acht eigenen Zügen mit einer Auswertung', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'game', foe: 'karin', kind: 'short' })); await p.getByText('Kurzpartie').first().tap();
    let own = 0;
    for (; own < 9; own++) {
      await p.waitForFunction(() => document.querySelector('.keys [data-is=mehr], .keys [data-is=fertig], .end')); if (await p.locator('[data-is=fertig], .end').count()) break;
      const n = (await moves(p)).length; await move(p, await best(p));
      await p.waitForFunction((n) => (window as any).app.save.live === null || (window as any).app.save.live === undefined || (window as any).app.save.live.moves.length > n || document.querySelector('[data-is=trotzdem]'), n);
      if (await p.locator('[data-is=trotzdem]').count()) await p.locator('[data-is=trotzdem]').tap();
    }
    expect(own).toBeLessThanOrEqual(8);
    if (await p.locator('[data-is=fertig]').count()) { expect(own).toBe(8); expect(await say(p)).toMatch(/^(Verbessert|Gehalten|Abgerutscht) \| Am Anfang standest du (ausgeglichen|besser|schlechter), jetzt/); await p.locator('[data-is=fertig]').tap(); }
    await p.waitForSelector('.end', { timeout: 40_000 }); expect(await p.locator('.go').count()).toBe(1); expect(await p.evaluate(() => (window as any).app.save.games.length)).toBe(5);
  }), 90_000);
  it('Ziehen geht so gut wie Tippen, und ein Tipp daneben tut nichts', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); const at = async (q: string): Promise<{ x: number; y: number }> => { const r = (await p.locator(`[data-sq="${(q.charCodeAt(1) - 49) * 8 + q.charCodeAt(0) - 97}"]`).boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    await tap(p, 'e5'); await tap(p, 'e2'); await tap(p, 'e7'); expect(await moves(p)).toEqual([]);
    const a = await at('g1'), b = await at('f3'); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await p.mouse.move(b.x, b.y, { steps: 4 }); await p.mouse.up();
    await p.waitForFunction(() => (window as any).app.save.live.moves[0] === 'g1f3');
  }));
  it('beim Spielen rollt nichts, auf keinem Schirm', () => Promise.all([[412, 892], [360, 640], [320, 568]].map(([w, h]) => on(async (p) => { await settle(p); await live(p, START); await mine(p); const d = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight]); expect(d[0]!, `${w}`).toBeLessThanOrEqual(d[1]!); }, { w, h }))).then(() => undefined));
  it('mit doppelt so großer Schrift bleibt alles lesbar und erreichbar', () => on(async (p) => {
    await settle(p); await p.addStyleTag({ content: 'html { -webkit-text-size-adjust: 200% !important; }' });
    const check = async (name: string): Promise<void> => {
      await p.waitForTimeout(250);
      const r = await p.evaluate(() => { const v = innerWidth, all = [...document.querySelectorAll<HTMLElement>('main *')].filter((e) => !e.closest('svg, .board, .map') && e.getClientRects().length); return { wide: document.documentElement.scrollWidth - v, out: all.filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > v + 1 || b.left < -1); }).map((e) => `${e.className} ${e.textContent!.slice(0, 30)}`), size: Math.max(...all.map((e) => parseFloat(getComputedStyle(e).fontSize))) }; });
      expect(r.wide, name).toBeLessThanOrEqual(0); expect(r.out, name).toEqual([]);
      for (const b of await p.locator('.keys button, .go').all()) { await b.scrollIntoViewIfNeeded(); const q = (await b.boundingBox())!; expect(q.y + q.height, name).toBeLessThanOrEqual(893); }
    };
    await check('start'); for (const f of ['standing', 'settings', 'openings', 'line', 'studies']) { await p.evaluate((f) => (window as any).app[f](), f); await check(f); }
    await p.evaluate(() => (window as any).app.do({ do: 'round' })); await ready(p); const a = await answers(p); await move(p, a.wrong); await p.waitForSelector('[data-is=nochmal]'); await check('falsch');
  }));
  it('wer weniger Bewegung will, sieht keine', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'round' })); await ready(p); const a = await answers(p); await move(p, a.wrong);
    const n = await p.evaluate(() => document.getAnimations().length); await p.waitForSelector('[data-is=nochmal]'); expect(n + await p.evaluate(() => document.getAnimations().length)).toBe(0);
  }, { calm: true }));
  it('eine Sicherung kommt als Datei oder als Text zurück, eine falsche ändert nichts, und alles lässt sich zurücknehmen', () => on(async (p) => {
    await settle(p, 1080); const was = await p.evaluate(() => JSON.stringify((window as any).app.save)), old = JSON.stringify({ ...JSON.parse(was), tasks: 4321 }), n = (): Promise<number> => p.evaluate(() => (window as any).app.save.tasks);
    await p.evaluate(() => (window as any).app.settings()); await p.getByText('Einfügen').tap(); const file = p.locator('input[type=file]'), note = p.locator('main [role=status]').last();
    await file.setInputFiles({ name: 'dagobert.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"dagobert-backup"}') }); await p.waitForFunction(() => document.body.textContent!.includes('Das ist keine Sicherung von Am Zug.')); expect(await n()).toBe(JSON.parse(was).tasks);
    await file.setInputFiles({ name: 'amzug.json', mimeType: 'application/json', buffer: Buffer.from(old) }); await p.waitForFunction(() => document.body.textContent!.includes('Geladen.')); expect(await n()).toBe(4321); expect(await p.evaluate(() => JSON.parse(localStorage.getItem('amzug')!).tasks)).toBe(4321);
    await note.getByText('Rückgängig').tap(); expect(await n()).toBe(JSON.parse(was).tasks);
    await p.getByText('Einfügen').tap(); await p.locator('textarea').fill(old); await p.getByText('Laden', { exact: true }).tap(); expect(await n()).toBe(4321);
  }));
  it('ein kaputter oder fremder Speicher hält die App nicht auf, und fremde Schlüssel bleiben', () => on(async (p) => {
    const key = await p.evaluate(async () => (await (window as any).part('src/core/save.ts')).KEY as string);
    await p.evaluate((k) => { localStorage.setItem(k, '{"v":1,"games":7,'); localStorage.setItem('looping', 'x'); }, key); await p.reload(); await p.waitForSelector('main'); expect(await p.locator('h1').innerText()).toBe('Am Zug'); expect(await p.evaluate(() => localStorage.getItem('looping'))).toBe('x');
  }));
});
