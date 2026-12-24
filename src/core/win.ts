/**
 * What an engine value means for people: how many points in a hundred the side to move gets from here on average.
 * Formula of Lichess, fitted to games of people around 2300: https://lichess.org/page/accuracy
 */
export const win = (cp: number): number => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp))));
/** The other way round. */
export const cpOf = (points: number): number => { const p = Math.max(0.4, Math.min(99.6, points)); return -Math.log(100 / p - 1) / 0.00368208; };
