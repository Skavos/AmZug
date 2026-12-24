import type { Chess } from 'chessops/chess';
import type { Engines, Line } from './engines.ts';
import { judge, reproach, slip, suited, type Verdict } from './judge.ts';
import type { Said } from './why.ts';

/**
 * In practice games the app stops a serious mistake before the opponent uses it, but only if somebody a bit stronger
 * than the player would have seen it and if it can say why. Everything else goes on: small things are for later.
 */
export interface Halt { said: Said; reply: string; verdict: Verdict }
export const FINDABLE = 0.25;
export async function halt(h: readonly Chess[], uci: string, strength: number, e: Engines, best?: Line): Promise<Halt | null> {
  const pos = h.at(-1)!, v = await judge(pos, uci, e, best);
  if (v.loss < slip(strength) || !v.reply || v.after > 88) return null;
  const said = reproach(pos, uci, v.reply);
  if (!said.text) return null;
  const a = await suited(h, strength, e, v.best);
  return a.good.includes(uci) || a.findable < FINDABLE ? null : { said, reply: v.reply.uci, verdict: v };
}
