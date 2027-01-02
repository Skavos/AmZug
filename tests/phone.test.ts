import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { answers, eight, HAS, SLOW, lesson, lostLead, mistake, mistakeRound, move, open, poor, ready, settle, tap, type Page } from './browser.ts';

/** What makes a good game for the phone: starts at once, forgives every interruption, works with one thumb. */
const say = (p: Page): Promise<string> => p.evaluate(() => [...document.querySelectorAll('.say h2, .say p')].filter((x) => !(x as HTMLElement).hidden).map((x) => x.textContent).join(' | '));
/** The main action and what stands with it: on the card of the start and of the games, or as a line above the key. */
const main = (p: Page): Promise<string> => p.locator('.next, .start, .main, .go').first().innerText();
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

  it('eine aufgegebene Partie bleibt beim Neuladen während der Auswertung genau einmal gewertet', () => on(async p => {
    await settle(p); await live(p, START, { rated: true, moves: ['e2e4', 'e7e5'] }); await mine(p);
    await p.locator('[data-is=mehr]').tap();
    await p.locator('[data-is=auf]').tap();
    await p.waitForFunction(() => (window as any).app.save.live?.pending?.end === 'resign');
    await p.reload(); await p.waitForSelector('.home');
    await p.getByText('Zum Ergebnis', { exact: true }).tap();
    await p.waitForSelector('.end');
    const s = await p.evaluate(() => (window as any).app.save);
    expect(s.live).toBeNull();
    expect(s.games).toHaveLength(5);
    expect(s.games.at(-1)).toMatchObject({ rated: true, end: 'resign', score: 0 });
    expect(s.games.at(-1)).not.toHaveProperty('pending');
    expect(s.rating.n).toBe(10);
  }));

  it('eine Sicherung nur mit Formatkennung ersetzt keinen Spielstand', () => on(async p => {
    await settle(p);
    const before = await p.evaluate(() => localStorage.getItem('amzug'));
    await p.evaluate(() => (window as any).app.settings());
    await p.getByText('Einfügen').tap();
    await p.locator('textarea').fill(JSON.stringify({ format: 'amzug-spielstand' }));
    await p.getByText('Laden', { exact: true }).tap();
    expect(await p.locator('main').innerText()).toContain('unvollständig');
    expect(await p.evaluate(() => localStorage.getItem('amzug'))).toBe(before);
  }));

  it('eine begonnene Einstufung geht nach dem Schließen beim nächsten Versuch weiter', () => on(async p => {
    await p.evaluate(async () => { const bank = await (window as any).app.bank(); bank.pick = () => bank.get('1x9wxax'); });
    await p.getByText('Ich kenne die Regeln').tap(); await ready(p);
    await p.locator('[data-is=tipp]').tap(); await move(p, 'b5d6'); await p.waitForSelector('[data-is=weiter]');
    const state = () => p.evaluate(() => (window as any).app.save);
    const before = await state();
    await p.reload(); await p.waitForSelector('main');
    expect(await p.locator('main').innerText()).toContain('Einstufung fortsetzen');
    await p.getByText('Einstufung fortsetzen').tap(); await ready(p);
    expect(await p.locator('.wagons').getAttribute('aria-label')).toBe('Aufgabe 2 von 10');
    expect(await p.locator('.wagons .fehler').count()).toBe(1);
    expect(await state()).toEqual(before);
  }));

  it('eine verspätete Kurzpartie überschreibt keine begonnene Wertungspartie', () => on(async p => {
    await settle(p);
    await p.evaluate(async () => {
      const w = window as any, a = w.app, scenes = await a.scenes();
      a.scenes = () => new Promise(resolve => { w.release = () => resolve(scenes); });
      a.do({ do: 'game', kind: 'short', foe: 'karin' });
    });
    await p.locator('.tabs button', { hasText: 'Partie' }).tap();
    await p.getByText('Wertungspartie', { exact: true }).tap(); await p.locator('.start .go').tap();
    await p.waitForSelector('.desk');
    const live = await p.evaluate(async () => {
      const w = window as any;
      w.release(); await Promise.resolve();
      return w.app.save.live;
    });
    expect(live.rated).toBe(true);
    expect(live.short).toBeUndefined();
  }));

  it('bei einem zweiten Matt stimmen Zug und Erklärung, auch vor Weiter bleibt der Versuch gespeichert', () => on(async (p) => {
    await p.evaluate(async () => {
      const bank = await (window as any).app.bank();
      bank.pick = () => bank.get('1x9wxax'); // Both Sc7 and Sd6 mate, only Sc7 is in the file.
    });
    await p.getByText('Ich spiele ab und zu').tap(); await ready(p);
    await move(p, 'b5d6'); await p.waitForSelector('[data-is=weiter]');
    expect(await say(p)).toContain('Das ist matt.');
    expect(await p.evaluate(() => { const p = (window as any).desk.board.position; return p.isCheckmate() && p.board.getRole(43); })).toBe('knight'); // Sd6, not Sc7.
    await p.getByLabel('Schließen').tap(); await p.reload(); await p.waitForSelector('main');
    const s = await p.evaluate(() => (window as any).app.save);
    expect(s.tasks).toBe(1); expect(s.seen['1x9wxax']).toBeTypeOf('number');
  }));
  it('bei einem anderen guten Zug bleibt die fremde Fortsetzung aus', () => on(async (p) => {
    await p.evaluate(async () => {
      const { app, part } = window as any, bank = await app.bank(), { engines } = await part('src/ui/engines.ts');
      // Both Italian and Spanish are playable. Only the Italian is in this example.
      bank.pick = () => ({ id: 'choices', kind: 'chance', level: 900, motif: null, need: 2,
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
        line: ['b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4'] });
      engines.lines = async (fen: string) => [{ uci: fen.includes(' w ') ? 'f1b5' : 'a7a6', cp: 0 }];
    });
    await p.getByText('Ich spiele ab und zu').tap(); await ready(p); await move(p, 'f1b5');
    await p.waitForSelector('[data-is=weiter]');
    expect(await say(p)).toMatch(/^Richtig \| Geht auch\. Gemeint war: Läufer nach c4\.$/);
    // What was meant stands apart behind the own move and starts from its own board, never from this one.
    const on = (sq: number): Promise<string | undefined> => p.evaluate((sq) => (window as any).desk.board.position.board.getRole(sq), sq);
    expect((await p.locator('.chip').allInnerTexts()).slice(0, 2)).toEqual(['b5', 'c4']); expect(await p.locator('.chip.apart').count()).toBe(1);
    expect([await on(33), await on(26)]).toEqual(['bishop', undefined]); await p.locator('.chip').nth(1).tap(); expect([await on(33), await on(26)]).toEqual([undefined, 'bishop']);
  }));
  it('das gezeigte Beispiel zählt nicht gleich danach als neue Aufgabe', () => on(async (p) => {
    const ids = await p.evaluate(async () => {
      const { app, part } = window as any, { prepare } = await part('src/ui/round.ts');
      const { Bank } = await part('src/core/bank.ts'), t = (await app.bank()).get('1x9wxax');
      // The first task fits both the demo and the round, the others only the round.
      const bank = new Bank(Array.from({ length: 10 }, (_, i) => ({ ...t, id: String(i), level: i ? 760 : 665 })));
      app.bank = async () => bank;
      app.rng = () => 0.99;
      const r = await prepare(app, ['double']);
      return [r.show.task.id, ...r.items.map((x: any) => x.task.id)];
    });
    expect(ids).toHaveLength(9);
    expect(new Set(ids).size).toBe(9);
  }));
  it('wenn die Aufgaben beim ersten Start fehlen, kann man es noch einmal versuchen', () => on(async (p) => {
    await p.route('**/aufgaben.tsv', (route) => route.abort(), { times: 1 });
    await p.getByText('Ich spiele ab und zu').tap();
    await p.getByText('Da fehlt etwas').waitFor({ timeout: 5000 });
    await p.getByText('Zurück', { exact: true }).tap();
    await p.getByText('Ich spiele ab und zu').tap(); await ready(p);
    expect(await p.evaluate(() => (window as any).app.save.tasks)).toBe(0);
  }));
  it('wenn die Prüfung ausfällt, gilt der Zug nicht als Fehler und lässt sich erneut prüfen', () => on(async (p) => {
    await p.evaluate(async () => {
      const { app, part } = window as any, bank = await app.bank(), { engines } = await part('src/ui/engines.ts');
      bank.pick = () => bank.get('1x9wxax');
      const lines = engines.lines;
      engines.lines = async () => { engines.lines = lines; throw new Error('offline'); };
    });
    await p.getByText('Ich spiele ab und zu').tap(); await ready(p);
    await move(p, 'b5a3'); await p.waitForSelector('[data-is=nochmal]');
    expect(await say(p)).toContain('Zug nicht geprüft');
    expect(await p.evaluate(() => (window as any).app.save.tasks)).toBe(0);
    await p.locator('[data-is=nochmal]').tap(); await p.waitForSelector('[data-is=loesung]');
    expect(await p.evaluate(() => (window as any).app.save.tasks)).toBe(1);
    await p.locator('[data-is=nochmal]').tap(); await ready(p); await move(p, 'b5c7');
    await p.locator('[data-is=weiter]').tap(); await ready(p);
    expect(await p.evaluate(() => (window as any).app.save.tasks)).toBe(1);
  }));
  it('beim ersten Start sind es zwei Tipps bis zum ersten Zug, ohne Anmeldung und ohne Anleitung', () => on(async (p) => {
    expect(await p.locator('input, a, dialog').count()).toBe(0);
    const t = Date.now(); await p.getByText('Ich spiele ab und zu').tap(); await ready(p);
    expect(Date.now() - t).toBeLessThan(4000 * SLOW); expect(await say(p)).toMatch(/^(Weiß|Schwarz) am Zug$/);
  }));
  it('danach ist es einer: die Hauptaktion startet sofort', () => on(async (p) => { await settle(p); const t = Date.now(); await p.locator('.go').tap(); await p.waitForSelector('.board, .page .row'); expect(Date.now() - t).toBeLessThan(1500 * SLOW); }));
  it('die vier Seiten unten sind immer einen Tipp entfernt, auf dem Brett stehen sie nicht im Weg', () => on(async (p) => {
    await settle(p); const name = (): Promise<string> => p.locator('h1').innerText(), tab = (t: string): Promise<void> => p.locator('.tabs button', { hasText: t }).tap();
    expect(await p.locator('.tabs button').allInnerTexts()).toEqual(['Heute', 'Üben', 'Partie', 'Fortschritt']);
    for (const t of ['Üben', 'Partie', 'Fortschritt', 'Heute', 'Partie', 'Heute']) { await tab(t); expect(await name()).toBe(t); expect(await p.locator('.tabs [aria-current]').innerText()).toBe(t); }
    await tab('Fortschritt'); await p.evaluate(() => history.back()); await expect.poll(name).toBe('Heute');
    await live(p, START); await mine(p); expect(await p.locator('.tabs').isVisible()).toBe(false);
  }));
  it('beim Seitenwechsel bleibt nichts liegen, auch wenn man schneller tippt, als er dauert', () => on(async (p) => {
    await settle(p); const page = (): Promise<string> => p.evaluate(() => document.body.dataset.page!), left = (): Promise<number> => p.evaluate(() => document.querySelectorAll('.ghost').length);
    // In, back and in again, each while the one before is still moving.
    for (let i = 0; i < 4; i++) { await p.evaluate(() => (window as any).app.openings()); await p.waitForTimeout(40 * i); await p.evaluate(() => history.back()); await p.waitForTimeout(60); }
    await p.evaluate(() => (window as any).app.basics()); expect(await p.locator('h1').innerText()).toBe('Grundlagen'); expect(await page()).toBe('grundlagen');
    await expect.poll(left).toBe(0); expect(await p.evaluate(() => document.querySelectorAll('main').length)).toBe(1); expect(await p.evaluate(() => document.getAnimations().length)).toBe(0);
  }));
  it('gleich nach der Einstufung stimmt schon alles: dieselbe Zahl, nichts ist angeblich gelernt, die Hauptaktion passt zur Zeile', () => on(async (p) => {
    for (const m of [230, 620, 1010, 1640]) {
      await p.evaluate(async (m) => { const a = (window as any).app, { place, did } = await (window as any).part('src/core/plan.ts'), { newSkill } = await (window as any).part('src/core/skill.ts'), { fresh } = await (window as any).part('src/core/save.ts'); a.store(did(place({ ...fresh(), skill: newSkill(m, 170) }), 'round', Date.now())); a.home(); }, m);
      await p.waitForTimeout(700); expect(Number(await p.locator('.power .figure').getAttribute('aria-label'))).toBe(Math.round(m / 50) * 50);
      const text = async (): Promise<string> => (await p.locator('main').innerText()).replace(/\s+/g, ' '), t = await text(); expect(t).toContain('Geschätzt nach zehn Aufgaben'); expect(t, String(m)).not.toMatch(/undefined|NaN/); expect(await p.locator('.next').count()).toBe(1);
      // What the card offers is what one finds under „Üben“ or „Partie“ as well.
      const offered = await p.evaluate(async () => { const a = (window as any).app, { next } = await (window as any).part('src/core/plan.ts'), { offer, heading } = await (window as any).part('src/ui/words.ts'), step = next(a.save, Date.now()); return { do: step.do as string, title: heading(a.save, step, Date.now()).title as string, detail: offer(a.save, step).detail as string }; });
      expect(t).toContain(offered.title); await p.evaluate(() => (window as any).app.practice()); const u = await text(); expect(u, String(m)).not.toMatch(/Alles gelernt|undefined|NaN/); if (offered.do !== 'game') expect(u).toContain(offered.detail);
    }
  }));
  it('ein falscher Zug wird sofort beantwortet, ein richtiger auch', () => on(async (p) => {
    await settle(p); await mistakeRound(p); await move(p, mistake); const t = Date.now(); await p.waitForSelector('[data-is=nochmal]'); expect(Date.now() - t).toBeLessThan(2500 * SLOW);
    expect((await say(p)).split(' | ')[1]!.length).toBeGreaterThan(10);
    await p.locator('[data-is=nochmal]').tap(); await ready(p);
    const u = Date.now(); await move(p, 'b5c7'); await p.waitForSelector('[data-is=weiter]'); expect(Date.now() - u).toBeLessThan(700 * SLOW);
  }));
  it('eine Partie übersteht das Schließen der App, Zug für Zug', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'e2e4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 2); await mine(p);
    const before = await moves(p), at = await p.locator('.board').innerHTML();
    await p.reload(); await p.waitForSelector('.go'); expect(await main(p)).toMatch(/^Übungspartie gegen Karin\n+1 Zug gespielt\. Du bist am Zug\.\n+Fortsetzen$/);
    await p.locator('.go').tap(); await mine(p); expect(await moves(p)).toEqual(before); expect((await p.locator('.board [data-sq]').count())).toBe(64); expect(at.length).toBeGreaterThan(100);
  }));
  it('auch wenn sie mitten im Nachdenken des Gegners schließt', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'd2d4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length > 0); await p.reload();
    await p.waitForSelector('.go'); await p.locator('.go').tap(); await mine(p); expect(await moves(p)).toHaveLength(2);
  }));
  it('die Zurück-Geste führt immer eine Seite zurück und nie aus der App', () => on(async (p) => {
    await settle(p); const page = (): Promise<string> => p.evaluate(() => document.body.dataset.page!), back = async (): Promise<void> => { await p.evaluate(() => history.back()); await p.waitForTimeout(150); };
    await p.locator('button[aria-label=Einstellungen]').tap(); await p.getByText('Studien').first().tap(); await p.waitForFunction(() => document.body.dataset.page === 'studien');
    await back(); expect(await page()).toBe('einstellungen'); await back(); expect(await page()).toBe('start');
    await live(p, START); await mine(p); await back(); expect(await page()).toBe('start'); expect(await main(p)).toMatch(/Fortsetzen$/);
    await p.evaluate(() => (window as any).app.do({ do: 'round' })); await ready(p); await back(); expect(await page()).toBe('start');
  }));
  it('Umwandeln: Der Finger, der den Bauern absetzt, wählt noch nichts aus', () => on(async (p) => {
    await settle(p); await live(p, '8/P5pk/7p/8/8/7P/6PK/8 w - - 0 1'); await mine(p); await tap(p, 'a7'); await tap(p, 'a8'); await p.waitForTimeout(400);
    expect(await p.locator('.promote button').count()).toBe(4); expect(await moves(p)).toEqual([]);
    for (const b of await p.locator('.promote button').all()) { const r = (await b.boundingBox())!; expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44); expect(await b.getAttribute('aria-label')).toBeTruthy(); }
    await p.locator('.promote button').first().tap(); await p.waitForFunction(() => (window as any).app.save.live?.moves.length > 0 || (window as any).app.save.games.length > 4); expect((await moves(p))[0]).toBe('a7a8q');
  }));
  it('eine Eröffnung: antippen, lernen, sehen was dazukam, gleich damit spielen', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.openings()); await p.getByText('Zuerst d4').tap(); await p.getByText('Londoner System').tap(); await p.getByText('Schwarze Dame nach b6').tap();
    await p.waitForSelector('.desk'); await lesson(p, 7); expect(await p.locator('.result h2').innerText()).toBe('Schwarze Dame nach b6');
    expect(await p.locator('.result p').first().innerText()).toBe('4 Züge dazugelernt. Ein Zug kommt morgen noch einmal.'); expect(await p.locator('.result .track i').count()).toBe(5); expect(await p.locator('.result .track .neu').count()).toBe(4);
    expect(await main(p)).toMatch(/Gleich damit spielen$/); await p.locator('.go').tap(); await mine(p);
    expect(await say(p)).toMatch(/^Londoner System \| .*Weiß ist am Zug\.$/); const l = await p.evaluate(() => (window as any).app.save.live); expect(l.short.scene).toBe('o:london'); expect(l.start.split(' ')[0]).toContain('/1q'); expect(l.short.from).toBeGreaterThan(38); expect(l.short.from).toBeLessThan(72);
    // Whoever leaves in the middle finds that game again, and nothing else starts over it.
    const now = (): Promise<unknown> => p.evaluate(() => (window as any).app.save.live), was = await now(); await p.evaluate(() => (window as any).app.home()); expect(await main(p)).toMatch(/Fortsetzen$/);
    await p.locator('.tabs button', { hasText: 'Partie' }).tap(); expect(await p.locator('.kind').count()).toBe(0); expect(await main(p)).toMatch(/Fortsetzen$/); await p.evaluate(() => (window as any).app.do({ do: 'game', foe: 'karin', kind: 'rated' })); await mine(p); expect(await now()).toEqual(was);
  }));
  it('eine Lektion: erst ein Beispiel, dann vier Stellungen, danach steht da, worauf es ankommt', () => on(async (p) => {
    await settle(p); await p.locator('.tabs button', { hasText: 'Üben' }).tap(); await p.locator('.row', { hasText: 'Grundlagen' }).tap(); await p.getByText('König und Angriff').tap(); await p.getByText('Matt auf der Grundreihe').tap();
    for (const label of ['Beispiel zeigen', 'Weiter', 'Jetzt du']) { await p.waitForFunction((x) => document.querySelector('.go')?.textContent?.startsWith(x), label); await p.locator('.go').tap(); }
    for (let n = 0; n < 4; n++) {
      await ready(p); expect(await say(p)).toMatch(/^(Weiß|Schwarz) am Zug$/); const a = await answers(p);
      // The second one goes wrong first: then it says why, and the solution is shown.
      if (n === 1) { await move(p, await poor(p)); await p.waitForSelector('[data-is=nochmal]'); expect((await say(p)).split(' | ').length).toBeGreaterThan(1); await p.locator('[data-is=loesung]').tap(); }
      else await move(p, a.right);
      await p.waitForSelector('[data-is=weiter]'); expect(await say(p)).toMatch(/Das ist matt\./); await p.locator('[data-is=weiter]').tap(); await p.waitForTimeout(250);
    }
    await p.waitForSelector('.end'); const t = (await p.locator('.end').innerText()).replace(/\s+/g, ' '); expect(t).toContain('Die Grundreihe ist die Reihe, auf der der König am Anfang steht.'); expect(await p.locator('.result .figure').first().getAttribute('aria-label')).toBe('3 von 4');
    const b = await p.evaluate(() => (window as any).app.save); expect(b.basics.grundreihe).toMatchObject({ done: 1 }); expect(b.done.at(-1).k).toBe('basic');
    // Whoever wants more of it gets more at once, without the example.
    const seen = await p.evaluate(() => Object.keys((window as any).app.save.seen).filter((x) => x.startsWith('b:')).length); expect(seen).toBe(5); await p.getByText('Weiter üben').tap(); await ready(p); expect(await say(p)).toMatch(/am Zug$/);
    // The next time there are other positions, and no example any more.
    const was = await p.evaluate(() => (window as any).app.save.basics.grundreihe.at); await p.evaluate(() => { const a = (window as any).app; a.home(); a.do({ do: 'basic', id: 'grundreihe' }); }); await ready(p); expect(was).toBeGreaterThanOrEqual(4); expect(await say(p)).toMatch(/am Zug$/);
  }), 60_000);
  it('eine Lektion nennt nur den Gewinn, der auf dem Brett zu sehen ist, sonst steht „am Ende“ da', () => on(async (p) => {
    await settle(p); const gain = () => p.locator('.trade').getAttribute('aria-label'), next = p.getByLabel('Nächster Zug');
    // Paging through, every label but the last one says that it is still to come.
    const walk = async (): Promise<string[]> => { const list = [(await gain())!]; expect(await say(p)).not.toContain('gewinnst'); while (await next.isVisible() && await next.isEnabled()) { await next.tap(); list.push((await gain())!); } return list; };
    for (const [id, moves] of [['ungedeckt', 1], ['gabel', 3]] as const) {
      await p.evaluate((id) => { const a = (window as any).app; a.home(); a.do({ do: 'basic', id }); }, id); await p.locator('.go', { hasText: 'Beispiel zeigen' }).tap(); await p.waitForSelector('.trade:not([hidden])');
      const shown = [await walk()]; await p.locator('.go').tap(); await p.locator('.go', { hasText: 'Jetzt du' }).tap(); await ready(p); expect(await p.locator('.trade').isVisible()).toBe(false);
      await move(p, (await answers(p)).right); await p.waitForSelector('[data-is=weiter]'); expect(await say(p)).toMatch(/^Richtig/); shown.push(await walk());
      for (const l of shown) { expect(l.length, id).toBeGreaterThanOrEqual(moves); expect(l.at(-1), id).toMatch(/^gewinnt (?!am Ende)/); for (const x of l.slice(0, -1)) expect(x, id).toMatch(/^gewinnt/); if (moves > 1) expect(l[0], id).toMatch(/^gewinnt am Ende /); else expect(l, id).toHaveLength(1); }
    }
  }));
  it('gemischte Aufgaben eines Kapitels: vorher steht nicht da, worum es geht, danach, was man noch einmal ansehen kann', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.chapter('motive')); await p.getByText('8 gemischte Aufgaben').tap(); const names = ['Gabel', 'Fesselung', 'Spieß', 'Abzug', 'Verteidiger', 'fangen', 'Opfer'], ids = new Set<string>(); let weak = '';
    for (let n = 0; n < 8; n++) {
      await ready(p); expect(await say(p)).toMatch(/^(Weiß|Schwarz) am Zug$/); const top = await p.locator('.board, main').first().innerText(); for (const x of names) expect(top).not.toContain(x);
      const a = await answers(p), l = await p.evaluate(() => (window as any).quiz.it.lesson); ids.add(l.id);
      if (n === 1) { weak = l.name; await move(p, await poor(p)); await p.waitForSelector('[data-is=nochmal]'); await p.locator('[data-is=loesung]').tap(); } else await move(p, a.right);
      await p.waitForSelector('[data-is=weiter]'); await p.locator('[data-is=weiter]').tap(); await p.waitForTimeout(250);
    }
    await p.waitForSelector('.end'); expect(ids.size).toBeGreaterThan(4); expect(await p.locator('.result .figure').first().getAttribute('aria-label')).toBe('7 von 8'); expect(await p.locator('.end .row').allInnerTexts()).toEqual([weak]);
    // From there straight into the lesson, and after it more of the same.
    await p.locator('.end .row').tap(); await p.waitForFunction(() => document.querySelector('.go')?.textContent?.startsWith('Beispiel zeigen'));
  }), 90_000);
  it('neue Aufgaben werden geholt, bevor sie ausgehen, bleiben auf dem Handy und gehen auch ohne Netz', () => on(async (p) => {
    await settle(p); const have = (): Promise<string[]> => p.evaluate(async () => (await (await caches.open('amzug-nachschub')).keys()).map((r) => r.url.split('/').at(-1)!));
    const count = (): Promise<number> => p.evaluate(async () => (await (window as any).app.bank()).all.filter((t: any) => t.extra).length);
    // Somebody who has already solved every fork that comes with the app.
    await p.evaluate(async () => { const a = (window as any).app, b = await a.bank(); await a.supply(); a.store({ ...a.save, seen: { ...a.save.seen, ...Object.fromEntries(b.all.filter((t: any) => t.motif === 'fork').map((t: any) => [t.id, Math.floor(Date.now() / 864e5)])) } }); await a.supply(['fork']); });
    const files = await have(), n = await count(); expect(files.some((f) => f.startsWith('fork-'))).toBe(true); expect(n).toBeGreaterThan(100);
    await p.route('**/nachschub/**', (r) => r.abort()); await p.reload(); await p.waitForSelector('.go'); expect(await count()).toBe(n);
    await p.evaluate(() => (window as any).app.do({ do: 'focus', motifs: ['fork'] })); await p.waitForFunction(() => Boolean((window as any).quiz) || document.querySelector('.go')); for (let i = 0; i < 40 && !(await p.evaluate(() => Boolean((window as any).desk?.board.onMove))); i++) { if (await p.locator('.keys .go').count()) await p.locator('.keys .go').tap(); await p.waitForTimeout(250); }
    expect(await p.evaluate(() => (window as any).quiz.it.task.kind)).toMatch(/chance|trap/); expect(await have()).toEqual(files);
  }), 60_000);
  it('weicht man in einer Übungspartie vom Gelernten ab, steht es da, ohne zu unterbrechen', () => on(async (p) => {
    await settle(p); await live(p, START); await mine(p); await move(p, 'e2e4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 2); await mine(p);
    const reply = (await moves(p))[1]; if (reply !== 'e7e5') return;
    await move(p, 'd2d3'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 4); await mine(p); expect(await say(p)).toMatch(/^Du bist am Zug \| In deiner Eröffnung kommt hier: Springer nach f3\.$/);
  }));
  it('läuft die Lösung, steht der Satz über den eigenen Fehler nicht mehr da', () => on(async (p) => {
    await settle(p); await mistakeRound(p); await move(p, mistake); await p.waitForSelector('[data-is=nochmal]'); await p.locator('[data-is=loesung]').tap();
    await p.waitForSelector('[data-is=weiter]'); expect((await p.locator('.say h2').innerText()).length).toBeGreaterThan(3); expect(await p.locator('.say').innerText()).not.toMatch(/Noch nicht|Da geht mehr/); expect(await p.locator('.say .gruen, .board .badge').count()).toBeGreaterThan(0);
  }));
  it('wer vom Start aus sofort weitertippt, landet nicht wieder auf dem Start, und die Zurück-Geste geht danach noch', () => on(async (p) => {
    await settle(p); const page = (): Promise<string> => p.evaluate(() => document.body.dataset.page!);
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => { const a = (window as any).app; a.openings(); }); await p.waitForTimeout(150);
      await p.evaluate(() => { const a = (window as any).app; a.home(); a.do({ do: 'round' }); }); await ready(p); await p.waitForTimeout(400); expect(await page()).toBe('brett');
      await p.goBack(); await p.waitForFunction(() => document.body.dataset.page === 'start'); await p.waitForTimeout(150); expect(await page()).toBe('start');
    }
  }));
  it('wer acht Aufgaben liegen lässt, macht an derselben Stelle weiter, und jede Antwort zählt einmal', () => on(async (p) => {
    await settle(p); const s = (): Promise<any> => p.evaluate(() => (window as any).app.save), at = (): Promise<string> => p.evaluate(() => (window as any).quiz.it.id); const n = (await s()).tasks;
    await mistakeRound(p); await move(p, mistake); await p.waitForSelector('[data-is=nochmal], [data-is=weiter]'); expect((await s()).paused.marks).toEqual([false]);
    // Closed right after the answer, with its explanation still on the screen.
    await p.reload(); await p.waitForSelector('.home'); expect(await main(p)).toMatch(/^Aufgaben\n+Noch 7 von 8\.\n+Fortsetzen$/);
    await p.locator('.next .go').tap(); await ready(p); expect(await p.locator('.wagons').getAttribute('aria-label')).toBe('Aufgabe 2 von 8'); expect(await p.locator('.wagons .fehler').count()).toBe(1);
    // Left before the answer: the same position again, and nothing was counted.
    const id = await at(), kept = (await s()).paused; await p.evaluate(() => history.back()); await p.waitForSelector('.home'); await p.locator('.next .go').tap(); await ready(p); expect(await at()).toBe(id); expect((await s()).paused).toEqual(kept); expect((await s()).tasks).toBe(n + 1);
    // „Üben“ leads to the same place.
    await p.evaluate(() => history.back()); await p.waitForSelector('.home'); await p.locator('.tabs button', { hasText: 'Üben' }).tap(); await p.locator('.row').filter({ has: p.getByText('Aufgaben', { exact: true }) }).tap(); await ready(p); expect(await at()).toBe(id);
  }));
  it('eine Partie ohne eigenen Zug lässt sich verwerfen, sie zählt nicht', () => on(async (p) => {
    await settle(p); const before = await p.evaluate(() => (window as any).app.save); await live(p, START, { rated: true }); await mine(p);
    await p.locator('[data-is=mehr]').tap(); expect(await say(p)).toBe('Partie verwerfen? | Du hast noch nicht gezogen. Sie zählt nicht.'); await p.locator('[data-is=nein]').tap(); await mine(p); expect(await p.evaluate(() => (window as any).app.save.live)).not.toBeNull();
    await p.locator('[data-is=mehr]').tap(); await p.locator('[data-is=weg]').tap(); await p.waitForSelector('.start .kind'); expect(await p.evaluate(() => (window as any).app.save)).toEqual({ ...before, live: null });
    // After the first move it is a game, and giving up is the way out.
    await live(p, START, { rated: true }); await mine(p); await move(p, 'e2e4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 2); await mine(p); await p.locator('[data-is=mehr]').tap(); expect(await p.locator('[data-is=weg]').count()).toBe(0); expect(await p.locator('[data-is=auf]').count()).toBe(1);
  }));
  it('die ganze Karte auf dem Start ist ein Knopf, und er startet genau einmal', () => on(async (p) => {
    await settle(p); await p.evaluate(() => { const a = (window as any).app, go = a.do.bind(a); (window as any).began = []; a.do = (x: unknown) => { (window as any).began.push(x); go(x); }; a.home(); });
    const began = (): Promise<unknown[]> => p.evaluate(() => (window as any).began);
    for (const [i, part] of ['.next .pic', '.next h2', '.next .go'].entries()) { await p.locator(part).tap(); await p.waitForSelector('.desk'); expect((await began()).length, part).toBe(i + 1); await p.evaluate(() => (window as any).app.home()); await p.waitForSelector('.home'); }
  }));
  it('auf der Seite „Partie“ startet erst der Knopf, und was dort steht, kommt dann auch', () => on(async (p) => {
    await settle(p);
    for (const kind of ['Übungspartie', 'Wertungspartie', 'Kurzpartie']) {
      await p.locator('.tabs button', { hasText: 'Partie' }).tap(); await p.getByText(kind, { exact: true }).tap(); expect(await p.evaluate(() => (window as any).app.save.live)).toBeNull(); expect(await p.locator('.kind[aria-checked=true]').count()).toBe(1);
      const t = (await p.locator('.start .main p').innerText()).replace(/\s/g, ' '); await p.locator('.start .go').tap(); await p.waitForSelector('.desk'); const l = await p.evaluate(() => (window as any).app.save.live);
      expect(l.rated, kind).toBe(kind === 'Wertungspartie'); expect(Boolean(l.short), kind).toBe(kind === 'Kurzpartie'); expect(t).toContain(`Stärke ${l.strength},`); if (!l.short) expect(t.startsWith(l.side === 'white' ? 'Weiß,' : 'Schwarz,'), t).toBe(true);
      await p.evaluate(() => { const a = (window as any).app; a.store({ ...a.save, live: null }); a.home(); }); await p.waitForSelector('.home');
    }
  }));
  it('auch während sich etwas bewegt, wird die Seite nie breiter als der Schirm', () => on(async (p) => {
    await settle(p); await p.evaluate(() => { const w = window as any; w.most = 0; w.seen = 0; const f = (): void => { w.most = Math.max(w.most, innerWidth, document.documentElement.scrollWidth); w.seen += document.querySelector('.ghost, .wave') ? 1 : 0; requestAnimationFrame(f); }; f(); });
    for (const go of ['openings', 'home', 'basics', 'practice', 'home']) { await p.evaluate((go) => (window as any).app[go](), go); await p.waitForTimeout(450); }
    // The ring round a good move at the edge of the board reaches over it.
    await p.evaluate(async () => { const { app, part } = window as any, { prepare } = await part('src/ui/round.ts'), { items } = await prepare(app), task = (await app.bank()).all.find((x: any) => x.kind === 'chance' && x.need === 1 && x.line[0][2] === 'h' && x.line[0].length === 4); items[0] = { k: 'task', task, id: `t:${task.id}`, back: false }; app.do({ do: 'round' }); });
    await ready(p); await move(p, (await answers(p)).right); await p.waitForSelector('[data-is=weiter]'); await p.waitForTimeout(700);
    const [most, seen] = await p.evaluate(() => [(window as any).most, (window as any).seen]); expect(seen).toBeGreaterThan(5); expect(most).toBe(412);
  }));
  it('wer zurückgeht, steht wieder dort, wo er war', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.openings()); await p.waitForFunction(() => !document.querySelector('.ghost'));
    await p.evaluate(() => scrollTo(0, 260)); await p.waitForFunction(() => scrollY > 200); await p.evaluate(() => addEventListener('click', () => { (window as any).y = scrollY; }, { capture: true, once: true })); const title = await p.locator('h1').innerText(); await p.locator('.list .row').last().tap(); await expect.poll(() => p.locator('h1').innerText()).not.toBe(title); expect(await p.evaluate(() => scrollY)).toBe(0);
    await p.evaluate(() => history.back()); await expect.poll(() => p.locator('h1').innerText()).toBe(title); const [is, was] = await p.evaluate(() => [scrollY, (window as any).y]); expect(was).toBeGreaterThan(50); expect(Math.abs(is - was)).toBeLessThanOrEqual(1);
  }, { h: 640 }));
  it('beim Nachdenken geht der Bildschirm nicht aus, auf den anderen Seiten schon', () => on(async (p) => {
    await p.evaluate(() => { (window as any).held = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { (window as any).held++; const l = Object.assign(new EventTarget(), { release: async () => { (window as any).held--; l.dispatchEvent(new Event('release')); } }); return l; } } }); });
    const held = (): Promise<number> => p.evaluate(() => (window as any).held);
    await settle(p); expect(await held()).toBe(0); await live(p, START); await mine(p); await expect.poll(held).toBe(1); await move(p, 'e2e4'); expect(await held()).toBe(1);
    await p.evaluate(() => (window as any).app.home()); await expect.poll(held).toBe(0);
    // Without it, or where the phone says no, everything goes on as before.
    await p.evaluate(() => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => Promise.reject(new Error('nein')) } }); (window as any).app.do({ do: 'resume' }); }); await p.waitForSelector('.desk');
    await p.evaluate(() => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); (window as any).app.home(); (window as any).app.do({ do: 'resume' }); }); await p.waitForSelector('.desk');
  }));
  it('„Vibrieren“ steht nur da, wo das Handy es kann', () => on(async (p) => {
    const names = async (): Promise<string[]> => { await p.evaluate(() => (window as any).app.settings()); return p.locator('.switch').allInnerTexts(); };
    expect(await names()).toContain('Vibrieren');
    // Firefox on a phone has the function, says yes, and does nothing.
    await p.addInitScript(() => { const real = CSS.supports.bind(CSS) as (...a: string[]) => boolean; (CSS as any).supports = (...a: string[]) => a[0] === '-moz-appearance' || real(...a); }); await p.reload(); await p.waitForSelector('main'); const l = await names(); expect(l).toContain('Geräusche'); expect(l).not.toContain('Vibrieren');
  }));
  it('auf dem Start steht schon die Stellung, die dann auch kommt', () => on(async (p) => {
    const at = (sel: string): Promise<string> => p.evaluate((sel) => [...document.querySelectorAll(`${sel} [data-sq]`)].length ? '' : sel, sel), men = (): Promise<string> => p.evaluate(() => { const d = (window as any).desk.board, b = d.position.board; return `${d.side} ${[...b.occupied].map((s: number) => `${s}${b.get(s).color[0]}${b.get(s).role}`).join(' ')}`; });
    expect(await at('.none')).toBe('.none'); await settle(p);
    const was = await p.evaluate(async () => { const a = (window as any).app, { prepare } = await (window as any).part('src/ui/round.ts'), { quizOf } = await (window as any).part('src/core/plan.ts'), { read, after } = await (window as any).part('src/core/chess.ts'); a.store({ ...a.save, done: [] }); a.home(); const r = await prepare(a), q = quizOf(r.items[0]), pos = q.last ? after(read(q.fen), q.last) : read(q.fen); return `${q.side} ${[...pos.board.occupied].map((s: number) => `${s}${pos.board.get(s).color[0]}${pos.board.get(s).role}`).join(' ')}`; });
    expect(await main(p)).toMatch(/^8 Aufgaben/); await p.waitForSelector('.next .mini'); expect(await p.locator('.next .pic svg').count()).toBe(was.split(' ').length - 1);
    await p.locator('.go').tap(); await ready(p); expect(await men()).toBe(was);
  }));
  it('das Motiv aus der Partie bleibt verborgen, bis die neue Stellung gelöst ist', () => on(async p => {
    const source = await p.evaluate(async () => {
      const { app, part } = window as any, pool = await app.bank();
      const { keep, place, solved, makeRound } = await part('src/core/plan.ts'), { rng } = await part('src/core/rng.ts');
      const now = Date.now(), day = 864e5, t = pool.all.find((x: any) => x.kind === 'chance' && x.motif === 'fork' && x.level >= 700);
      const old = keep(place(app.save), { fen: t.fen, last: t.line[0], good: [t.line[1]], played: '', better: t.line[1], motif: 'fork', foe: 'karin', level: 900, gain: '', why: '', day: Math.floor(now / day) - 3 }, now - 3 * day);
      const x = makeRound(old, pool, now - 2 * day, rng(12)).find((y: any) => y.k === 'own');
      app.store(solved(old, x, { right: true, helped: false, seconds: 12 }, now - 2 * day));
      app.rng = rng(12);
      app.do({ do: 'round' });
      return x.id;
    });
    let count = 0;
    for (let n = 0; n < 8; n++) {
      await ready(p);
      const link = await p.evaluate(() => (window as any).quiz.it.transfer);
      if (link) {
        expect(link).toBe(source); count++;
        expect(await say(p)).toMatch(/^(Weiß|Schwarz) am Zug$/);
        expect(await p.locator('main').innerText()).not.toMatch(/Gabel|Karin/);
      }
      const a = await answers(p);
      for (let step = 0; step < a.need; step++) {
        await p.waitForFunction(() => Boolean((window as any).desk.board.onMove));
        await move(p, step ? await p.evaluate(k => (window as any).quiz.line[2 * k], step) : a.right);
      }
      await p.waitForSelector('[data-is=weiter]');
      if (link) expect(await p.evaluate(id => JSON.parse(localStorage.getItem('amzug')!).cards[id].transfer.step, source)).toBe('trap');
      await p.locator('[data-is=weiter]').tap();
    }
    await p.waitForSelector('.end');
    expect(count).toBe(1);
    expect(await p.locator('.end').innerText()).toContain('Das Motiv kam schon gegen Karin vor.');
    expect(await p.locator('.end h2').innerText()).toBe('Gabel');
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await p.reload(); await p.waitForSelector('main');
    expect(await p.evaluate(id => (window as any).app.save.cards[id].transfer.step, source)).toBe('trap');
  }, { w: 320, h: 568 }), 90_000);
  it('wo man klar besser stand und verlor, spielt man ab dort weiter, gegen denselben Gegner', () => on(async (p) => {
    await settle(p); await lostLead(p);
    expect(await main(p)).toMatch(/^Kurzpartie\n/); expect(await main(p)).toContain('Aus deiner Partie gegen Karin. Hier standest du besser.'); await p.waitForSelector('.next .mini');
    await p.locator('.tabs button', { hasText: 'Partie' }).tap(); expect(await p.locator('.kind[aria-checked=true]').innerText()).toContain('8 Züge aus deiner Partie gegen Karin'); expect(await p.locator('.start .main').innerText()).toMatch(/^Weiß, Stärke \d+, etwa 4\sMin\. Du stehst besser\./);
    await p.locator('.tabs button', { hasText: 'Heute' }).tap(); await p.locator('.next .go').tap(); await mine(p);
    const l = await p.evaluate(() => (window as any).app.save.live); expect(l).toMatchObject({ foe: 'karin', side: 'white', rated: false, short: { from: 88, was: { foe: 'karin', score: 0 } } });
    expect(await say(p)).toMatch(/^Du stehst besser \| Du hast .* mehr.* Die Partie gegen Karin hast du danach verloren\. Weiß ist am Zug\.$/);
    // Closing in between loses nothing.
    await p.reload(); await p.waitForSelector('.home'); await p.locator('.go').tap(); await mine(p); expect(await say(p)).toMatch(/gegen Karin hast du danach verloren/);
    await p.evaluate(async () => { const { app, part } = window as any, { finished } = await part('src/core/plan.ts'), { told } = await part('src/ui/game.ts'), old = app.save; app.store(finished(old, { score: 0.5, end: 'short', accuracy: { loss: 3, moves: 8 }, curve: [88, 86] }, Date.now())); told(app, old); });
    expect(await p.locator('.end').innerText()).toContain('Beim ersten Mal hast du verloren.');
    expect(await p.evaluate(async () => { const { app, part } = window as any, { leadOf } = await part('src/core/leads.ts'); return leadOf(app.save, Date.now() + 3 * 864e5); })).toBeNull();
  }), 60_000);
  it('Motive: die Schwachstellen sind gewählt, alles lässt sich umstellen und gilt nur für diese acht', () => on(async (p) => {
    await settle(p); await p.locator('.tabs button', { hasText: 'Üben' }).tap(); await p.locator('.row').filter({ has: p.getByText('Motive', { exact: true }) }).tap(); await p.waitForSelector('.choices');
    const on = (): Promise<string[]> => p.evaluate(() => [...document.querySelectorAll('.choices [aria-pressed=true]')].map((x) => x.textContent!.replaceAll('\u00AD', ''))), tile = (t: string): Promise<void> => p.locator('.choices button').filter({ hasText: t }).tap();
    expect(await on()).toEqual(['Fesselung', 'Abzug']); expect(await main(p)).toMatch(/^Fesselung und Abzug, etwa 5 Min\.\s+8 Aufgaben lösen$/);
    await tile('Fesselung'); await tile('Abzug'); expect(await on()).toEqual([]); expect(await main(p)).toContain('Alle Motive gemischt'); await tile('Spieß'); expect(await main(p)).toContain('Spieß, etwa');
    await p.getByRole('radio', { name: 'Locker' }).tap(); expect(await p.locator('.page').innerText()).toContain('Etwa 85 von 100 Aufgaben gelingen. Gilt nur für diese acht.');
    await p.locator('.keys .go').tap(); await p.waitForSelector('.desk h1'); expect(await p.locator('.desk h1').innerText()).toBe('Motive');
    expect(await p.evaluate(() => (window as any).app.save.ease)).toBe('normal');
    const level = await p.evaluate(async () => { const { app, part } = window as any, { chance } = await part('src/core/skill.ts'), { prepare } = await part('src/ui/round.ts'); const { items } = await prepare(app, ['skewer'], 'locker'); return { n: items.filter((x: any) => x.task?.motif === 'skewer').length, mean: items.reduce((a: number, x: any) => a + chance(app.save.skill, x.task), 0) / items.length }; });
    expect(level.n).toBe(6); expect(level.mean).toBeGreaterThan(0.79);
    await p.evaluate(() => (window as any).app.motifs()); await p.goBack(); await expect.poll(() => p.locator('h1').innerText()).toBe('Üben'); await p.goBack(); await p.waitForSelector('.home');
  }, { w: 360, h: 640 }), 60_000);
  it('nach acht Aufgaben stehen alle als kleine Bretter da, ein Tipp zeigt die Lösung, Zurück führt wieder dorthin', () => on(async (p) => {
    await settle(p); await eight(p); const list = p.locator('.solved button'), before = await p.evaluate(() => JSON.stringify((window as any).app.save)); expect(await list.count()).toBe(8);
    expect(await p.locator('.solved .gut').count()).toBe(6); expect(await list.nth(2).getAttribute('aria-label')).toMatch(/^Aufgabe 3.*: nicht auf Anhieb\. Lösung ansehen$/);
    for (const back of ['knopf', 'kreuz', 'geste']) {
      await list.nth(2).tap(); await p.waitForSelector('.desk .walk:not([hidden])'); expect(await p.locator('.desk h1').innerText()).toBe('Aufgabe 3'); expect((await say(p)).length).toBeGreaterThan(10);
      if (back === 'knopf') await p.getByText('Zurück', { exact: true }).tap(); else if (back === 'kreuz') await p.getByLabel('Schließen').tap(); else await p.goBack();
      await p.waitForSelector('.end .solved'); expect(await list.count()).toBe(8); expect(await p.locator('.solved.neu').count()).toBe(0);
    }
    // Looking counts for nothing.
    expect(await p.evaluate(() => JSON.stringify((window as any).app.save))).toBe(before); await p.goBack(); await p.waitForSelector('.home');
  }), 60_000);
  it('nach ausgewählten Motiven geht es ab einer gelösten Aufgabe weiter, mit dem Vorteil, den man dort geholt hat', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'focus', motifs: ['fork', 'free'] })); const ends: string[] = [];
    for (let i = 0; i < 60 && !(await p.evaluate(() => Boolean((window as any).desk?.board.onMove))); i++) { if (await p.locator('.keys .go').count()) await p.locator('.keys .go').tap(); await p.waitForTimeout(250); } // First comes an example.
    for (let n = 0; n < 9 && !(await p.locator('.end').count()); n++) {
      await ready(p); if (await p.locator('.end').count()) break;
      const need = (await answers(p)).need;
      for (let k = 0; k < need; k++) { await p.waitForFunction(() => Boolean((window as any).desk.board.onMove)); const m = k ? await p.evaluate((k) => (window as any).quiz.line[k * 2], k) : (await answers(p)).right; await move(p, m); await p.waitForTimeout(80); }
      await p.waitForSelector('[data-is=weiter]'); ends.push(await p.evaluate(() => { const b = (window as any).desk.board.position; return [...b.board.occupied].map((s: number) => `${s}${b.board.get(s).role}`).join(); })); await p.locator('[data-is=weiter]').tap(); await p.waitForTimeout(400);
    }
    await p.waitForSelector('.end'); expect(await main(p)).toMatch(/Gleich damit spielen$/); await p.locator('.go').tap(); await mine(p);
    const l = await p.evaluate(() => (window as any).app.save.live); expect(l.short.scene).toMatch(/^t:/); expect(l.short.from).toBeGreaterThan(50); expect(await say(p)).toMatch(/^Spiel weiter \| /);
    expect(await p.evaluate(async (fen) => { const { read } = await (window as any).part('src/core/chess.ts'), b = read(fen); return [...b.board.occupied].map((s: number) => `${s}${b.board.get(s).role}`).join(); }, l.start)).toSatisfy((x: string) => ends.includes(x));
  }), 90_000);
  it('nutzt man einen groben Fehler des Gegners, steht da, was daran gut war', () => on(async (p) => {
    // The opponent has just put the queen where the knight takes it.
    await settle(p); await live(p, START, { moves: ['e2e4', 'e7e5', 'g1f3', 'd8g5'] }); await mine(p); await move(p, 'f3g5'); await p.waitForFunction(() => /Gut gesehen/.test(document.querySelector('.say h2')!.textContent!), null, { timeout: 8000 * SLOW });
    expect(await say(p)).toBe('Gut gesehen | Du schlägst die Dame auf g5. Sie war nicht gedeckt.'); await mine(p); expect(await moves(p)).toHaveLength(6);
  }));
  it('ein guter Zug ohne Fehler davor wird nicht gelobt', () => on(async (p) => { await settle(p); await live(p, START, { moves: ['e2e4', 'e7e5'] }); await mine(p); const seen: string[] = []; await move(p, 'g1f3'); for (let i = 0; i < 20 && (await moves(p)).length < 4; i++) { seen.push(await say(p)); await p.waitForTimeout(150); } expect(seen.join()).not.toMatch(/Gut gesehen|Halt/); }));
  it('was in der letzten Partie neu war, wird empfohlen und dann gelernt', () => on(async (p) => {
    await settle(p); await p.evaluate(async (start) => {
      const { part, app } = window as any, P = await part('src/core/plan.ts'), now = Date.now(); let s = { ...app.save, games: [], cards: {}, play: { white: 'e4', black: 'e5' } };
      s = P.openingLesson(s, 'italienisch', 0).nodes.reduce((x: any, n: any) => P.learned(x, n, true, now - 4 * 864e5), s);
      s = P.finished({ ...s, live: { start, moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6'], side: 'white', times: [], foe: 'karin', strength: 950, rated: false, seed: 1, helped: 0 } }, { score: 0, end: 'mate', accuracy: null }, now);
      s = P.did(P.did(P.did({ ...s, games: s.games.map((g: any) => ({ ...g, looked: true })), done: [] }, 'round', now), 'round', now), 'game', now); app.store(s); app.home();
    }, START);
    expect(await main(p)).toMatch(/^Eröffnung\s+Gegen Sizilianisch\. So begann deine letzte Partie\.\s+Starten$/);
    await p.locator('.go').tap(); await p.waitForSelector('.say'); await p.waitForFunction(() => /Sizilianisch/.test(document.querySelector('.say h2')!.textContent!)); expect(await say(p)).toBe('Gegen Sizilianisch | So begann deine letzte Partie.');
  }));
  it('Eröffnungen durchspielen: von vorne, ohne Hilfe, bis jede Linie einmal sitzt', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'drill' })); let own = 0, slips = 0;
    const want = (): Promise<string | null> => p.evaluate(async () => { const { app, desk, part } = window as any; if (!desk?.board.onMove || !desk.board.position) return null; const { nodeAt } = await part('src/core/repertoire.ts'), { keyOf } = await part('src/core/chess.ts'); return nodeAt(desk.board.side, keyOf(desk.board.position), app.save.play)?.move ?? null; });
    for (let i = 0; i < 600 && !(await p.locator('.end').count()); i++) {
      const m = await want(); if (!m) { await p.waitForTimeout(80); continue; }
      expect(await say(p)).not.toMatch(/[a-h][1-8]/); // Nothing is given away before the move.
      if (own === 1) { await p.getByText('Zug zeigen').tap(); slips++; await p.waitForTimeout(60); expect((await say(p)).split(' | ')[1]!.length).toBeGreaterThan(10); }
      own++; await move(p, m); await p.waitForTimeout(80);
    }
    await p.waitForSelector('.end'); expect(slips).toBe(1); const n = Number((await p.locator('.result .figure').getAttribute('aria-label'))!.split(' ')[2]); expect(own).toBeGreaterThan(n); expect((await p.locator('.result').innerText())).toMatch(/kommt morgen wieder/);
  }), 90_000);
  it('Halt kommt vor dem Schaden, erst als Frage, und lässt sich zurücknehmen', () => on(async (p) => {
    // The queen goes where a pawn takes it.
    await settle(p); await live(p, 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3'); await mine(p); const t = Date.now(); await move(p, 'f3f6'); await p.waitForSelector('[data-is=zurueck]');
    expect(Date.now() - t).toBeLessThan(5000 * SLOW); expect(await say(p)).toMatch(/^Halt \| Siehst du, was .* jetzt hat\?$/); expect(await moves(p)).toEqual([]);
    await p.locator('[data-is=zeigen]').tap(); await p.waitForTimeout(250); expect(await say(p)).toMatch(/Dame/);
    await p.locator('[data-is=zurueck]').tap(); await mine(p); expect(await moves(p)).toEqual([]); expect(await p.evaluate(() => Object.keys((window as any).app.save.cards).filter((k) => k.startsWith('m:')).length)).toBeGreaterThan(0);
  }));
  it('Halt kommt auch, wenn die App keinen sicheren Grund kennt, und zeigt dann nur die Antwort', () => on(async (p) => {
    await settle(p); await live(p, 'rnb1kr2/ppb3pp/2p5/4p3/2B5/1PPN2P1/P5PP/R1B2RK1 b q - 0 16'); await mine(p); await move(p, 'c8d7'); await p.waitForSelector('[data-is=zurueck]'); expect(await moves(p)).toEqual([]);
    await p.locator('[data-is=zeigen]').tap(); await p.waitForTimeout(250); expect(await say(p)).toBe('Halt | Der Turm schlägt deinen Turm auf f8. Danach stehst du schlechter.');
    // Nothing to learn from it, so it does not come back as a task.
    await p.locator('[data-is=zurueck]').tap(); await mine(p); expect(await p.evaluate(() => Object.keys((window as any).app.save.cards).filter((k) => k.startsWith('m:')).length)).toBe(0);
  }));
  it('die Leiste bewegt sich nur nach eigenen Zügen, sinkt bei Halt und steht nach dem Zurücknehmen wieder wie vorher', () => on(async (p) => {
    const bar = (): Promise<number> => p.evaluate(() => parseFloat((document.querySelector('.gauge') as HTMLElement).style.getPropertyValue('--p')));
    await settle(p); await live(p, START, { moves: 'e2e4 e7e5 d1f3 d7d6'.split(' ') }); await mine(p); await p.waitForTimeout(1500); const before = await bar();
    await move(p, 'f3f6'); await p.waitForSelector('[data-is=zurueck]'); expect(await bar()).toBeLessThan(before - 20);
    await p.locator('[data-is=zurueck]').tap(); await mine(p); expect(await bar()).toBe(before); expect(await say(p)).toMatch(/^Nimm dir Zeit/);
    // The answer must not move it, whatever it is worth.
    await move(p, 'b1c3'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 5); const mineIs = await bar();
    await p.waitForFunction(() => (window as any).app.save.live.moves.length === 6); await mine(p); expect(await bar()).toBe(mineIs);
    expect(await p.locator('.gauge').getAttribute('aria-label')).toMatch(/^Du stehst (klar )?(besser|schlechter|ausgeglichen)$/);
    // The same again after closing the app.
    await p.evaluate(() => { const a = (window as any).app; a.home(); a.do({ do: 'resume' }); }); await mine(p); await p.waitForTimeout(1500); expect(Math.abs(await bar() - mineIs)).toBeLessThan(6);
  }));
  it('in der Wertungspartie gibt es weder Leiste noch „Nimm dir Zeit“, auch an einer heiklen Stelle', () => on(async (p) => {
    const trap = { moves: 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5'.split(' '), hard: [10] };
    await settle(p); await live(p, START, trap); await mine(p); expect(await say(p)).toMatch(/^Nimm dir Zeit/); expect(await p.locator('.gauge').count()).toBe(1); expect(await p.locator('.desk').getAttribute('data-aspect')).toBe('zeit');
    await live(p, START, { ...trap, rated: true }); await mine(p); expect(await say(p)).toMatch(/^Du bist am Zug/); expect(await p.locator('.gauge').count()).toBe(0); expect(await p.locator('.desk').getAttribute('data-aspect')).toBe('ruhe');
  }));
  it('in Partien gibt es keine Hilfe auf Knopfdruck, und eine angefangene aus der Zeit mit Tipps geht weiter', () => on(async (p) => {
    await settle(p); await live(p, START, { moves: 'e2e4 e7e5 g1f3 b8c6'.split(' '), tips: [0, 2] }); await mine(p); expect(await p.locator('.keys button').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') ?? e.textContent))).toEqual(['Voriger Zug', 'Nächster Zug', 'Beenden']);
    await move(p, 'f1c4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length === 6); await mine(p); expect(await p.locator('.keys button').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') ?? e.textContent))).toEqual(['Voriger Zug', 'Nächster Zug', 'Beenden']);
  }));
  it('wer eine Eröffnung geübt hat, bekommt sie in der nächsten Übungspartie, mit der passenden Farbe', () => on(async (p) => {
    await settle(p);
    const { name, side, path } = await p.evaluate(async () => {
      const a = (window as any).app, at = (window as any).part, P = await at('src/core/plan.ts'), { OPENINGS } = await at('src/core/openings.ts'), o = OPENINGS.find((x: any) => x.side === 'black' && !x.choice) ?? OPENINGS.find((x: any) => x.side === 'black'), nodes = P.lineNodes(a.save, o, 0);
      a.store(P.did(nodes.reduce((s: any, n: any) => P.learned(s, n, true, Date.now() + 1000), a.save), 'opening', Date.now())); a.against('karin', 'practice');
      return { name: o.name, side: o.side, path: nodes.at(-1).path as string[] };
    });
    expect(await p.locator('main').innerText()).toContain(name); await p.locator('.go').tap();
    for (let i = 1; i < path.length; i += 2) { await p.waitForFunction((i) => (window as any).app.save.live?.moves.length === i, i); await mine(p); await move(p, path[i]!); }
    await p.waitForFunction((n) => (window as any).app.save.live?.moves.length >= n, path.length); expect((await moves(p)).slice(0, path.length)).toEqual(path);
    expect(await p.evaluate(() => (window as any).app.save.live.side)).toBe(side);
  }));
  it('in der Wertungspartie kommt keiner', () => on(async (p) => { await settle(p); await live(p, 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3', { rated: true }); await mine(p); expect(await p.locator('[data-is=tipp]').count()).toBe(0); await move(p, 'f3f6'); await p.waitForFunction(() => (window as any).app.save.live.moves.length > 0, null, { timeout: 5000 }); }));
  it('eine Kurzpartie endet nach acht eigenen Zügen mit einer Auswertung', () => on(async (p) => {
    await settle(p); await p.evaluate(() => (window as any).app.do({ do: 'game', foe: 'karin', kind: 'short' }));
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
  it('nach einer Aufgabe lässt sich die Lösung Zug für Zug ansehen, und nichts läuft von selbst', () => on(async (p) => {
    await settle(p); await mistakeRound(p); expect(await p.locator('.walk:not([hidden]), .badge, .trade:not([hidden])').count()).toBe(0); // Nothing of it before the move.
    await move(p, mistake); await p.waitForSelector('[data-is=nochmal]'); const at = (): Promise<number> => p.evaluate(() => [...document.querySelectorAll('.chip')].findIndex((c) => c.hasAttribute('aria-current')));
    const men = (): Promise<string> => p.evaluate(() => { const b = (window as any).desk.board.position.board; return [...b.occupied].map((s: number) => `${s}${b.get(s).role[0]}`).join(); }), n = await p.locator('.chip').count(); expect(n).toBeGreaterThan(1);
    const was = [await at(), await men()] as const; await p.waitForTimeout(900); expect([await at(), await men()]).toEqual(was);
    await p.locator('.chip').first().tap(); expect(await at()).toBe(0); expect(await p.getByLabel('Voriger Zug').isDisabled()).toBe(true); const first = [await men(), await say(p)];
    for (let i = 1; i < n; i++) { await p.getByLabel('Nächster Zug').tap(); expect(await at()).toBe(i); expect((await say(p)).split(' | ')[1]!.length).toBeGreaterThan(8); }
    expect(await p.getByLabel('Nächster Zug').isDisabled()).toBe(true); expect(await men()).not.toBe(first[0]);
    for (let i = 1; i < n; i++) await p.getByLabel('Voriger Zug').tap(); expect([await men(), await say(p)]).toEqual(first);
    // Whoever has looked around starts again from the task, with nothing left on the board.
    await p.locator('[data-is=nochmal]').tap(); await ready(p); expect(await p.locator('.walk:not([hidden]), .badge, .ray, .aim').count()).toBe(0); await move(p, 'b5c7'); await p.waitForSelector('[data-is=weiter]'); expect(await say(p)).toContain('Das ist matt.');
  }));
  it('in der Partie zurückblättern: Der Zug von früher steht in Worten da, gezogen wird dabei nie', () => on(async (p) => {
    for (const rated of [false, true]) {
      await settle(p); await live(p, START, { rated, moves: 'e2e4 e7e5 g1f3 b8c6'.split(' ') }); await mine(p); const now = await say(p), men = (): Promise<number> => p.evaluate(() => (window as any).desk.board.position.board.getRole(42) ? 1 : 0); // c6
      expect(await p.getByLabel('Nächster Zug').isDisabled()).toBe(true); await p.getByLabel('Voriger Zug').tap(); expect(await say(p)).toBe('Zug 2 | Du: Springer nach f3.'); expect(await men()).toBe(0);
      await p.getByLabel('Voriger Zug').tap(); expect(await say(p)).toBe('Zug 1 | Karin: Bauer nach e5.');
      // A tap on the board leads back, it does not move the piece under it.
      await tap(p, 'f1'); await expect.poll(men).toBe(1); expect(await say(p)).toBe(now); await p.waitForTimeout(200); expect(await moves(p)).toHaveLength(4);
      await p.getByLabel('Voriger Zug').tap(); await p.getByText('Weiterspielen').tap(); expect(await say(p)).toBe(now); await move(p, 'f1c4'); await p.waitForFunction(() => (window as any).app.save.live.moves.length > 4); expect((await moves(p))[4]).toBe('f1c4');
    }
  }));
  it('„Nimm dir Zeit“ gilt nur für die Stellung am Zug, nicht für die Züge davor', () => on(async (p) => {
    await settle(p); await live(p, START, { moves: 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5'.split(' '), hard: [10] }); await mine(p); const aspect = (): Promise<string | null> => p.locator('.desk').getAttribute('data-aspect'); expect(await aspect()).toBe('zeit');
    await p.getByLabel('Voriger Zug').tap(); expect(await aspect()).toBe('ruhe'); await p.getByLabel('Nächster Zug').tap(); expect(await aspect()).toBe('zeit'); expect(await say(p)).toMatch(/^Nimm dir Zeit/);
  }));
  it('geschlagene Figuren stehen am Brettrand, auf der richtigen Seite und mit der richtigen Summe', () => on(async (p) => {
    const rows = (): Promise<string[]> => p.evaluate(() => [...document.querySelectorAll('.taken')].map((x) => `${x.querySelectorAll('.pc').length} ${x.getAttribute('aria-label')}`));
    // Black has lost a queen and a pawn, White a knight.
    await settle(p); await live(p, START, { moves: 'e2e4 d7d5 e4d5 d8d5 b1c3 d5e5 f1e2 e5c3 d2c3'.split(' ').slice(0, 8) }); await p.waitForSelector('.keys [data-is=mehr], [data-is=zurueck]'); expect(await rows()).toEqual(['2 Dir fehlen: Bauer und Springer. 3 Punkte mehr.', '1 Dem Gegner fehlen: Bauer.']);
    await move(p, 'd2c3'); await p.waitForFunction(() => document.querySelectorAll('.taken')[1]!.querySelectorAll('.pc').length === 2); expect((await rows())[1]).toMatch(/Dame.* 6 Punkte mehr\.$/); expect((await rows())[0]).not.toMatch(/mehr/);
  }));
  it('eine gespielte Partie ansehen: Zug für Zug, Zeichen nur an den wichtigen Stellen', () => on(async (p) => {
    await settle(p); await p.evaluate(async (start) => {
      const { app, part } = window as any, { told } = await part('src/ui/game.ts'), old = app.save, moves = 'e2e4 e7e5 g1f3 b8c6 f1c4 h7h6 d2d4 e5d4 f3d4 c6d4 d1d4 d8f6'.split(' ');
      app.store({ ...old, games: [...old.games, { ...old.games.at(-1), start, moves, side: 'white', foe: 'karin', rated: false, score: 0, looked: false, signs: [{ n: 8, is: 'fehler' }], stops: [] }] }); told(app, old);
    }, START);
    await p.getByText('Partie ansehen').tap(); await p.waitForSelector('.watch .chip'); expect(await p.locator('.chip').count()).toBe(12); expect(await p.locator('.chip .badge').count()).toBe(1);
    expect(await p.evaluate(() => [...document.querySelectorAll('.chip')].findIndex((c) => c.hasAttribute('aria-current')))).toBe(8); // It opens where the sign is.
    await p.locator('.chip').first().scrollIntoViewIfNeeded(); await p.locator('.chip').first().tap(); expect(await p.locator('.board .badge').count()).toBe(0);
    for (let i = 1; i < 12; i++) { await p.getByLabel('Nächster Zug').tap(); expect(await p.locator('.board .badge').count(), `${i}`).toBe(i === 8 ? 1 : 0); }
    // The row glides there, on a slow machine it is still on its way after the last tap.
    await expect.poll(() => p.evaluate(() => { const r = document.querySelector('.chip[aria-current]')!.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), { timeout: 2000 }).toBe(true);
    await p.evaluate(() => history.back()); await p.waitForSelector('.end'); expect(await p.evaluate(() => document.body.dataset.page)).toBe('ergebnis');
  }));
  it('beim Spielen rollt nichts, auf keinem Schirm', () => Promise.all([[412, 892], [360, 640], [320, 568]].map(([w, h]) => on(async (p) => { await settle(p); await live(p, START); await mine(p); const d = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight]); expect(d[0]!, `${w}`).toBeLessThanOrEqual(d[1]!); }, { w, h }))).then(() => undefined));
  it('mit doppelt so großer Schrift bleibt alles lesbar und erreichbar', () => on(async (p) => {
    await settle(p); await p.addStyleTag({ content: 'html { -webkit-text-size-adjust: 200% !important; }' });
    const check = async (name: string): Promise<void> => {
      await p.waitForTimeout(250); await p.waitForFunction(() => !document.querySelector('.ghost'));
      const r = await p.evaluate(() => { const v = innerWidth, all = [...document.querySelectorAll<HTMLElement>('main *')].filter((e) => !e.closest('svg, .board, .map') && e.getClientRects().length); return { wide: document.documentElement.scrollWidth - v, out: all.filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > v + 1 || b.left < -1); }).map((e) => `${e.className} ${e.textContent!.slice(0, 30)}`), size: Math.max(...all.map((e) => parseFloat(getComputedStyle(e).fontSize))) }; });
      expect(r.wide, name).toBeLessThanOrEqual(0); expect(r.out, name).toEqual([]);
      for (const b of await p.locator('.keys button, .go').all()) { await b.scrollIntoViewIfNeeded(); const q = (await b.boundingBox())!; expect(q.y + q.height, name).toBeLessThanOrEqual(893); }
    };
    await check('start'); for (const f of ['standing', 'settings', 'openings', 'line', 'studies']) { await p.evaluate((f) => (window as any).app[f](), f); await check(f); }
    await mistakeRound(p); await move(p, mistake); await p.waitForSelector('[data-is=nochmal]'); await check('falsch');
  }));
  it('wer weniger Bewegung will, sieht keine', () => on(async (p) => {
    await settle(p); await mistakeRound(p); await move(p, mistake);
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
