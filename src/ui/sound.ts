/** Sounds of a signal box: wood, levers, relays. Made here, so nothing has to be loaded. Quiet until the first touch, as browsers want it. */
let ctx: AudioContext | null = null, out: GainNode | null = null, noise: AudioBuffer | null = null, on = true, buzzing = true;
export type Name = 'zug' | 'schlag' | 'frei' | 'halb' | 'halt' | 'klapp' | 'station' | 'zeit';

export function setSound(sound: boolean, buzz: boolean): void { on = sound; buzzing = buzz; if (out) out.gain.value = on ? 0.5 : 0; }
export function wake(): void {
  if (!on) return;
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no sound then */ }
}
export function sleep(): void { if (ctx?.state === 'running') void ctx.suspend(); }

/** A knock: a short burst of noise through a narrow filter, with a body below it. */
function knock(at: number, pitch: number, vol: number, len = 0.05): void {
  const t = ctx!.currentTime + at, s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = pitch; f.Q.value = 3.5;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(f).connect(g).connect(out!); s.start(t, Math.random() * 0.3, len + 0.02);
  tone(at, pitch * 0.42, vol * 0.5, len * 1.3);
}
function tone(at: number, hz: number, vol: number, len: number, type: OscillatorType = 'sine'): void {
  const t = ctx!.currentTime + at, o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type; o.frequency.value = hz;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out!); o.start(t); o.stop(t + len + 0.02);
}
/** A small bell, as the ones that announced a train to the next signal box. */
const bell = (at: number, hz: number, vol: number): void => { tone(at, hz, vol, 0.9); tone(at, hz * 2.76, vol * 0.35, 0.4); tone(at, hz * 5.4, vol * 0.15, 0.15); };

/**
 * A round has a tune: every solved task adds the next note, and at the end it is played as far as it got. Nothing is
 * taken away for a mistake, so there is only something to win.
 */
const TUNE = [587, 659, 740, 880, 988, 1175, 1319, 1480];
let got = 0;
export function newTune(): void { got = 0; }
export function addNote(): void { got = Math.min(TUNE.length, got + 1); }
export function playTune(): void {
  sound('station', true);
  if (!on || !ctx || ctx.state !== 'running') return;
  for (let i = 0; i < got; i++) bell(i * 0.13, TUNE[i]!, 0.13);
  if (got === TUNE.length) { bell(got * 0.13 + 0.05, TUNE[0]! * 2, 0.12); bell(got * 0.13 + 0.05, TUNE[2]! * 2, 0.1); }
  got = 0;
}
/**
 * Firefox says yes and does nothing: it has kept phones still since version 79 (bugzil.la/1653318). A switch that
 * changes nothing would be a lie, so there it is not shown.
 */
export const canBuzz = 'vibrate' in navigator && !CSS.supports('-moz-appearance', 'none');
/** The lightest touch there is, when a piece is picked up or put down. */
export function touch(): void { if (buzzing && canBuzz) try { navigator.vibrate(8); } catch { /* not every phone */ } }

export function sound(n: Name, silent = false): void {
  if (buzzing && canBuzz && (n === 'halt' || n === 'frei' || n === 'zeit')) try { navigator.vibrate(n === 'halt' ? [24, 60, 24] : 14); } catch { /* not every phone */ }
  if (silent || !on || !ctx || !out || ctx.state !== 'running') return;
  if (n === 'zug') knock(0, 900, 0.5);
  else if (n === 'schlag') { knock(0, 620, 0.7, 0.07); knock(0.045, 1300, 0.3); }
  else if (n === 'halb') bell(0.03, 880, 0.12);
  // Low and after the knock of the opponent's piece, so it is not taken for praise.
  else if (n === 'zeit') { bell(0.22, 392, 0.13); bell(0.5, 392, 0.09); }
  else if (n === 'frei') { knock(0, 420, 0.5, 0.09); if (got) { bell(0.08, TUNE[got - 1]!, 0.18); bell(0.2, TUNE[got - 1]! * 1.5, 0.1); } else { bell(0.08, 880, 0.16); bell(0.2, 1175, 0.14); } }
  else if (n === 'halt') { knock(0, 260, 0.9, 0.14); knock(0.1, 210, 0.6, 0.16); }
  else if (n === 'klapp') for (let i = 0; i < 5; i++) knock(i * 0.05, 1700 + i * 90, 0.12, 0.02);
  else { bell(0, 784, 0.16); bell(0.16, 988, 0.16); bell(0.32, 1319, 0.18); }
}
