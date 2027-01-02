import type { Step } from '../core/plan.ts';
import { ahead } from './ahead.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { heading } from './words.ts';

/** What comes next, with the position that is waiting behind it. All of it is one key, the blue one only says so. */
export function nextCard(app: App, step: Step): HTMLElement {
  const x = heading(app.save, step, Date.now()), pic = h('span', { class: 'pic' });
  void ahead(app, step).then((el) => { if (el) pic.append(el); }, () => undefined);
  return h('section', { class: 'card next', onclick: () => app.do(step) }, pic,
    h('div', { class: 'text', id: 'next' }, h('h2', {}, x.title), h('p', {}, x.about)),
    h('button', { class: 'go', 'aria-describedby': 'next' }, x.key));
}
