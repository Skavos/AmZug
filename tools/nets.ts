/** Turns the published Maia files into small ones: batch normalisation folded in, 8 bits per weight. `node tools/nets.ts <folder> 1100 1300 …` */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';

type Msg = Map<number, (Uint8Array | number)[]>;
export function parse(b: Uint8Array): Msg {
  const m: Msg = new Map(); let i = 0;
  const varint = (): number => { let r = 0, s = 1; for (;;) { const c = b[i++]!; r += (c & 127) * s; s *= 128; if (c < 128) return r; } };
  while (i < b.length) {
    const k = varint(), f = Math.floor(k / 8), w = k % 8;
    let v: Uint8Array | number;
    if (w === 0) v = varint();
    else if (w === 2) { const n = varint(); v = b.subarray(i, i + n); i += n; }
    else if (w === 5) { v = new DataView(b.buffer, b.byteOffset + i, 4).getFloat32(0, true); i += 4; }
    else { v = b.subarray(i, i + 8); i += 8; }
    m.set(f, [...(m.get(f) ?? []), v]);
  }
  return m;
}
export const sub = (m: Msg, f: number, n = 0): Msg => parse(m.get(f)![n] as Uint8Array);
export function layer(m: Msg, f: number): Float32Array {
  const l = sub(m, f), lo = l.get(1)![0] as number, hi = l.get(2)![0] as number, p = l.get(3)![0] as Uint8Array;
  const d = new DataView(p.buffer, p.byteOffset, p.length);
  return Float32Array.from({ length: p.length / 2 }, (_, i) => lo + (hi - lo) * d.getUint16(i * 2, true) / 65535);
}
/** Published order [output][input][neighbour] becomes [neighbour][input][output]. */
export function conv(m: Msg, ni: number, no: number, bn: boolean): [Float32Array, Float32Array] {
  const w = layer(m, 1), out = new Float32Array(9 * ni * no), bias = m.has(2) ? layer(m, 2) : new Float32Array(no), scale = new Float32Array(no).fill(1);
  if (w.length !== out.length) throw new Error(`conv ${ni} ${no}: ${w.length}`);
  if (bn) {
    const mean = layer(m, 3), variance = layer(m, 4), gamma = layer(m, 5), beta = layer(m, 6);
    for (let o = 0; o < no; o++) { scale[o] = gamma[o]! / Math.sqrt(variance[o]! + 1e-5); bias[o] = beta[o]! + (bias[o]! - mean[o]!) * scale[o]!; }
  }
  for (let o = 0; o < no; o++) for (let i = 0; i < ni; i++) for (let n = 0; n < 9; n++) out[(n * ni + i) * no + o] = w[(o * ni + i) * 9 + n]! * scale[o]!;
  return [out, bias];
}
/** Weights as signed bytes with one factor per column, everything else in full. Order: floats, then bytes. */
export function pack(raw: Uint8Array): Uint8Array {
  const net = sub(parse(gunzipSync(raw)), 10), floats: number[] = [], bytes: number[] = [];
  const quant = (w: Float32Array, col: number): void => {
    for (let o = 0; o < col; o++) { let max = 1e-9; for (let i = o; i < w.length; i += col) max = Math.max(max, Math.abs(w[i]!)); floats.push(max / 127); }
    const f = floats.slice(-col);
    for (let i = 0; i < w.length; i++) bytes.push(Math.round(w[i]! / f[i % col]!) & 255);
  };
  const add = (m: Msg, ni: number, no: number, bn = true): void => { const [w, b] = conv(m, ni, no, bn); quant(w, no); floats.push(...b); };
  add(sub(net, 1), 112, 64);
  for (let k = 0; k < 6; k++) {
    const r = sub(net, 2, k), se = sub(r, 3);
    add(sub(r, 1), 64, 64); add(sub(r, 2), 64, 64);
    floats.push(...layer(se, 1), ...layer(se, 2), ...layer(se, 3), ...layer(se, 4));
  }
  add(sub(net, 11), 64, 64); add(sub(net, 3), 64, 80, false);
  const f = Float32Array.from(floats), res = new Uint8Array(f.byteLength + bytes.length);
  res.set(new Uint8Array(f.buffer)); res.set(bytes, f.byteLength);
  return res;
}
if (import.meta.main) {
  const [dir, ...levels] = process.argv.slice(2);
  for (const l of levels) { const p = pack(readFileSync(`${dir}/maia-${l}.pb.gz`)), z = gzipSync(p, { level: 9 }); writeFileSync(`public/maia/${l}.bin`, z); console.log(l, p.length, z.length); }
}
