import type { Chess } from 'chessops/chess';
import { after } from './chess.ts';
import type { Engines, Line } from './engines.ts';
import { judge, merit, reproach, slip, suited, type Advice, type Verdict } from './judge.ts';
import { stands } from './scenes.ts';
import { does } from './tell.ts';
import type { Said } from './why.ts';

/**
 * In practice games the app stops a serious mistake before the opponent uses it. Always when the player stands worse
 * after it, whatever the reason: a single unseen move must not decide the game. If the position stays level, only when
 * people a bit stronger mostly avoid it here and the app can say why. Everything else goes on: small things are for later.
 * `text` is the reason, or else only the answer and how one stands then.
 */
export interface Halt { said: Said; text: string; reply: string; verdict: Verdict; advice: Advice; gain: Said; /** Whether there is something to learn from it, so that it is worth coming back as a task. */ teach: boolean }
/** Below this even stronger players mostly go wrong here, so stopping would teach little. */
export const SAFE = 0.3;
/** Below this the player stands worse, in the words of `stands`. */
export const WORSE = 40;
/** `loss` is what the move gives away, also when nothing is said about it, `line` how it would go on, `after` how the player stands then. */
export async function halt(h: readonly Chess[], uci: string, strength: number, e: Engines, best?: Line): Promise<{ loss: number; after: number; line: string[]; stop: Halt | null }> {
  const pos = h.at(-1)!, v = await judge(pos, uci, e, best), line = [uci, ...(v.reply?.pv ?? [])], fine = { loss: v.loss, after: v.after, line, stop: null };
  if (v.loss < slip(strength) || !v.reply || v.after > 88) return fine;
  const said = reproach(pos, uci, v.reply), worse = v.after <= WORSE;
  if (!said.text && !worse) return fine;
  const a = await suited(h, strength, e, v.best);
  if (a.good.includes(uci) || (a.safe < SAFE && !worse)) return fine;
  const gain = merit(pos, a.line), text = said.text || `${does(after(pos, uci), v.reply.uci, false)} Danach stehst du ${stands(v.after)}.`;
  // The same rule as in the look back: nobody at this level sees it, and nothing can be said about it.
  return { loss: v.loss, after: v.after, line, stop: { said, text, reply: v.reply.uci, verdict: v, advice: a, gain, teach: !!said.text || (!!gain.text && a.findable >= 0.08) } };
}
