/**
 * Is this sound a voice? Silero VAD v5 (MIT licence, github.com/snakers4/silero-vad), 16 kHz half,
 * rewritten in plain TypeScript with the weights stored as 16-bit numbers: 0.5 MB, no 14 MB runtime.
 * Feed it 512 samples (32 ms) at a time. It answers with a probability.
 */
export const FRAME = 512;
const SHAPES = [[128, 129, 3], [128], [64, 128, 3], [64], [64, 64, 3], [64], [128, 64, 3], [128], [512, 128], [512, 128], [512], [512], [128], [1]];

/** 1-D convolution, 3 wide, one zero either side, then "nothing below zero". Channels first. */
function conv(x: Float32Array, cin: number, len: number, w: Float32Array, b: Float32Array, cout: number, stride: number) {
  const out = new Float32Array(cout * Math.ceil(len / stride));
  const n = out.length / cout;
  for (let o = 0; o < cout; o++) for (let t = 0; t < n; t++) {
    let sum = b[o];
    const mid = t * stride;
    for (let k = 0; k < 3; k++) {
      const at = mid + k - 1;
      if (at < 0 || at >= len) continue;
      for (let i = 0, wi = o * cin * 3 + k, xi = at; i < cin; i++, wi += 3, xi += len) sum += w[wi] * x[xi];
    }
    out[o * n + t] = sum > 0 ? sum : 0;
  }
  return out;
}

export function vad(file: ArrayBuffer) {
  const scale = new Float32Array(file, 0, SHAPES.length), raw = new Int16Array(file, SHAPES.length * 4);
  let at = 0;
  const [w0, b0, w1, b1, w2, b2, w3, b3, wx, wh, bx, bh, wo, bo] = SHAPES.map((s, i) => {
    const n = s.reduce((a, b) => a * b), out = new Float32Array(n);
    for (let k = 0; k < n; k++) out[k] = raw[at + k] * scale[i];
    at += n;
    return out;
  });
  // Spectrum of 256 samples, as two tables.
  const cos = new Float32Array(129 * 256), sin = new Float32Array(129 * 256);
  for (let f = 0; f < 129; f++) for (let n = 0; n < 256; n++) {
    const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / 256), a = (2 * Math.PI * f * n) / 256;
    cos[f * 256 + n] = hann * Math.cos(a); sin[f * 256 + n] = hann * Math.sin(a);
  }
  const x = new Float32Array(640), spec = new Float32Array(129 * 4), gate = new Float32Array(512);
  let h = new Float32Array(128), c = new Float32Array(128);
  const sig = (v: number) => 1 / (1 + Math.exp(-v));

  return {
    reset() { x.fill(0); h.fill(0); c.fill(0); },
    hear(frame: Float32Array): number {
      x.copyWithin(0, 512, 576); // the last 64 samples before this frame
      x.set(frame, 64);
      for (let i = 0; i < 64; i++) x[576 + i] = x[574 - i]; // mirrored end
      for (let f = 0; f < 129; f++) for (let t = 0; t < 4; t++) {
        let re = 0, im = 0;
        for (let n = 0, k = f * 256, s = t * 128; n < 256; n++, k++, s++) { re += cos[k] * x[s]; im += sin[k] * x[s]; }
        spec[f * 4 + t] = Math.sqrt(re * re + im * im);
      }
      let y = conv(spec, 129, 4, w0, b0, 128, 1);
      y = conv(y, 128, 4, w1, b1, 64, 2);
      y = conv(y, 64, 2, w2, b2, 64, 2);
      y = conv(y, 64, 1, w3, b3, 128, 1);
      for (let g = 0; g < 512; g++) {
        let sum = bx[g] + bh[g];
        for (let i = 0, k = g * 128; i < 128; i++, k++) sum += wx[k] * y[i] + wh[k] * h[i];
        gate[g] = sum;
      }
      let out = bo[0];
      for (let i = 0; i < 128; i++) {
        c[i] = sig(gate[128 + i]) * c[i] + sig(gate[i]) * Math.tanh(gate[256 + i]);
        h[i] = sig(gate[384 + i]) * Math.tanh(c[i]);
        if (h[i] > 0) out += wo[i] * h[i];
      }
      return sig(out);
    },
  };
}
export type Vad = ReturnType<typeof vad>;
