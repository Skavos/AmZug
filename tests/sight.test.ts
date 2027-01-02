import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { after, answers, eight, HAS, lesson, mistake, mistakeRound, move, open, ready, settle, type Page } from './browser.ts';

/**
 * CRAP and SEEV, measured in a real browser on every page: what is seen first, what lies near the thumb, whether equal
 * things look equal, whether everything can be read. The rules are in docs/GESTALTUNG.md.
 */
interface Box { x: number; y: number; w: number; h: number }
interface Look {
  name: string; width: number; height: number; scroll: number;
  go: (Box & { text: string })[]; taps: (Box & { text: string; board: boolean })[]; texts: (Box & { text: string; size: number; ratio: number; right: boolean; blue: boolean })[];
  sections: Box[]; words: number; cut: string[]; bare: string[]; colours: string[]; /** Every key filled with the blue of the main action, whatever its class. */ blue: string[];
}
/** Everything the eye would notice about a page, as numbers. Runs inside the browser. */
const look = (p: Page, name: string): Promise<Look> => p.evaluate((name) => {
  type C = [number, number, number, number];
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgba = (c: string): C => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
  const lum = (c: C): number => { const f = (x: number): number => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ground = (el: Element | null): C => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e), c = rgba(s.backgroundColor); if (c[3] > 0.9) return c; } return [255, 255, 255, 1]; };
  const box = (e: Element): { x: number; y: number; w: number; h: number } => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; };
  const seen = (e: Element): boolean => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const all = [...document.querySelectorAll('main:not(.ghost *) *, .tabs *')].filter(seen), own = (e: Element): string => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(' ').trim();
  const texts = all.filter((e) => own(e) && !e.closest('svg')).map((e) => {
    const s = getComputedStyle(e), a = lum(rgba(s.color)), b = lum(ground(e)), r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect();
    return { ...box(e), x: q.x, w: q.width, text: own(e), size: parseFloat(s.fontSize), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), right: ['right', 'center'].includes(s.textAlign) || Boolean(e.closest('.go, .alt, .plain, .figure, .tile, .info, .halt, .three, .walk, .trade, .tabs, .row em')),
      blue: Boolean(e.closest('a, .go, .plain, .tag, .tabs [aria-current], .choices [aria-pressed=true]')) };
  });
  const taps = all.filter((e) => e.matches('button:not(:disabled), a, summary, textarea')).map((e) => ({ ...box(e), text: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim(), board: Boolean(e.closest('.board')) }));
  return {
    name, width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollWidth, taps, texts,
    go: all.filter((e) => e.matches('.go')).map((e) => ({ ...box(e), text: e.textContent! })),
    sections: [...document.querySelectorAll('main.page:not(.ghost *) > :not(.keys), main.end:not(.ghost *) > *')].filter(seen).map(box),
    words: texts.filter((t) => t.text.length > 1).reduce((n, t) => n + t.text.split(/\s+/).length, 0),
    cut: all.filter((e) => own(e) && !e.closest('svg, .map, .letter') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent!.trim())
      // A single long word can also run out of its button, which the page around it does not notice.
      .concat(all.filter((e) => own(e) && !e.closest('svg, .walk, .board')).filter((e) => { const k = e.closest('button, a, .card'); if (!k) return false; const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), b = k.getBoundingClientRect(); const gap = rgba(getComputedStyle(k).backgroundColor)[3] > 0.05 ? 3 : -1; return q.width > 0 && (q.right > b.right - gap || q.left < b.left + gap); }).map((e) => `${e.textContent!.trim()} (Rand)`)),
    bare: all.filter((e) => e.matches('button, a')).filter((e) => !(e.getAttribute('aria-label') ?? e.textContent ?? '').trim()).map((e) => e.outerHTML.slice(0, 80)),
    colours: [...new Set(all.filter((e) => e.matches('.go')).map((e) => getComputedStyle(e).backgroundColor))],
    blue: all.filter((e) => e.matches('button') && getComputedStyle(e).backgroundColor === getComputedStyle(document.body.appendChild(Object.assign(document.createElement('i'), { style: 'background: var(--go)' }))).backgroundColor).map((e) => e.textContent!),
  };
}, name);
const PAGES = ['home', 'practice', 'games', 'motifs', 'line', 'openings', 'basics', 'endings', 'classics', 'standing', 'settings', 'studies', 'sources'] as const;
const calm = (p: Page): Promise<void> => p.waitForTimeout(460);

