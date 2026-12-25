import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ears, loud } from "../lib/ears.ts";
import { FRAME, vad } from "../lib/vad.ts";

/* The spare way: loudness only, until the voice detector has loaded. */
const run = (level: (s: number) => number, secs: number) => { const e = ears(); let r = e.state(); for (let s = 0; s <= secs; s += 1 / 60) r = e.level(level(s), s); return r; };
/** Speech: syllables with short dips between them. */
const talk = (s: number) => 0.15 + 0.35 * Math.abs(Math.sin(s * 9));
const most = (level: (s: number) => number, secs: number) => { const e = ears(); let m = 0; for (let s = 0; s < secs; s += 1 / 60) m = Math.max(m, e.level(level(s), s).silent); return m; };

test("a quiet room is not speech", () => assert.equal(run(() => 0.02, 10).spoke, false));
test("a loud fan is not speech", () => assert.equal(run((s) => 0.3 + 0.02 * Math.sin(s * 40), 10).spoke, false));
test("notices when talking stops in a quiet room", () => { const r = run((s) => (s < 5 ? talk(s) : 0.01), 8); assert.ok(r.spoke && Math.abs(r.silent - 3) < 0.4, String(r.silent)); });
test("someone still talking is never cut off", () => { const m = most(talk, 28); assert.ok(m < 1, String(m)); });
test("a two second thinking pause is not the end", () => { const m = most((s) => (s > 4 && s < 6 ? 0.01 : talk(s)), 12); assert.ok(m > 1.5 && m < 2.6, String(m)); });

/* The good way: the trained detector, on a real voice clip with noise mixed in. */
const file = readFileSync(new URL("../public/ears-1.bin", import.meta.url));
const model = vad(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
const wav = readFileSync(new URL("./sounds/voice.wav", import.meta.url)).subarray(44);
const voice = Float32Array.from({ length: wav.length / 2 }, (_, i) => wav.readInt16LE(i * 2) / 32768);
const rms = Math.sqrt(voice.reduce((a, v) => a + v * v, 0) / voice.length);

/** The same noise every time. */
function hum(n: number, seed = 7) { let x = seed, low = 0; return Float32Array.from({ length: n }, () => { x = (x * 1103515245 + 12345) % 2147483648; low += 0.12 * ((x / 1073741824 - 1) - low); return low * 4; }); }
function hear(sound: Float32Array) {
  model.reset();
  const e = ears(); let first: number | null = null, longest = 0;
  for (let i = 0; i + FRAME <= sound.length; i += FRAME) {
    const f = sound.subarray(i, i + FRAME), s = (i + FRAME) / 16000, r = e.frame(model.hear(f), loud(f), s);
    if (s < voice.length / 16000) longest = Math.max(longest, r.silent);
    if (r.silent > 3 && first === null) first = s;
  }
  return { spoke: e.state().spoke, end: first === null ? null : first - voice.length / 16000, longest };
}
const scene = (noise: number, gain = 1) => { const n = voice.length + 16000 * 5, h = hum(n), k = (noise * rms * gain) / Math.sqrt(h.reduce((a, v) => a + v * v, 0) / n); return Float32Array.from({ length: n }, (_, i) => (voice[i] ?? 0) * gain + h[i] * k); };

test("a fan with nobody talking is not a voice", () => assert.equal(hear(hum(16000 * 8).map((v) => v * 0.2)).spoke, false));
for (const [name, noise, gain] of [["a quiet room", 0, 1], ["a fan", 0.3, 1], ["a loud fan", 0.55, 1], ["a loud fan, soft voice", 0.55, 0.3]] as const)
  test(`hears the end of talking in ${name}`, () => { const r = hear(scene(noise, gain)); assert.ok(r.spoke && r.end !== null && r.end > 2 && r.end < 4, JSON.stringify(r)); assert.ok(r.longest < 1.5, JSON.stringify(r)); });
test("someone far behind them does not keep the turn open", () => {
  const n = voice.length * 3, far = Float32Array.from({ length: n }, (_, i) => (voice[i] ?? 0) + voice[(i + 9000) % voice.length] * 0.08);
  const r = hear(far); assert.ok(r.end !== null && r.end < 4, JSON.stringify(r));
});
