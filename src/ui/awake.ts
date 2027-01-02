/**
 * Thinking takes longer than a phone waits before it goes dark, and there is no clock here. So the screen stays on while
 * a board is open. A phone that was only put down may sleep again after a few minutes without a touch.
 */
const REST = 5 * 60_000;
let wanted = false, asking = false, lock: WakeLockSentinel | null = null, timer = 0;
async function hold(): Promise<void> {
  if (!wanted || lock || asking || document.hidden) return;
  asking = true;
  try {
    const l = await navigator.wakeLock?.request('screen');
    if (l) { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); if (!wanted) drop(); }
  } catch { /* Not every browser, and not with an empty battery. Then the phone does as it always does. */ }
  asking = false;
}
function drop(): void { const l = lock; lock = null; void l?.release().catch(() => undefined); }
function touched(): void {
  if (!wanted) return;
  clearTimeout(timer); timer = window.setTimeout(drop, REST);
  void hold();
}
/** Called with every page: whether there is a board to think about. */
export function awake(on: boolean): void {
  wanted = on;
  if (on) touched(); else { clearTimeout(timer); drop(); }
}
/** The browser lets go whenever the app is left. */
export function watchScreen(): void {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) touched(); });
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, touched, { capture: true, passive: true });
}
