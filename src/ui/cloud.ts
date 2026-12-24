import { CLOUD_KEY, cloudSign, cloudText, readNote, type CloudState } from '../core/cloud.ts';
import { ICON } from './bits.ts';
import { h, svg } from './dom.ts';

/** Klarheit's hidden page for this game. It decides itself when to save: on opening, on leaving, now and then. */
const PAGE = '/klarheit/sichern.html';
let frame: HTMLIFrameElement | null = null;
let saving = false, started = false, refused = false;
const watchers = new Set<() => void>();

function state(): CloudState {
  let raw: string | null = null;
  try { raw = localStorage.getItem(CLOUD_KEY); } catch { /* no storage, no note */ }
  return { ...readNote(raw), saving, online: navigator.onLine };
}
function update(): void {
  // Only once Klarheit is connected. Before that there is nothing to do.
  if (started && !frame && !refused && state().on) {
    const f = frame = h('iframe', { src: `${PAGE}#amzug`, hidden: true, title: 'Nextcloud' });
    f.addEventListener('load', () => {
      let path: string | null = null;
      try { path = f.contentWindow!.location.pathname; } catch { /* the browser's own page for "no network" */ }
      if (path?.startsWith(PAGE)) return;
      // An older Klarheit does not know this game and would open itself in here. Without network it is tried again once there is some.
      refused = path !== null;
      f.remove();
      frame = null;
    });
    document.body.append(f);
  }
  watchers.forEach((w) => w());
}

/** Once, after the first page is there. */
export function startCloud(): void {
  if (started) return;
  started = true;
  addEventListener('message', (e: MessageEvent<{ type?: unknown; running?: unknown } | null>) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || e.data?.type !== CLOUD_KEY) return;
    saving = e.data.running === true;
    update();
  });
  addEventListener('storage', (e) => { if (e.key === CLOUD_KEY || e.key === null) update(); });
  addEventListener('online', update);
  addEventListener('offline', update);
  update();
}

/** Draws at once and again on every change, as long as the element is on the page. */
function live(el: HTMLElement, draw: () => void): HTMLElement {
  let was = false;
  const w = (): void => { if (el.isConnected) was = true; else if (was) { watchers.delete(w); return; } draw(); };
  watchers.add(w);
  draw();
  return el;
}
export function cloudButton(to: () => void): HTMLElement {
  const el = h('button', { class: 'icon cloud', onclick: to });
  return live(el, () => {
    const s = cloudSign(state());
    el.hidden = !s;
    if (!s || el.dataset.shape === s.shape && el.getAttribute('aria-label') === s.label) return;
    el.dataset.shape = s.shape;
    el.setAttribute('aria-label', s.label);
    el.replaceChildren(svg(ICON[s.shape]));
  });
}
export const cloudLine = (): HTMLElement => { const el = h('p', {}); return live(el, () => { el.textContent = cloudText(state()); }); };