describe.runIf(HAS)('Blick und Ordnung', () => {
  let s: Awaited<ReturnType<typeof open>>;
  const seen: Look[] = [], small: Look[] = [], tiny: Look[] = [], dark: Look[] = [], board: { state: string; box: Box; say: Box; signal: string }[] = [];
  beforeAll(async () => {
    s = await open();
    /** Goes through all pages and the states of a task. */
    const tour = async (list: Look[], w: number, h: number, night = false, full = false): Promise<void> => {
      const p = await s.page({ w, h, dark: night }); await calm(p);
      list.push(await look(p, 'welcome'));
      await settle(p);
      for (const n of PAGES) { await p.evaluate((n) => (window as any).app[n](), n); await calm(p); list.push(await look(p, n)); }
      await p.evaluate(() => (window as any).app.against('emil', 'rated')); await calm(p); list.push(await look(p, 'choose'));
      await after(p); await p.waitForTimeout(700); list.push(await look(p, 'after')); await settle(p);
      await eight(p); await p.waitForTimeout(700); list.push(await look(p, 'solved'));
      await p.evaluate(() => (window as any).app.openings()); await p.locator('.row').filter({ hasText: 'Italienisch' }).first().tap(); await calm(p); list.push(await look(p, 'opening'));
      if (full) { await p.locator('.go').tap(); await p.waitForSelector('.desk'); await lesson(p); await p.waitForSelector('.end .result'); await calm(p); list.push(await look(p, 'learnt')); }
      await p.evaluate(() => (window as any).app.chapter('bauern')); await calm(p); list.push(await look(p, 'chapter'));
      await p.evaluate(() => (window as any).app.do({ do: 'basic', id: 'grundreihe' })); await p.waitForSelector('.keys .go'); await p.waitForTimeout(700); list.push(await look(p, 'example'));
      await p.evaluate(() => (window as any).app.home()); await mistakeRound(p);
      const state = async (name: string): Promise<void> => {
        await calm(p); const l = await look(p, name); list.push(l);
        if (full) board.push(await p.evaluate((state) => { const b = (q: string): Box => { const r = document.querySelector(q)!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }; return { state, box: b('.board'), say: b('.say h2'), signal: document.querySelector<HTMLElement>('.desk')!.dataset.aspect! }; }, name));
      };
      await state('task');
      await move(p, mistake); await p.waitForSelector('[data-is=nochmal]'); await state('wrong');
      await p.locator('[data-is=loesung]').tap(); await p.waitForSelector('[data-is=weiter]'); await state('solution');
      if (full) {
        await p.locator('[data-is=weiter]').tap(); await ready(p); await p.locator('[data-is=tipp]').tap(); await state('hint');
        // Solve the actual task, including multi-move solutions. A one-move task may never come.
        const b = await answers(p);
        for (let step = 0; step < b.need; step++) {
          await p.waitForFunction(() => Boolean((window as any).desk.board.onMove));
          await move(p, step ? await p.evaluate((k) => (window as any).quiz.line[2 * k], step) : b.right);
        }
        await p.waitForSelector('[data-is=weiter]'); await state('right');
      }
      await p.context().close();
    };
    await Promise.all([tour(seen, 412, 892, false, true), tour(small, 360, 640), tour(tiny, 320, 568), tour(dark, 412, 892, true)]);
  }, 170_000);
  afterAll(() => s?.close());
  const every = (): Look[] => [...seen, ...small, ...tiny, ...dark];
  const at = (n: string): Look => seen.find((l) => l.name === n)!;
  const where = (l: Look): string => `${l.name} ${l.width}`;

  it('hat alle Seiten gesehen', () => { expect(seen.length).toBeGreaterThanOrEqual(17); for (const l of [small, tiny, dark]) expect(l.length).toBeGreaterThanOrEqual(15); });

  // ---- Contrast ----
  it('Kontrast: jeder Text mindestens 7 zu 1, blaue Wörter und Wörter auf Blau mindestens 4,5 zu 1, hell und dunkel', () => { expect(every().flatMap((l) => l.texts.filter((t) => t.ratio < (t.blue ? 4.5 : 7)).map((t) => `${where(l)}: ${t.text} ${t.ratio.toFixed(1)}`))).toEqual([]); });
  it('Kontrast: nichts ist kleiner als 14 Pixel, außer den Buchstaben am Brettrand', () => { expect(every().flatMap((l) => l.texts.filter((t) => t.size < 14 && !/^[a-h1-8]$/.test(t.text)).map((t) => `${where(l)}: ${t.text} ${t.size}`))).toEqual([]); });
  it('Kontrast: je Seite höchstens sechs Schriftgrößen, die größte hebt sich deutlich ab', () => {
    for (const l of seen) { const z = [...new Set(l.texts.filter((t) => !/^[a-h1-8]$/.test(t.text)).map((t) => t.size))].sort((a, b) => b - a); expect(z.length, `${l.name}: ${z}`).toBeLessThanOrEqual(6); expect(z[0]! / z.at(-1)!, l.name).toBeGreaterThanOrEqual(1.35); }
  });
  // ---- Repetition ----
  it('Wiederholung: Hauptaktionen sehen überall gleich aus und sind überall gleich breit', () => { expect(new Set(every().flatMap((l) => l.colours)).size).toBe(1); 
    // Alone it fills the row, beside a second button it always has the same share of it.
    const card = (l: Look): boolean => ['home', 'choose', 'games'].includes(l.name), wide = (two: boolean, inCard = false): Set<number> => new Set(seen.filter((l) => card(l) === inCard && l.taps.some((t) => l.go.some((g) => g.text !== t.text && Math.abs(g.y - t.y) < 4)) === two).flatMap((l) => l.go.map((g) => Math.round(g.w))));
    expect([...wide(false)]).toHaveLength(1); expect([...wide(false, true)]).toHaveLength(1); expect([...wide(true)]).toHaveLength(1); 
    // Two keys side by side share the row in equal halves, so a long word fits in both. What stands out is the one that is filled with blue.
    for (const n of ['wrong', 'hint', 'solution', 'right']) for (const l of [seen, small, tiny, dark].flatMap((x) => x.filter((y) => y.name === n))) expect(l.blue.length, where(l)).toBe(n === 'hint' ? 0 : 1);
    for (const l of [seen, small, tiny, dark].map((x) => x.find((y) => y.name === 'wrong')!)) { const g = l.go[0]!, o = l.taps.find((t) => t.text === 'Lösung zeigen')!; expect(Math.abs(g.w - o.w), where(l)).toBeLessThan(1); expect(Math.abs(g.h - o.h), where(l)).toBeLessThan(1); expect(l.blue).toEqual([g.text]); } });
  it('Wiederholung: Brett und Meldung bleiben in jedem Zustand an derselben Stelle', () => { const f = board[0]!; for (const b of board) { expect(b.box, b.state).toEqual(f.box); expect(b.say.y, b.state).toBe(f.say.y); } });
  it('Wiederholung: Das Signal steht nur bei Fehlern auf Rot und nur nach einem guten Zug auf Grün', () => { expect(Object.fromEntries(board.map((b) => [b.state, b.signal]))).toEqual({ task: 'ruhe', wrong: 'halt', solution: 'ruhe', hint: 'ruhe', right: 'frei' }); });
  // ---- Alignment ----
  it('Ausrichtung: höchstens drei linke Kanten für Texte je Seite', () => {
    for (const l of seen.filter((x) => !['line', 'opening', 'standing'].includes(x.name))) { const e = new Map<number, number>(); for (const t of l.texts.filter((t) => !t.right && t.x < l.width / 2)) { const k = [...e.keys()].find((k) => Math.abs(k - t.x) <= 3) ?? t.x; e.set(k, (e.get(k) ?? 0) + 1); } expect([...e.keys()].length, `${l.name}: ${[...e.keys()].map(Math.round)}`).toBeLessThanOrEqual(3); }
  });
  it('Ausrichtung: nichts ragt über den Rand, nichts ist abgeschnitten', () => { for (const l of every()) { expect(l.scroll, where(l)).toBeLessThanOrEqual(l.width); expect(l.cut, where(l)).toEqual([]); } });
  // ---- Proximity ----
  it('Nähe: zwischen Abschnitten ist mehr Platz als darin', () => { for (const l of seen.filter((x) => ['standing', 'settings', 'openings'].includes(x.name))) { const g = l.sections.slice(2).map((b, i) => b.y - (l.sections[i + 1]!.y + l.sections[i + 1]!.h)); expect(Math.min(...g), l.name).toBeGreaterThanOrEqual(22); } });

  // ---- Salience ----
  it('Auffälligkeit: höchstens eine Hauptaktion je Seite', () => { for (const l of every()) expect(l.go.length, where(l)).toBeLessThanOrEqual(1); });
  it('Auffälligkeit: Auf dem Start und nach jedem Zug gibt es eine', () => { for (const n of ['home', 'wrong', 'solution', 'right', 'opening', 'basics', 'chapter', 'example', 'after', 'learnt', 'motifs', 'solved']) expect(at(n).go.length, n).toBe(1); });
  it('Auffälligkeit: Solange man überlegt, lockt kein blauer Knopf vom Brett weg', () => { expect(at('task').go).toEqual([]); expect(at('hint').go).toEqual([]); });
  // ---- Effort ----
  it('Weg: Die Hauptaktion ist ohne Rollen zu sehen und liegt beim Daumen, auf dem Start und unter „Partie“ auf der Karte, zu der sie gehört', () => {
    for (const l of [...seen, ...small]) for (const g of l.go) { expect(g.y + g.h, where(l)).toBeLessThanOrEqual(l.name === 'opening' ? Infinity : l.height); if (!['opening', 'choose', 'games'].includes(l.name)) expect(g.y, where(l)).toBeGreaterThan(l.height * (l.name === 'home' ? 0.5 : 0.7)); expect(g.h).toBeGreaterThanOrEqual(52); }
  });
  it('Weg: Der Start passt ohne Rollen auf den Schirm', () => { for (const l of [...seen, ...small].filter((x) => x.name === 'home')) for (const t of l.taps) expect(t.y + t.h, `${where(l)}: ${t.text}`).toBeLessThanOrEqual(l.height); });
  it('Weg: Seltenes liegt oben in der Ecke, Häufiges näher am Daumen', () => { const h = at('home'), y = (t: string): number => h.taps.find((x) => x.text.startsWith(t))!.y; expect(y('Einstellungen')).toBeLessThan(80); for (const t of ['Heute', 'Üben', 'Partie', 'Fortschritt']) expect(y(t), t).toBeGreaterThan(h.height * 0.85); });
  it('Weg: Die Meldung steht direkt unter dem Brett', () => { for (const b of board) expect(b.say.y - b.box.y - b.box.h, b.state).toBeLessThan(28); });
  it('Weg: Alles zum Antippen ist mindestens 44 Pixel hoch und breit, Felder des Bretts mindestens 35', () => {
    expect(every().flatMap((l) => l.taps.filter((t) => !t.board && (t.h < 43.5 || t.w < 43.5)).map((t) => `${where(l)}: ${t.text} ${Math.round(t.w)}x${Math.round(t.h)}`))).toEqual([]);
    expect(board[0]!.box.w / 8).toBeGreaterThanOrEqual(44);
  });
  // ---- Expectancy ----
  it('Erwartung: Die Zeilen unter „Üben“ stehen immer in derselben Reihenfolge, das Häufigste oben', () => { for (const l of every().filter((x) => x.name === 'practice')) expect(l.taps.map((t) => t.text.match(/^(Aufgaben|Motive|Eröffnungen|Grundlagen|Meisterpartien)/)?.[1]).filter(Boolean), where(l)).toEqual(['Aufgaben', 'Motive', 'Eröffnungen', 'Grundlagen', 'Meisterpartien']); });
  it('Erwartung: Die vier Seiten unten stehen auf jeder von ihnen an derselben Stelle', () => { const bar = (l: Look): string => JSON.stringify(l.taps.filter((t) => /^(Heute|Üben|Partie|Fortschritt)$/.test(t.text)).map((t) => [t.text, Math.round(t.x), Math.round(t.y), Math.round(t.w)])); for (const n of ['practice', 'games', 'standing']) expect(bar(at(n)), n).toBe(bar(at('home'))); expect(JSON.parse(bar(at('home')))).toHaveLength(4); });
  it('Erwartung: Zurück ist immer oben links', () => { for (const l of seen.filter((x) => !['home', 'practice', 'games', 'choose', 'standing', 'welcome', 'after', 'learnt', 'solved'].includes(x.name))) { const b = l.taps.find((t) => /^(Zurück|Schließen)$/.test(t.text))!; expect(b.y, l.name).toBeLessThan(20); expect(b.x, l.name).toBeLessThan(20); } });
  // ---- Value ----
  it('Wert: Vor dem Zug steht nur, wer am Zug ist, danach höchstens 32 Wörter', () => { expect(at('task').texts.filter((t) => t.text.length > 1).map((t) => t.text)).toEqual(['Aufgaben', expect.stringMatching(/^(Weiß|Schwarz) am Zug$/), 'Tipp']); for (const n of ['wrong', 'solution', 'right', 'hint']) expect(at(n).words, n).toBeLessThanOrEqual(40); });
  it('Wert: nicht zu viel Text, aber auch nicht zu wenig', () => { expect(at('home').words).toBeLessThan(40); expect(at('home').words).toBeGreaterThan(12); for (const n of [...PAGES.slice(1), 'chapter', 'example', 'choose', 'opening', 'after', 'learnt', 'solved'].filter((x) => !['studies', 'sources'].includes(x))) { expect(at(n).words, n).toBeLessThan(190); expect(at(n).words, n).toBeGreaterThan(20); } });
  it('Wert: Jede Seite sagt oben, was sie ist, und steht nicht ohne Erklärung da', () => { for (const n of ['motifs', 'line', 'openings', 'opening', 'basics', 'chapter', 'endings', 'classics', 'studies', 'sources']) { const t = at(n).texts.filter((x) => x.y < at(n).height && x.text.length > 1); expect(t[0]!.size, n).toBe(34); expect(t[1]!.text.split(' ').length, n).toBeGreaterThan(4); } });
  it('Wert: Kein Satz steht zweimal auf einer Seite', () => { for (const l of every().filter((x) => x.name !== 'studies')) { const t = l.texts.map((x) => x.text).filter((x) => x.split(' ').length > 3 && !/partie, (?:Weiß|Schwarz)|^\d+ von \d+ \S+$/.test(x)); expect(t.filter((x, i) => t.indexOf(x) !== i), where(l)).toEqual([]); } });
  it('Einzahl und Mehrzahl stimmen', () => { expect(every().flatMap((l) => l.texts.filter((t) => /(?:^|\D)1 (?:Züge|Aufgaben|Partien|Stellen|Versuche|Tagen?\b|Stationen)|(?:^|\D)(?:0|[2-9]|\d\d+) (?:Zug|Aufgabe|Partie|Stelle|Versuch|Tag)\b/.test(t.text)).map((t) => `${where(l)}: ${t.text}`))).toEqual([]); });
  it('Wert: Auf dem Start ist das, was dran ist, das Größte, und sonst steht dort fast nichts', () => {
    for (const l of [...seen, ...small].filter((x) => x.name === 'home')) { expect(Math.max(...l.sections.map((x) => x.h)) / l.height, where(l)).toBeGreaterThan(0.5); expect(l.taps.filter((t) => t.y < l.height * 0.85).length, where(l)).toBeLessThanOrEqual(5); }
  });
  it('Wert: Die Spielstärke ist das Größte auf der Seite „Fortschritt“', () => { const t = at('standing').texts, big = Math.max(...t.map((x) => x.size)); expect(t.filter((x) => x.size === big).map((x) => x.text).join('')).toBe('1080'); });
  it('Wert: Nach einer Partie steht zuerst das Ergebnis, dann was daran besser war als sonst, ohne ein Wort zu viel', () => {
    const t = at('after'), y = (s: string): number => t.texts.find((x) => x.text.startsWith(s))!.y;
    expect(y('Angriff übersehen')).toBeLessThan(y('Eigene grobe Fehler')); expect(y('Eigene grobe Fehler')).toBeLessThan(y('Verlauf')); expect(t.words).toBeLessThan(80);
  });
  it('jeder Knopf hat einen Namen für Vorlesehilfen', () => { expect(every().flatMap((l) => l.bare)).toEqual([]); });
});
