import type { Chess } from 'chessops/chess';
import type { Engines, Line } from './engines.ts';
import { judge, merit, reproach, slip, suited, type Advice, type Verdict } from './judge.ts';
import type { Said } from './why.ts';

/**
 * In practice games the app stops a serious mistake before the opponent uses it, but only if people a bit stronger than
 * the player mostly avoid it here and if it can say why. Everything else goes on: small things are for later.
 */
export interface Halt { said: Said; reply: string; verdict: Verdict; advice: Advice; gain: Said }
/** Below this even stronger players mostly go wrong here, so stopping would teach nothing. */
export const SAFE = 0.3;
/** `loss` is what the move gives away, also when nothing is said about it, `line` how it would go on, `after` how the player stands then. */
export async function halt(h: readonly Chess[], uci: string, strength: number, e: Engines, best?: Line): Promise<{ loss: number; after: number; line: string[]; stop: Halt | null }> {
  const pos = h.at(-1)!, v = await judge(pos, uci, e, best), line = [uci, ...(v.reply?.pv ?? [])], fine = { loss: v.loss, after: v.after, line, stop: null };
  if (v.loss < slip(strength) || !v.reply || v.after > 88) return fine;
  const said = reproach(pos, uci, v.reply);
  if (!said.text) return fine;
  const a = await suited(h, strength, e, v.best);
  return a.good.includes(uci) || a.safe < SAFE ? fine : { loss: v.loss, after: v.after, line, stop: { said, reply: v.reply.uci, verdict: v, advice: a, gain: merit(pos, a.line) } };
}
