import { after, ending, fenOf, keyOf, parseSan, read, say, START, uciOf, type Chess, type NormalMove } from '../core/chess.ts';
import { CLASSICS } from '../core/classics.ts';
import { ENDINGS } from '../core/endings.ts';
import { GOOD, judge, points } from '../core/judge.ts';
import { did, ended, learned, openingLesson } from '../core/plan.ts';
import { OPENINGS } from '../core/openings.ts';
import { nodeAt, readLine } from '../core/repertoire.ts';
import type { App } from './app.ts';
import { flaps, wait } from './bits.ts';
import { sqOf } from './board.ts';
import { Desk } from './desk.ts';
import { h } from './dom.ts';
import { engines } from './engines.ts';
import { end } from './round.ts';
import { sound } from './sound.ts';
import { toMove } from './words.ts';

const uciFrom = (pos: Chess, san: string): string => uciOf(pos, parseSan(pos, san) as NormalMove);

/** One line of an opening: first with the reasons, then once more from memory. From tomorrow its moves come up in rounds. */
export async function opening(app: App, id: string): Promise<void> {
  const l = openingLesson(app.save, id), o = OPENINGS.find((x) => x.id === id)!;
  if (!l) { app.openings(); return; }
  const d = new Desk(o.side), open = app.board(d.el, o.name, d.top, () => app.openings()), steps = readLine(o.lines[l.line]!.moves), wanted = new Map(l.nodes.map((n) => [n.move + keyOf(posAt(n.path)), n]));
  const label = (t: string): void => { d.top.lastElementChild!.replaceChildren(h('b', {}, l.name), h('span', { class: 'soft' }, t)); };
  const last = Math.max(...l.nodes.map((n) => n.path.length)), knew = new Map<string, boolean>();
  for (const turn of [1, 2]) {
    let pos = read(START);
    d.board.track(null); d.board.set(pos);
    label(turn === 1 ? 'Kennenlernen' : 'Aus dem Kopf');
    if (turn === 1) { d.say(o.name, o.plan[0]); await d.press({ is: 'los', label: 'Los', kind: 'go' }); if (!open()) return; }
    else { d.say('Noch einmal', 'Jetzt ohne Hilfe.'); await wait(900); }
    for (const [i, s] of steps.entries()) {
      if (i > last) break;
      if (!s.why) { await wait(i ? 450 : 250); if (!open()) return; const m = uciFrom(pos, s.san); d.board.go(m); sound('zug'); pos = after(pos, m); continue; }
      // Another line may already have fixed the move of this position.
      const n = nodeAt(o.side, keyOf(pos)), m = n?.move ?? uciFrom(pos, s.san), why = n?.why ?? s.why, known = Boolean(n && app.save.cards[`o:${n.id}`]);
      let miss = 0;
      const show = turn === 1 && !known;
      if (show) { d.board.glow([sqOf(m.slice(0, 2)), sqOf(m.slice(2, 4))]); d.say(say(pos, m), why); } else d.say(toMove(o.side));
      for (;;) {
        const x = await d.move(...(show ? [] : [{ is: 'zeig', label: 'Zeigen', kind: 'plain' } as const]));
        if (!open()) return;
        if ('uci' in x && x.uci === m) break;
        miss++;
        if ('uci' in x) d.board.shake(sqOf(x.uci.slice(0, 2)));
        if (!show) { d.board.glow([sqOf(m.slice(0, 2)), sqOf(m.slice(2, 4))]); d.say(say(pos, m), why, 'halt'); sound('halt'); }
      }
      d.board.glow([]); d.board.go(m); sound('zug'); pos = after(pos, m);
      if (!show) { d.say(say(posAt(n?.path ?? []), m), why, miss ? 'ruhe' : 'frei'); if (!miss) sound('halb'); await wait(miss ? 500 : 900); if (!open()) return; }
      if (n && turn === 2) knew.set(n.id, miss === 0);
    }
  }
  const now = Date.now();
  let s = app.save;
  for (const n of wanted.values()) s = learned(s, n, knew.get(n.id) ?? false, now);
  app.store(did(s, 'opening', now));
  sound('station');
  const right = [...knew.values()].filter(Boolean).length;
  end(app, h('section', { class: 'result' }, flaps(`${right} von ${knew.size}`, '', 'word'), h('p', {}, 'Zügen aus dem Kopf')), h('section', {}, h('h2', {}, 'So geht es danach weiter'), h('ul', {}, o.plan.map((x) => h('li', {}, x)))), h('p', { class: 'soft' }, 'Die Züge kommen ab morgen in deinen Runden vor. In Partien spielen deine Gegner diese Eröffnung oft mit.'));
}
function posAt(path: readonly string[]): Chess { return path.reduce((p, m) => after(p, m), read(START)); }

