/**
 * Takes the edge off a voice. The sharp part of speech sits above about 3000 Hz, and phone speakers make
 * it sharper still. This turns that part down, evens out the loudness, and starts and ends without a click.
 */
export function soften(x: Float32Array, rate: number): Float32Array {
  const out = pass(pass(Float32Array.from(x), shelf(rate, 2800, -8)), lowpass(rate, 7500));
  // Loudness while someone is talking, not counting the silences.
  const hop = Math.round(rate / 50), loud: number[] = [];
  let peak = 0;
  for (let i = 0; i < out.length; i += hop) {
    let sum = 0; const end = Math.min(out.length, i + hop);
    for (let k = i; k < end; k++) { sum += out[k] * out[k]; peak = Math.max(peak, Math.abs(out[k])); }
    loud.push(Math.sqrt(sum / hop));
  }
  const top = Math.max(...loud, 0), said = loud.filter((v) => v > top * 0.1);
  if (!said.length || top < 0.001) return out;
  const mean = Math.sqrt(said.reduce((s, v) => s + v * v, 0) / said.length);
  const gain = Math.min(0.14 / mean, 0.8 / peak), fade = Math.min(Math.round(rate * 0.012), out.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, i / fade, (out.length - 1 - i) / fade);
  return out;
}

/** b0 b1 b2 a1 a2, from the Audio EQ Cookbook (w3.org/TR/audio-eq-cookbook). */
type Filter = [number, number, number, number, number];
function shelf(rate: number, hz: number, db: number): Filter {
  const A = 10 ** (db / 40), w = (2 * Math.PI * hz) / rate, c = Math.cos(w), r = 2 * Math.sqrt(A) * (Math.sin(w) / 2) * Math.SQRT2;
  const a0 = A + 1 - (A - 1) * c + r;
  return [(A * (A + 1 + (A - 1) * c + r)) / a0, (-2 * A * (A - 1 + (A + 1) * c)) / a0, (A * (A + 1 + (A - 1) * c - r)) / a0, (2 * (A - 1 - (A + 1) * c)) / a0, (A + 1 - (A - 1) * c - r) / a0];
}
function lowpass(rate: number, hz: number): Filter {
  const w = (2 * Math.PI * hz) / rate, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0];
}
function pass(x: Float32Array, [b0, b1, b2, a1, a2]: Filter): Float32Array {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
