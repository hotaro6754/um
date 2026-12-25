/**
 * Turns a slow, plain recording into a small creature talking. Played faster it is higher, and the speed
 * moves with the words: up on the loud ones, a skip at the start, a climb at the end of a question.
 */
export type Toon = { lift: number; bounce: number };

export function toon(x: Float32Array, rate: number, { lift, bounce }: Toon, asks: boolean): Float32Array {
  const hop = Math.round(rate / 100), n = Math.ceil(x.length / hop), loud = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const end = Math.min(x.length, (i + 1) * hop); for (let k = i * hop; k < end; k++) s += x[k] * x[k]; loud[i] = Math.sqrt(s / hop); }
  const top = loud.reduce((a, b) => Math.max(a, b), 0.001);
  let last = n - 1, first = 0;
  while (last > 0 && loud[last] < top * 0.08) last--;
  while (first < last && loud[first] < top * 0.08) first++;
  // Speed for every hundredth of a second, smoothed so it glides and never steps.
  const speed = new Float32Array(n);
  let slow = 0.45, fast = 0;
  for (let i = 0; i < n; i++) {
    const v = loud[i] / top;
    fast += (v - fast) * 0.16; slow += (v - slow) * 0.015;
    const climb = asks ? Math.max(0, 1 - (last - i) / 42) : 0, skip = Math.max(0, 1 - Math.abs(i - first - 9) / 9);
    speed[i] = lift * (1 + bounce * (Math.max(-0.5, Math.min(0.8, fast - slow)) * 0.62 + (i <= last ? climb * climb * 0.3 : 0) + skip * 0.1));
  }
  const out = new Float32Array(Math.ceil(x.length / (lift * 0.7)));
  let at = 0, len = 0;
  while (at < x.length - 1 && len < out.length) {
    const i = Math.floor(at), f = at - i, a = i / hop, j = Math.min(n - 1, Math.floor(a));
    out[len++] = x[i] + (x[i + 1] - x[i]) * f;
    at += speed[j] + (speed[Math.min(n - 1, j + 1)] - speed[j]) * (a - j);
  }
  return out.subarray(0, len);
}
