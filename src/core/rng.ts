export type Rng = () => number;
/** The same seed always gives the same numbers, so every simulation can be repeated. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Draws one by weight. */
export function draw<T>(items: readonly T[], weight: (x: T) => number, r: Rng): T {
  const sum = items.reduce((s, x) => s + weight(x), 0);
  let left = r() * sum;
  for (const x of items) { left -= weight(x); if (left < 0) return x; }
  return items.at(-1)!;
}
/** A bell-shaped number around 0. */
export const bell = (r: Rng): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export function shuffle<T>(xs: readonly T[], r: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
