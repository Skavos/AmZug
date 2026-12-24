import { read } from '../core/chess.ts';
import { Maia } from '../core/net.ts';
import wasm from '../core/net.wasm?url';

/** The human-like player in its own thread, so the board never stutters while it thinks. */
export interface Ask { id: number; level: number; fens: string[]; heat: number; base: string }
let net: Promise<Maia> | null = null;
const loading = new Map<number, Promise<void>>();
const get = async (url: string): Promise<Response> => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
function load(m: Maia, level: number, base: string): Promise<void> {
  let p = loading.get(level);
  if (!p) {
    p = get(`${base}maia/${level}.bin`).then(async (r) => {
      // Some servers unpack the file on the way, some do not.
      const raw = new Uint8Array(await r.arrayBuffer());
      m.load(level, raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw);
    });
    p.catch(() => loading.delete(level));
    loading.set(level, p);
  }
  return p;
}
onmessage = async (e: MessageEvent<Ask>): Promise<void> => {
  const { id, level, fens, heat, base } = e.data;
  try {
    net ??= get(wasm).then(async (r) => Maia.create(new Uint8Array(await r.arrayBuffer())));
    const m = await net;
    await load(m, level, base);
    postMessage({ id, choices: m.policy(level, fens.map(read), heat) });
  } catch (x) { net = loading.size ? net : null; postMessage({ id, error: String(x) }); }
};
