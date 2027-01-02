import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

// On GitHub the path follows the repository name.
const base = `/${process.env.GITHUB_REPOSITORY?.split('/')[1] || 'AmZug'}/`;

/** The browser itself guarantees that nothing leaves the phone. Both engines are WebAssembly, which needs its own word. */
function contentSecurityPolicy(): Plugin {
  const csp = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self'", "connect-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
  return { name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }] };
}
const icon = (src: string, sizes: string, purpose?: 'maskable') => ({ src, sizes, type: 'image/png', ...(purpose ? { purpose } : {}) });

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { modulePreload: { polyfill: false }, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  plugins: [
    contentSecurityPolicy(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: base, name: 'Am Zug', short_name: 'Am Zug', description: 'Schach mit Aufgaben und Gegnern, die zu deiner Stärke passen.', lang: 'de',
        start_url: base, scope: base, display: 'standalone', orientation: 'portrait', background_color: '#f2f2f7', theme_color: '#f2f2f7',
        icons: [icon('icon-192.png', '192x192'), icon('icon-512.png', '512x512'), icon('icon-maskable-512.png', '512x512', 'maskable')],
      },
      // Everything is kept on the phone, both engines included, so it works without network from the second start on.
      // The supply of further tasks is far too much for that, the app fetches of it what fits (`src/core/stock.ts`).
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2,wasm,bin,tsv}'], globIgnores: ['nachschub/**'], maximumFileSizeToCacheInBytes: 8e6, navigateFallback: `${base}index.html` },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 60_000 },
});
