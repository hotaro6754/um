import assert from "node:assert/strict";
import { test } from "node:test";
import { soften } from "../lib/soft.ts";

const rate = 24000;
const tone = (hz: number, amp = 0.5) => Float32Array.from({ length: rate }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / rate));
/** How much of one note is in there. */
const level = (x: Float32Array, hz: number) => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = (2 * Math.PI * hz * i) / rate; a += x[i] * Math.cos(w); b += x[i] * Math.sin(w); } return Math.hypot(a, b) / x.length; };
const db = (x: number) => 20 * Math.log10(x);

test("the sharp part is turned down and the voice itself is not", () => {
  const mix = tone(300).map((v, i) => v + 0.5 * Math.sin((2 * Math.PI * 5000 * i) / rate));
  const y = soften(mix, rate), drop = db(level(y, 5000) / level(y, 300));
  assert.ok(drop < -7 && drop > -14, String(drop));
});
test("quiet and loud lines come out equally loud, never clipped, with no click", () => {
  const [a, b] = [soften(tone(300, 0.1), rate), soften(tone(300, 0.95), rate)];
  assert.ok(Math.abs(db(level(a, 300) / level(b, 300))) < 0.5);
  for (const y of [a, b]) assert.ok(Math.max(...y) <= 0.81 && y[0] === 0 && Math.abs(y[y.length - 1]) < 1e-6);
});
test("silence stays silent", () => assert.ok(soften(new Float32Array(rate), rate).every((v) => v === 0)));
