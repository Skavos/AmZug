import './ui/style.css';
import { App } from './ui/app.ts';
import { startCloud } from './ui/cloud.ts';

const app = new App(document.getElementById('app')!), begin = (): void => app.home();
Promise.race([document.fonts.load('600 17px Inter'), new Promise((r) => setTimeout(r, 900))]).then(begin, begin);

// Lets the browser tests look inside.
if (import.meta.env.DEV) Object.assign(window, { app, part: (f: string) => import(/* @vite-ignore */ new URL(f, location.href).href) });
if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({ onNeedRefresh: () => { app.update = () => void update(true); } });
  });
  void navigator.storage?.persist?.();
  addEventListener('load', () => setTimeout(startCloud, 1500));
}
