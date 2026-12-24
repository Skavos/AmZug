/**
 * The playing strength, only from games without help. Two sources: the result against an opponent whose strength is
 * known, and how many points the own moves gave away. The second makes it settle after a few games instead of dozens.
 */
export interface Rating { m: number; sd: number; n: number }
export const LOW = 300, HIGH = 2700;
const STEP = 20, GRID = Array.from({ length: (HIGH - LOW) / STEP + 1 }, (_, i) => LOW + i * STEP);
/** Above: no number yet. Below: no "etwa" any more. */
export const SURE = 110;
/** What a game adds in doubt, and a day. With 18 somebody who improves by 50 a month saw it much too late, from 34 on the number jumps too much for everybody else. */
const DRIFT = 26, PER_DAY = 8, WIDEST = 260;

export const newRating = (m: number, sd = 260): Rating => ({ m, sd, n: 0 });
export const expected = (me: number, foe: number): number => 1 / (1 + 10 ** ((foe - me) / 400));
const bell = (x: number, m: number, sd: number): number => -((x - m) ** 2) / (2 * sd * sd);

/**
 * Points a move gives away in a typical game at a strength, and how much one game scatters around it. Counted in 23,000
 * rapid games of people on Lichess (`tools/people.ts real`). The app looks less deep than Lichess and finds 11 in 100 less.
 */
export interface Accuracy { loss: number; moves: number }
const LOSS: [number, number][] = [[400, 9], [600, 7.1], [800, 6.1], [1000, 5.2], [1200, 4.5], [1400, 4], [1600, 3.6], [1800, 3.3], [2000, 2.9], [2200, 2.4], [2400, 2]];
/** `SCATTER` is for one move, a game of n moves scatters by the root of n less. `TRUST`: someone who is always more careful than others of his strength must not be rated by that alone. */
const SCATTER = 2.5, TRUST = 0.5;
export function lossAt(r: number): number {
  const i = LOSS.findIndex(([x]) => x >= r);
  if (i <= 0) return i === 0 ? LOSS[0]![1] : LOSS.at(-1)![1];
  const [a, u] = LOSS[i - 1]!, [b, v] = LOSS[i]!;
  return u + (v - u) * (r - a) / (b - a);
}

/** `score` is 1, 0.5 or 0. */
export function rate(r: Rating, foe: number, score: number, acc?: Accuracy): Rating {
  const sd = Math.hypot(r.sd, DRIFT);
  const w = GRID.map((x) => {
    const p = expected(x, foe);
    let l = bell(x, r.m, sd) + score * Math.log(p) + (1 - score) * Math.log(1 - p);
    if (acc && acc.moves >= 8) l += TRUST * bell(Math.log(acc.loss + 0.5), Math.log(lossAt(x) + 0.5), SCATTER / Math.sqrt(acc.moves));
    return l;
  });
  const top = Math.max(...w), e = w.map((x) => Math.exp(x - top)), sum = e.reduce((s, x) => s + x, 0);
  const m = e.reduce((s, x, i) => s + x * GRID[i]!, 0) / sum, v = e.reduce((s, x, i) => s + x * (GRID[i]! - m) ** 2, 0) / sum;
  return { m, sd: Math.sqrt(v), n: r.n + 1 };
}
export const rested = (r: Rating, days: number): Rating => ({ ...r, sd: Math.min(Math.max(WIDEST, r.sd), Math.hypot(r.sd, PER_DAY * Math.sqrt(Math.max(0, days)))) });
/** As it is shown. Never more exact than it is. */
export const shown = (r: Rating): { text: string; value: number } => {
  const step = r.sd > SURE ? 50 : 10, value = Math.round(r.m / step) * step;
  return { value, text: r.sd > SURE ? `etwa ${value}` : String(value) };
};