/** An endgame against perfect defence. First on one's own, the rules come when they are needed. */
export async function endgame(app: App, id: string): Promise<void> {
  const e = ENDINGS.find((x) => x.id === id)!, n = app.save.endings[id]?.done ?? 0, start = read(e.starts[n % e.starts.length]!), side = start.turn, goal = e.goal === 'win' ? 'Gewinne diese Stellung.' : 'Halte remis.';
  const d = new Desk(side), open = app.board(d.el, e.name, d.top, () => app.endings()), hist = [start], seen = [keyOf(start)];
  d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, e.goal === 'win' ? 'Ziel: Sieg' : 'Ziel: Remis'));
  d.board.set(start);
  let slips = 0, own = 0, tip = 0, text = goal;
  for (;;) {
    const pos = hist.at(-1)!, over = ending(pos, seen);
    if (over || (e.goal === 'draw' && own >= 14)) break;
    d.say(own ? (pos.isCheck() ? 'Schach' : 'Du bist am Zug') : toMove(side), text);
    const x = await d.move({ is: 'regel', label: tip ? 'Nächste Regel' : 'Regel zeigen', kind: 'plain' });
    if (!open()) return;
    if ('key' in x) { text = e.rules[tip++ % e.rules.length]!; continue; }
    d.put([], () => undefined);
    d.board.go(x.uci); sound('zug');
    const next = after(pos, x.uci), stop = ending(next, [...seen, keyOf(next)]);
    let reply: { uci: string; cp: number } | undefined;
    try { reply = stop ? undefined : (await engines.lines(fenOf(next), 'depth 14'))[0]; } catch { d.say('Der Motor fehlt noch', 'Er wird einmal aus dem Netz geladen.', 'halt'); return; }
    if (!open()) return;
    const mine = stop ? (stop === 'mate' ? 100 : 50) : 100 - points(reply!), lost = e.goal === 'win' ? mine < 80 : mine < 25;
    if (lost) {
      slips++; text = '';
      const why = e.goal === 'win' ? (stop === 'stalemate' ? 'Das ist patt, also remis.' : 'Damit ist es nur noch remis.') : 'Damit ist es verloren.';
      if (reply) { await wait(300); d.board.go(reply.uci, 'rot'); }
      d.say('Halt', `${why} ${e.rules[Math.min(slips - 1, e.rules.length - 1)]}`, 'halt'); sound('halt');
      await d.press({ is: 'zurueck', label: 'Zurücknehmen', kind: 'go' });
      if (!open()) return;
      d.board.track(null); d.board.set(pos);
      continue;
    }
    own++; text = '';
    hist.push(next); seen.push(keyOf(next));
    if (stop) break;
    // A pawn that has become a queen and stays on the board is won, the mate has its own exercise.
    if (e.goal === 'win' && x.uci.length === 5 && mine > 97 && id !== 'dame') { const p = after(next, reply!.uci); if (p.board.queen.intersect(p.board[side]).nonEmpty()) break; }
    await wait(350);
    if (!open()) return;
    d.board.go(reply!.uci); sound('zug');
    hist.push(after(next, reply!.uci)); seen.push(keyOf(hist.at(-1)!));
  }
  const clean = slips === 0 && tip === 0;
  app.store(did(ended(app.save, id, clean, Date.now()), 'ending', Date.now()));
  sound('station');
  d.say(e.goal === 'win' ? 'Gewonnen' : 'Remis gehalten', '', 'frei');
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  end(app, h('section', { class: 'result' }, flaps(e.goal === 'win' ? 'Gewonnen' : 'Gehalten', '', 'word'), h('p', {}, `${e.name}. ${clean ? 'Ohne Hilfe und ohne Halt.' : slips ? `${slips} mal Halt.` : 'Mit Regel.'}`)), h('section', {}, h('h2', {}, 'So geht es immer'), h('ul', {}, e.rules.map((x) => h('li', {}, x)))), h('p', { class: 'soft' }, clean ? '' : 'Das Endspiel kommt bald noch einmal.'));
}

