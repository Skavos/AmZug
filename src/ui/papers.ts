import type { App } from './app.ts';
import { bar } from './bits.ts';
import { h } from './dom.ts';
import { CREDITS, STUDIES, TRUST } from './studies.ts';

/** Long texts that are rarely read. They come in a file of their own, so the first start stays small. Without a net they are there as well. */
export function studies(app: App): HTMLElement {
  return h('main', { class: 'page' }, bar('Studien', () => app.settings()), h('p', { class: 'lead' }, 'Was die App macht und worauf es beruht. Fast alle Schachstudien zeigen nur Zusammenhänge, keine Ursachen.'),
    h('section', {}, h('h2', {}, 'Wie sicher ist die App?'), TRUST.map((x) => h('details', {}, h('summary', {}, x.so), h('p', {}, x.found), h('p', { class: 'soft' }, `Einschränkung: ${x.but}`)))),
    ...STUDIES.map((t) => h('section', {}, h('h2', {}, t.topic), t.list.map((x) => h('details', {}, h('summary', {}, x.so), h('p', {}, x.found), x.but ? h('p', { class: 'soft' }, `Einschränkung: ${x.but}`) : null, h('a', { href: x.url, target: '_blank', rel: 'noreferrer' }, x.by))))));
}
export function sources(app: App): HTMLElement {
  return h('main', { class: 'page' }, bar('Quellen und Lizenzen', () => app.settings()), h('p', { class: 'lead' }, 'Am Zug ist freie Software unter der GNU General Public License, Version 3 oder neuer.'),
    h('ul', { class: 'credits' }, CREDITS.map((c) => h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noreferrer' }, c.name), h('p', {}, `${c.what} ${c.license}.`)))));
}
