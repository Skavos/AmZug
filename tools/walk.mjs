// Goes through the app in a real browser like a person: first start, a round with right and wrong answers, a game with
// a blunder, look back, every page. Needs a running dev server: npx vite --port 5201 --strictPort --host 127.0.0.1
// node tools/walk.mjs <what> [folder for pictures] [width] [height] [light|dark]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [what = 'round', out, w = '412', h = '892', mode = 'light'] = process.argv.slice(2);
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true, colorScheme: mode });
const p = await c.newPage(), errors = [];
p.setDefaultTimeout(20_000);
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(process.env.URL ?? 'http://127.0.0.1:5201/AmZug/');
await p.waitForSelector('main');
let n = 0;
const shot = async (name) => { if (out) await p.screenshot({ path: `${out}/${what}-${String(n++).padStart(2, '0')}-${name}.png` }); };
const say = () => p.evaluate(() => [...document.querySelectorAll('.say h2, .say p')].filter((x) => !x.hidden).map((x) => x.textContent).join(' | '));
const sq = (s) => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97;
/** Tap, tap, as a finger does. */
const tap = async (s) => { const r = await p.locator(`[data-sq="${sq(s)}"]`).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
const play = async (uci) => { await tap(uci.slice(0, 2)); await tap(uci.slice(2, 4)); if (uci[4]) await p.locator('.promote button').first().tap(); };
const press = async (name) => { await p.getByRole('button', { name, exact: false }).first().tap(); };
const ready = () => p.waitForFunction(() => document.querySelector('.keys [data-is=tipp], .keys [data-is=zeig], .keys [data-is=regel], .keys [data-is=mehr]'));
const quiz = () => p.evaluate(() => { const { it, q, line } = window.quiz; return { k: it.k, kind: it.task?.kind, need: it.task?.need ?? 1, good: q.good, line, lure: it.task?.line[1], id: it.id, level: it.task?.level }; });
const start = async (m = 1080) => { await p.evaluate((m) => { const a = window.app; a.store({ ...a.save, placed: m, entry: 'karin', rating: { m, sd: 120, n: 3 }, practice: { m: m + 60, sd: 120, n: 2 }, skill: { all: { m, v: 6000 }, by: {} } }); a.home(); }, m); };

/** One task, right or wrong on purpose. Returns what the app said. */
async function solve(right) {
  await ready(); const q = await quiz(), log = [];
  await shot(`frage-${q.k}`);
  if (right) for (let i = 0; i < q.need; i++) { const m = q.kind === 'chance' ? q.line[i * 2] : q.good[0]; await play(m); if (i < q.need - 1) { await p.waitForTimeout(700); await ready(); } }
  else {
    const m = q.kind === 'trap' ? q.lure : await p.evaluate(async () => { const { moves } = await import('/AmZug/src/core/chess.ts'), { after, read } = await import('/AmZug/src/core/chess.ts'); const { q } = window.quiz; const pos = q.last ? after(read(q.fen), q.last) : read(q.fen); return moves(pos).find((x) => !q.good.includes(x) && x.length === 4 && !after(pos, x).isCheckmate()); });
    await play(m); await p.waitForSelector('[data-is=nochmal]'); log.push(await say()); await shot('falsch'); await p.locator('[data-is=loesung]').tap();
  }
  await p.waitForSelector('[data-is=weiter]'); log.push(await say()); await shot(right ? 'richtig' : 'loesung');
  await p.locator('[data-is=weiter]').tap();
  console.log(`${q.k} ${q.kind ?? ''} ${q.level ?? ''} ${right ? 'richtig' : 'falsch'}: ${log.join('  =>  ')}`);
}

if (what === 'first') {
  await shot('start'); await press('Ich spiele ab und zu');
  for (let i = 0; i < 10; i++) await solve(i % 3 !== 1);
  await p.waitForSelector('.result'); await p.waitForTimeout(1800); await shot('ende'); console.log(await p.locator('main').innerText());
}
if (what === 'round' || what === 'focus') {
  await start(what === 'round' ? 1080 : 900);
  if (what === 'focus') { await p.evaluate(() => { const a = window.app; a.store({ ...a.save, skill: { all: { m: 900, v: 3000 }, by: { fork: { m: -80, v: 3000, n: 20, right: 9 }, pin: { m: -60, v: 3000, n: 12, right: 6 }, free: { m: 60, v: 3000, n: 30, right: 25 } } } }); a.home(); }); await shot('home'); await press('Schwachstellen'); await p.waitForSelector('[data-is=los]'); console.log(await say()); await shot('beispiel'); await p.locator('[data-is=los]').tap(); await p.waitForSelector('[data-is=weiter]'); console.log(await say()); await shot('gezeigt'); await p.locator('[data-is=weiter]').tap(); }
  else { await shot('home'); await press('Runde starten'); }
  for (let i = 0; i < 8; i++) await solve(i !== 2 && i !== 5);
  for (let i = 0; i < 2; i++) await solve(true);
  await p.waitForSelector('.result'); await p.waitForTimeout(1500); await shot('ende'); console.log(await p.locator('main').innerText());
}
if (what === 'game') {
  const short = process.env.SHORT === '1', steps = Number(process.env.MOVES ?? 14), rated = process.env.RATED === '1', silly = !rated;
  await start(Number(process.env.M ?? 1080)); await p.evaluate(() => window.app.do({ do: 'game', foe: 'emil', kind: 'rated' })); await p.waitForTimeout(250); await shot('wahl'); await press(short ? 'Kurzpartie' : rated ? 'Wertungspartie' : 'Übungspartie');
  if (short) { await p.waitForSelector('[data-is=mehr]'); console.log(await say()); await shot('anfang'); }
  let halts = 0;
  for (let i = 0; i < steps; i++) {
    await p.waitForFunction(() => document.querySelector('.keys [data-is=mehr], .keys [data-is=fertig]') || document.querySelector('.end'));
    if (await p.locator('.end').count()) break;
    if (await p.locator('[data-is=fertig]').count()) { console.log(await say()); await shot('acht'); await p.locator('[data-is=fertig]').tap(); break; }
    const m = await p.evaluate(async ([i, silly]) => {
      const { positions } = await import('/AmZug/src/core/review.ts'), { engines } = await import('/AmZug/src/ui/engines.ts'), { fenOf, moves } = await import('/AmZug/src/core/chess.ts');
      const h = positions(window.app.save.live), pos = h.at(-1);
      if (silly && i % 4 === 3) { const all = await engines.lines(fenOf(pos), 'depth 9', 40); return all.at(-2)?.uci ?? moves(pos)[0]; }
      return (await engines.lines(fenOf(pos), 'depth 9'))[0].uci;
    }, [i, silly]);
    if (i === 1) await shot('zug');
    if (i === 6 && !rated) { await p.locator('[data-is=tipp]').tap(); await p.waitForSelector('[data-is=zeig]'); console.log('Tipp:', await say()); await shot('tipp'); await p.locator('[data-is=zeig]').tap(); await p.waitForTimeout(200); console.log('Zug:', await say()); await shot('tippzug'); }
    const t = Date.now(); await play(m);
    await p.waitForFunction(() => document.querySelector('[data-is=zurueck], [data-is=mehr], .end') || /denkt/.test(document.querySelector('.say h2')?.textContent ?? ''));
    if (await p.locator('[data-is=zurueck]').count()) { halts++; console.log(`Halt nach ${Date.now() - t} ms`, m, await say()); await shot('halt'); await p.locator('[data-is=zeigen]').tap(); await p.waitForTimeout(300); console.log('  ', await say()); await shot('gezeigt'); await p.locator('[data-is=trotzdem]').tap(); }
  }
  console.log('Halt', halts, 'Züge', await p.evaluate(() => window.app.save.live?.moves.join(' ')));
  if (!short && !(await p.locator('.end').count())) { await p.waitForSelector('[data-is=mehr]'); await p.locator('[data-is=mehr]').tap(); await shot('beenden'); await p.locator('[data-is=auf]').tap(); }
  const t = Date.now(); await p.waitForSelector('.end', { timeout: 60_000 }); console.log('Durchsicht', Date.now() - t, 'ms'); await p.waitForTimeout(1500); await shot('ergebnis'); console.log(await p.locator('main').innerText());
  if (await p.getByRole('button', { name: 'Rückblick' }).count()) { await press('Rückblick'); const k = await p.evaluate(() => window.app.save.games.at(-1).stops.length); for (let i = 0; i < k; i++) await solve(i > 0); await p.waitForSelector('.end'); await shot('rueckblick'); console.log(await p.locator('main').innerText()); }
}
if (what === 'pages') {
  await start(); await p.evaluate(async () => { const a = window.app, { NODES } = await import('/AmZug/src/core/repertoire.ts'), { learned } = await import('/AmZug/src/core/plan.ts'); let s = a.save; for (const n of NODES.slice(0, 9)) s = learned(s, n, true, Date.now()); a.store({ ...s, days: [[-40, 960], [-30, 1010], [-21, 990], [-12, 1050], [-3, 1075], [0, 1080]].map(([d, r]) => ({ d: Math.floor(Date.now() / 864e5) + d, r })), skill: { all: { m: 1080, v: 3000 }, by: { fork: { m: 60, v: 3000, n: 20, right: 15 }, pin: { m: -90, v: 3000, n: 12, right: 6 }, free: { m: 20, v: 3000, n: 30, right: 25 }, discovered: { m: -40, v: 3000, n: 9, right: 5 } } } }); a.home(); });
  for (const [f, name] of [['home', 'start'], ['line', 'strecke'], ['openings', 'eroeffnungen'], ['endings', 'endspiele'], ['classics', 'meister'], ['standing', 'stand'], ['settings', 'einstellungen'], ['studies', 'studien'], ['sources', 'quellen']]) { await p.evaluate((f) => window.app[f](), f); await p.waitForTimeout(300); if (out) await p.screenshot({ path: `${out}/pages-${name}.png`, fullPage: true }); }
  await p.evaluate(() => window.app.openings()); await press('Italienisch'); await p.waitForTimeout(300); if (out) await p.screenshot({ path: `${out}/pages-eroeffnung.png`, fullPage: true });
}
console.log(errors.length ? `FEHLER ${[...new Set(errors)].join(' / ')}` : 'keine Fehler');
await b.close();
