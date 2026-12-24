// Draws the app icons: a knight on two tiles of the panel, below it the lit track of its move. Needs Playwright only: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pieceSvg } from '../src/ui/pieces.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 10], ['apple-touch-icon', 180, 0]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0;background:#8fa58f}div{position:absolute;inset:0;transform:scale(${(100 - pad * 2) / 100})}svg{position:absolute;overflow:visible}.k{left:15%;top:13%;width:70%;height:70%}.t{inset:0;width:100%;height:100%}
  .body{fill:#fdfdf7;stroke:#17201b;stroke-width:4;stroke-linejoin:round}.cut{fill:none;stroke:#17201b;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}</style>
  <div><svg class="t" viewBox="0 0 100 100"><path d="M-30 86H130" stroke="#17201b" stroke-width="17"/><path d="M-26 86H130" stroke="#ffc400" stroke-width="7" stroke-dasharray="13 11"/></svg></div><div>${pieceSvg('knight', true).replace('<svg', '<svg class="k w"').replace(/class="k w"([^>]*)class="[^"]*"/, 'class="k w"$1')}</div>`);
  writeFileSync(new URL(`../public/${name}.png`, import.meta.url), await p.screenshot());
  await p.close();
}
await b.close();
