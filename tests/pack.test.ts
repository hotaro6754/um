import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { pack } from "../lib/pack.ts";
import { TAP } from "../lib/tap.ts";

/** Read it back the way any player does. */
const STEP = Array.from({ length: 89 }, () => 0);
[7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767].forEach((x, i) => { STEP[i] = x; });
async function read(b: Blob) {
  const d = new DataView(await b.arrayBuffer()), block = d.getUint16(32, true), n = d.getUint32(48, true), out: number[] = [];
  for (let at = 60; at < d.byteLength; at += block) {
    let v = d.getInt16(at, true), i = d.getUint8(at + 2);
    out.push(v);
    for (let k = 0; k < (block - 4) * 2; k++) {
      const c = (d.getUint8(at + 4 + (k >> 1)) >> (k & 1 ? 4 : 0)) & 15, s = STEP[i];
      const move = (s >> 3) + (c & 4 ? s : 0) + (c & 2 ? s >> 1 : 0) + (c & 1 ? s >> 2 : 0);
      v = Math.max(-32768, Math.min(32767, c & 8 ? v - move : v + move));
      i = Math.max(0, Math.min(88, i + [-1, -1, -1, -1, 2, 4, 6, 8][c & 7]));
      out.push(v);
    }
  }
  return { sound: out.slice(0, n), n };
}
const tone = (n: number) => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / 16000) + 0.1 * Math.sin((2 * Math.PI * 900 * i) / 16000));

test("a minute of speech is a quarter of the size", () => {
  const parts = Array.from({ length: 1875 }, () => new Float32Array(512));
  assert.ok(pack(parts).size < (1875 * 512 * 2) / 3.9);
});
test("the sound that comes out is the sound that went in", async () => {
  const x = tone(16000), { sound, n } = await read(pack([x.slice(0, 700), x.slice(700)]));
  assert.equal(n, 16000);
  let noise = 0, loud = 0;
  for (let i = 0; i < n; i++) { noise += (sound[i] / 32767 - x[i]) ** 2; loud += x[i] ** 2; }
  assert.ok(10 * Math.log10(loud / noise) > 25, "too much noise");
});
test("nothing said, and a scream, both make a file that can be read", async () => {
  assert.equal((await read(pack([]))).n, 0);
  assert.ok((await read(pack([Float32Array.from({ length: 2000 }, (_, i) => (i % 40 < 20 ? 3 : -3))]))).sound.every((v) => Math.abs(v) <= 32768));
});
test("the microphone program in the app is the one in the file", () => {
  assert.equal(TAP, readFileSync("public/mic-1.js", "utf8").replace(/\r\n/g, "\n"));
});
