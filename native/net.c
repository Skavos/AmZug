// Runs the small Maia networks (6 blocks, 64 channels) on one position. Built by `native/build.sh`.
// Only what is needed, no library: 3x3 convolutions on an 8x8 board, squeeze-and-excitation, ReLU.
#include <wasm_simd128.h>
#define C 64
#define IN 112
#define OUT 80
#define SE 8
typedef unsigned char u8;

extern u8 __heap_base;
// Weights are laid out as [neighbour 9][input][output padded to 16], so one input value feeds 16 outputs at once.
static float planes[(IN) * 64];                 // [square][plane], written from outside
static float a[64 * C], b[64 * C], c[64 * C], out[64 * OUT];

__attribute__((export_name("input")))  float *input(void) { return planes; }
__attribute__((export_name("output"))) float *output(void) { return out; }
__attribute__((export_name("heap")))   u8 *heap(void) { return &__heap_base; }

static void conv(const float *in, int ni, float *res, int no, const float *w, const float *bias) {
  for (int sq = 0; sq < 64; sq++) {
    int r = sq >> 3, f = sq & 7;
    float *o = res + sq * no;
    for (int k = 0; k < no; k += 16) {
      v128_t s0 = wasm_v128_load(bias + k), s1 = wasm_v128_load(bias + k + 4), s2 = wasm_v128_load(bias + k + 8), s3 = wasm_v128_load(bias + k + 12);
      for (int n = 0; n < 9; n++) {
        int rr = r + n / 3 - 1, ff = f + n % 3 - 1;
        if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
        const float *x = in + (rr * 8 + ff) * ni, *ww = w + (n * ni) * no + k;
        for (int i = 0; i < ni; i++, ww += no) {
          float v = x[i];
          if (v == 0) continue;
          v128_t m = wasm_f32x4_splat(v);
          s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(m, wasm_v128_load(ww)));
          s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(m, wasm_v128_load(ww + 4)));
          s2 = wasm_f32x4_add(s2, wasm_f32x4_mul(m, wasm_v128_load(ww + 8)));
          s3 = wasm_f32x4_add(s3, wasm_f32x4_mul(m, wasm_v128_load(ww + 12)));
        }
      }
      wasm_v128_store(o + k, s0); wasm_v128_store(o + k + 4, s1); wasm_v128_store(o + k + 8, s2); wasm_v128_store(o + k + 12, s3);
    }
  }
}
static void relu(float *x, int n) { for (int i = 0; i < n; i += 4) wasm_v128_store(x + i, wasm_f32x4_max(wasm_v128_load(x + i), wasm_f32x4_splat(0))); }

// exp without a library: 2^k * polynomial, exact enough for a gate between 0 and 1.
static float expf_(float x) {
  if (x < -40) return 0;
  if (x > 40) x = 40;
  float t = x * 1.44269504f; int k = (int)(t < 0 ? t - 1 : t); float f = (t - k) * 0.69314718f;
  float p = 1 + f * (1 + f * (0.5f + f * (0.16666667f + f * (0.04166667f + f * (0.00833333f + f * 0.00138889f)))));
  union { int i; float f; } u; u.i = (k + 127) << 23;
  return p * u.f;
}

#define CONV(ni, no) (9 * (ni) * (no) + (no))
// w: input conv, 6 x (conv, conv, se1 [SE][C], bias, se2 [2C][SE], bias), policy conv, policy conv
__attribute__((export_name("forward")))
void forward(const float *w) {
  conv(planes, IN, a, C, w, w + 9 * IN * C); w += CONV(IN, C); relu(a, 64 * C);
  for (int blk = 0; blk < 6; blk++) {
    conv(a, C, b, C, w, w + 9 * C * C); w += CONV(C, C); relu(b, 64 * C);
    conv(b, C, c, C, w, w + 9 * C * C); w += CONV(C, C);
    float pool[C], s[SE];
    for (int i = 0; i < C; i++) { float t = 0; for (int q = 0; q < 64; q++) t += c[q * C + i]; pool[i] = t / 64; }
    for (int j = 0; j < SE; j++) { float t = w[SE * C + j]; for (int i = 0; i < C; i++) t += w[j * C + i] * pool[i]; s[j] = t > 0 ? t : 0; }
    w += SE * C + SE;
    for (int i = 0; i < C; i++) {
      float g = w[2 * C * SE + i], h = w[2 * C * SE + C + i];
      for (int j = 0; j < SE; j++) { g += w[i * SE + j] * s[j]; h += w[(C + i) * SE + j] * s[j]; }
      g = 1 / (1 + expf_(-g));
      for (int q = 0; q < 64; q++) c[q * C + i] = c[q * C + i] * g + h;
    }
    w += 2 * C * SE + 2 * C;
    for (int i = 0; i < 64 * C; i += 4) wasm_v128_store(a + i, wasm_f32x4_max(wasm_f32x4_add(wasm_v128_load(a + i), wasm_v128_load(c + i)), wasm_f32x4_splat(0)));
  }
  conv(a, C, b, C, w, w + 9 * C * C); w += CONV(C, C); relu(b, 64 * C);
  conv(b, C, out, OUT, w, w + 9 * C * OUT);
}