/** A famous game: find the moves that were played. Any good move is fine. */
export async function classic(app: App, id: string): Promise<void> {
  const c = CLASSICS.find((x) => x.id === id)!, me = c.players[c.side === 'white' ? 0 : 1], d = new Desk(c.side), open = app.board(d.el, c.name, d.top, () => app.classics());
  let pos = read(START), found = 0, of = 0;
  d.top.lastElementChild!.replaceChildren(h('span', { class: 'soft' }, `${c.players[0]} gegen ${c.players[1]}, ${c.where}`));
  d.board.set(pos); d.say(c.name, c.story);
  await d.press({ is: 'los', label: 'Los', kind: 'go' });
  if (!open()) return;
  const sans = c.moves.split(' ');
  d.say(' ');
  for (const [i, san] of sans.entries()) {
    const m = uciFrom(pos, san);
    if (i < c.from || pos.turn !== c.side) { await wait(i < c.from ? 330 : 600); if (!open()) return; d.board.go(m); sound(pos.board.occupied.has(sqOf(m.slice(2, 4))) ? 'schlag' : 'zug'); pos = after(pos, m); continue; }
    of++;
    d.say('Dein Zug', `Was spielt ${me}?`);
    const x = await d.move({ is: 'zeig', label: 'Zeigen', kind: 'plain' });
    if (!open()) return;
    const next = after(pos, m);
    if ('uci' in x && x.uci === m) { found++; d.board.go(m); sound('frei'); }
    else {
      let good = false;
      if ('uci' in x) { d.board.go(x.uci); sound('zug'); d.say(' '); good = await judge(pos, x.uci, engines).then((v) => v.loss < GOOD, () => false); if (!open()) return; await wait(350); d.board.track(null); d.board.set(pos); await wait(200); }
      if (good) found++;
      d.board.go(m, 'gruen'); sound('zug');
      d.say(`${me} spielt ${say(pos, m)}`, 'uci' in x ? (good ? 'Dein Zug ist genauso gut.' : 'Dein Zug ist schwächer.') : '', good ? 'frei' : 'ruhe');
      if (!next.isEnd()) { await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' }); if (!open()) return; }
      pos = next;
      continue;
    }
    pos = next;
    d.say(`${say(posBefore(sans, i), m)} gefunden`, '', 'frei');
    await wait(900);
    if (!open()) return;
  }
  sound('station');
  d.say(pos.isCheckmate() ? 'Matt' : 'Aufgegeben', '', 'frei');
  const old = app.save.classics[id];
  app.store(did({ ...app.save, classics: { ...app.save.classics, [id]: { found: Math.max(found, old?.found ?? 0), of } } }, 'classic', Date.now()));
  await d.press({ is: 'weiter', label: 'Weiter', kind: 'go' });
  if (!open()) return;
  end(app, h('section', { class: 'result' }, flaps(`${found} von ${of}`, '', 'word'), h('p', {}, 'Zügen gefunden')));
}
const posBefore = (sans: string[], n: number): Chess => sans.slice(0, n).reduce((p, s) => after(p, uciFrom(p, s)), read(START));
