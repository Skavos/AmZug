import type { Sign } from '../core/steps.ts';
import type { Motif } from '../core/why.ts';

/**
 * Small drawings in one hand. In the ones for motifs a filled dot is the own piece and a ring is one of the opponent, a
 * line is an attack. So a fork looks like a fork, without a single word.
 */
const box = (inner: string): string => `<svg viewBox="0 0 34 34">${inner}</svg>`, dot = (x: number, y: number, r = 4): string => `<circle class="own" cx="${x}" cy="${y}" r="${r}"/>`, ring = (x: number, y: number, r = 4.5): string => `<circle cx="${x}" cy="${y}" r="${r}"/>`, line = (d: string): string => `<path d="${d}"/>`;
const CROSS = (x: number, y: number, r = 4): string => line(`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`);
export const MOTIF: Record<Motif, string> = {
  fork: box(dot(17, 27) + line('M15 23L8.500 12.500M19 23L25.500 12.500') + ring(6, 8) + ring(28, 8)),
  // One line through both. The bigger one is worth more: behind in a pin, in front in a skewer.
  pin: box(dot(5, 29) + line('M8 26L12.500 21.500M18.500 15.500L20.500 13.500') + ring(15.5, 18.5, 3.6) + ring(25.5, 8.5, 6.5)),
  skewer: box(dot(5, 29) + line('M8 26L10 24M19.500 14.500L24 10') + ring(14.5, 19.5, 6.5) + ring(27, 7, 3.6)),
  // The one in between has stepped aside, the line is open.
  discovered: box(dot(5, 29) + line('M8.500 25.500L22.500 11.500') + ring(26, 8) + line('M19 22l8 5M27 27l-1-5M27 27l-5 .5')),
  double: box(dot(6, 27) + dot(28, 27) + line('M8.500 23.500L14 14M25.500 23.500L20 14') + ring(17, 9, 5.5)),
  guardGone: box(ring(25, 24, 5.5) + CROSS(9, 9) + line('M15 15l1.500 1.500')),
  trapped: box(ring(17, 17, 4.5) + line('M5 11V5h6M23 5h6v6M29 23v6h-6M11 29H5v-6')),
  free: box(dot(6, 28) + line('M9.500 24.500L18.500 15.500M18.500 21v-5.500H13') + ring(25, 9, 5.5)),
  promotes: box(line('M17 30V13M10.500 19.500L17 13l6.500 6.500M6 5h22')),
  offer: box(line('M6 12h20M20.500 6.500L26 12l-5.500 5.500M28 23H8M13.500 17.500L8 23l5.500 5.500')),
  // The king with a line through: no way out. With walls of his own in the other two.
  mate: box(ring(17, 17, 8.5) + CROSS(17, 17, 3.2)),
  backRank: box(ring(17, 23, 5.5) + line('M4 31h26') + ring(6.5, 9, 2.6) + ring(17, 9, 2.6) + ring(27.5, 9, 2.6)),
  smothered: box(ring(17, 17, 5) + [[17, 4.5], [28, 9.5], [28, 24.5], [17, 29.5], [6, 24.5], [6, 9.5]].map(([x, y]) => ring(x!, y!, 2.4)).join('')),
};
/** On the board at the corner of a move, on a strip at its move, and beside a heading. Form and colour say the same. */
export const SIGN: Record<Sign, string> = {
  gut: box(line('M8.500 18L14.500 24L25.500 11')), fehler: box(CROSS(17, 17, 6.5)), stark: box(line('M17 7.500V18.500') + '<circle class="own" cx="17" cy="26" r="1.2"/>'), ungenau: box(line('M12 12.500a5 5 0 1 1 7.500 4.400c-1.900 1.100-2.500 2-2.500 3.600') + '<circle class="own" cx="17" cy="26.500" r="1.2"/>'),
};
export const SAYS: Record<Sign, string> = { gut: 'guter Zug', fehler: 'grober Fehler', stark: 'stark', ungenau: 'ungenau' };
