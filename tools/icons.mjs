// Draws the app icons: a knight on a blue enamel sign, as at a station. Needs Playwright only: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pieceSvg } from '../src/ui/pieces.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 10], ['apple-touch-icon', 180, 0]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0;background:#1b479f}div{position:absolute;inset:0;transform:scale(${(100 - pad * 2) / 100})}svg{position:absolute;overflow:visible}.k{left:20%;top:19%;width:60%;height:60%}.f{inset:0;width:100%;height:100%}
  .body{fill:#fff;stroke:#fff;stroke-width:2;stroke-linejoin:round}.cut{fill:none;stroke:#1b479f;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}</style>
  <div><svg class="f" viewBox="0 0 100 100"><rect x="7" y="7" width="86" height="86" rx="9" fill="none" stroke="#fff" stroke-width="3.4"/></svg></div><div>${pieceSvg('knight', true).replace('<svg', '<svg class="k w"').replace(/class="k w"([^>]*)class="[^"]*"/, 'class="k w"$1')}</div>`);
  writeFileSync(new URL(`../public/${name}.png`, import.meta.url), await p.screenshot());
  await p.close();
}
await b.close();
