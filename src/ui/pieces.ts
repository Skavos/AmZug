import type { Role } from '../core/chess.ts';
import { h, svg } from './dom.ts';

/**
 * The pieces as they would be painted on a sign: flat shapes, one line weight, a few cuts that tell them apart.
 * `body` is the outline, `cut` the lines inside. All stand on the same foot.
 */
const FOOT = 'M22 88h56v-9a5 5 0 0 0-5-5H27a5 5 0 0 0-5 5z';
const SHAPE: Record<Role, { body: string; cut: string }> = {
  pawn: { body: `${FOOT} M33 74c6-7 10-14 11-23h-6v-7h5a15 15 0 1 1 14 0h5v7h-6c1 9 5 16 11 23z`, cut: '' },
  rook: { body: `${FOOT} M30 74l4-33h32l4 33z M26 41V18h11v8h8v-8h10v8h8v-8h11v23z`, cut: 'M33 41h34' },
  bishop: { body: `${FOOT} M32 74c3-4 5-8 6-13h24c1 5 3 9 6 13z M34 61c-7-6-9-13-7-20 3-9 12-14 19-23a6 6 0 1 1 8 0c7 9 16 14 19 23 2 7 0 14-7 20z`, cut: 'M50 53V33M41 42h18' },
  knight: { body: `${FOOT} M31 74c0-12 6-18 13-24-5 0-9 1-12 4l-6 5c-3 2-7 1-9-2-2-4-1-7 1-10l11-18c2-4 5-7 9-9l-1-9 11 6c17 1 27 14 27 32 0 9-1 17-3 25z`, cut: 'M36 32h.1M62 28c6 6 8 14 7 26' },
  queen: { body: `${FOOT} M29 74l-9-39 15 14 3-24 12 21 12-21 3 24 15-14-9 39z M15 29a6 6 0 1 0 12 0a6 6 0 1 0-12 0z M32 19a6 6 0 1 0 12 0a6 6 0 1 0-12 0z M56 19a6 6 0 1 0 12 0a6 6 0 1 0-12 0z M73 29a6 6 0 1 0 12 0a6 6 0 1 0-12 0z`, cut: 'M30 65h40' },
  king: { body: `${FOOT} M30 74c-9-8-15-15-15-24 0-9 7-15 15-15 7 0 13 3 16 8V26h-8v-8h8v-8h8v8h8v8h-8v17c3-5 9-8 16-8 8 0 15 6 15 15 0 9-6 16-15 24z`, cut: 'M32 65h36M50 43v22' },
};
export const pieceSvg = (role: Role, white: boolean): string => {
  const { body, cut } = SHAPE[role];
  return `<svg viewBox="0 0 100 100" class="${white ? 'w' : 'b'}"><path class="body" d="${body}"/>${cut ? `<path class="cut" d="${cut}"/>` : ''}</svg>`;
};

const BY: Record<string, Role> = { S: 'knight', L: 'bishop', T: 'rook', D: 'queen', K: 'king' };
/**
 * A text with its moves the way the board shows them: `Sf3` gets the drawing of the knight in place of the letter, so
 * nobody has to know that S is the knight and L the bishop. The letter stays in the text for reading aloud and copying.
 * New sentences name their moves in words (`tell.ts`). Only reasons saved with older games still have them like this.
 */
export function drawn(text: string): (Node | string)[] {
  return text.split(/\b([SLTDK])(?=[a-h]?[1-8]?x?[a-h][1-8](?![a-z]))|(?<==)([SLTD])\b/).flatMap((x, i): (Node | string)[] => (!x ? [] : i % 3 === 0 ? [x] : [h('span', { class: 'fig' }, h('span', { class: 'letter' }, x), svg(pieceSvg(BY[x]!, false)))]));
}
