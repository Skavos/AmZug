type Kid = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** Builds an element. `on…` are listeners, `class` and `style` strings, everything else an attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const x of kids.flat()) if (x) el.append(x);
  return el;
}
/** Fixed drawings from this code only, never anything stored or typed. */
export function svg(markup: string, cls = ''): HTMLElement {
  const el = h('span', { class: `svg ${cls}`, 'aria-hidden': 'true' });
  el.innerHTML = markup;
  return el;
}

/** Whoever asked the phone for less motion gets none. */
export const still = matchMedia('(prefers-reduced-motion: reduce)');
/** A number that runs from the old to the new value, so the change is seen and not only read. */
export function run(from: number, to: number, ms = 700): HTMLElement {
  const el = h('b', { class: 'num' }, String(to));
  if (from === to || still.matches) return el;
  el.textContent = String(from);
  let t0 = 0;
  const tick = (t: number): void => {
    t0 ||= t;
    const q = Math.min(1, (t - t0) / ms);
    el.textContent = String(Math.round(from + (to - from) * (1 - (1 - q) ** 3)));
    if (q < 1) requestAnimationFrame(tick);
  };
  // The page is there first, then it moves.
  setTimeout(() => requestAnimationFrame(tick), 350);
  return el;
}
