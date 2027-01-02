import type { Game, Save } from '../core/save.ts';
import { number } from '../core/review.ts';
import { need } from '../core/bank.ts';
import { NAME, type Motif } from '../core/why.ts';
import { h, svg } from './dom.ts';
import { MOTIF } from './signs.ts';

const W = 360;
/** A point that stays round however the drawing is stretched: a line without length, its round ends make the circle. */
const dot = (x: number, y: number): string => `<path class="dot edge" d="M${x.toFixed(1)} ${y.toFixed(1)}h.01"/><path class="dot" d="M${x.toFixed(1)} ${y.toFixed(1)}h.01"/>`;
/** How the game went, seen from the player. Above the middle is good. Marked are the places of the look back. */
export function curve(g: Game): HTMLElement {
  const c = g.curve!, H = 110, x = (i: number): number => (i / Math.max(1, c.length - 1)) * W, y = (v: number): number => 6 + (1 - v / 100) * (H - 12), pts = c.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
  const marks = (g.stops ?? []).map((s) => dot(x(s.ply + 1), y(c[s.ply + 1]!))).join('');
  return h('div', { class: 'chart', role: 'img', 'aria-label': `Verlauf der Partie. ${(g.stops ?? []).map((s) => `Zug ${number(s.ply)}: von ${c[s.ply]} auf ${c[s.ply + 1]} von 100.`).join(' ')}` },
    h('div', { class: 'scale', 'aria-hidden': 'true' }, h('span', {}, 'Du'), h('span', {}, 'gleich'), h('span', {}, 'Gegner')),
    svg(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path class="mid" d="M0 ${H / 2}H${W}"/><path class="line" d="M${pts}"/>${marks}</svg>`));
}
/** Playing strength over time. */
export function strength(s: Save): HTMLElement {
  const d = s.days.slice(-60), H = 120, lo = Math.floor((Math.min(...d.map((x) => x.r)) - 30) / 100) * 100, hi = Math.ceil((Math.max(...d.map((x) => x.r)) + 30) / 100) * 100, first = d[0]!.d, span = Math.max(1, d.at(-1)!.d - first);
  const x = (t: number): number => ((t - first) / span) * (W - 12) + 6, y = (v: number): number => 8 + (1 - (v - lo) / (hi - lo)) * (H - 16), last = d.at(-1)!;
  const lines = []; for (let v = lo; v <= hi; v += hi - lo > 300 ? 200 : 100) lines.push(v);
  return h('div', { class: 'chart', role: 'img', 'aria-label': `Spielstärke von ${d[0]!.r} auf ${last.r}` },
    h('div', { class: 'scale', 'aria-hidden': 'true' }, [...lines].reverse().map((v) => h('span', {}, String(v)))),
    svg(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${lines.map((v) => `<path class="mid" d="M0 ${y(v)}H${W}"/>`).join('')}<path class="line" d="M${d.map((p) => `${x(p.d).toFixed(1)} ${y(p.r).toFixed(1)}`).join('L')}"/>${dot(x(last.d), y(last.r))}</svg>`));
}
/** Motifs with enough tasks to say something. Sorted by what practice brings most. */
export function motifs(s: Save): { m: Motif; at: number; n: number; right: number }[] {
  return (Object.entries(s.skill.by) as [Motif, { m: number; n: number; right: number }][]).filter(([, x]) => x.n >= 5).map(([m, x]) => ({ m, at: s.skill.all.m + x.m, n: x.n, right: x.right })).sort((a, b) => need(s.skill, b.m) - need(s.skill, a.m));
}
/** One row for each motif, the best at the top. Every row starts a round for it. */
export function motifBars(s: Save, to: (m: Motif) => void): HTMLElement {
  const list = motifs(s).sort((a, b) => b.at - a.at), lo = Math.min(...list.map((x) => x.at)) - 60, hi = Math.max(...list.map((x) => x.at));
  return h('div', { class: 'bars' }, list.map((x) => h('button', { class: 'bar-row to', onclick: () => to(x.m), 'aria-label': `${NAME[x.m]}, ${Math.round(x.at / 10) * 10}. Üben` }, svg(MOTIF[x.m], 'motif'), h('b', {}, NAME[x.m]), h('i', { style: `--w:${Math.round(((x.at - lo) / (hi - lo || 1)) * 100)}%` }), h('span', {}, String(Math.round(x.at / 10) * 10)))));
}
