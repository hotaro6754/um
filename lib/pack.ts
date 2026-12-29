/**
 * Speech in a quarter of the size: 4 bits for every step instead of 16 (IMA ADPCM, an old and very common kind of WAV).
 * One minute was 1.9 MB. On a slow phone line that took longer to send than to say, and the student looked at "thinking".
 * It is plain arithmetic, so it works on every phone, and Saaras writes down the same words.
 */
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const TURN = [-1, -1, -1, -1, 2, 4, 6, 8];
const BLOCK = 256, EACH = (BLOCK - 4) * 2 + 1;

export function pack(parts: Float32Array[], rate = 16000): Blob {
  const n = parts.reduce((a, p) => a + p.length, 0), all = new Int16Array(Math.ceil(n / EACH) * EACH);
  let k = 0;
  for (const p of parts) for (const v of p) all[k++] = Math.max(-1, Math.min(1, v)) * 0x7fff;
  const blocks = all.length / EACH, size = blocks * BLOCK, out = new DataView(new ArrayBuffer(60 + size));
  const put = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); out.setUint32(4, 52 + size, true); put(8, "WAVEfmt ");
  out.setUint32(16, 20, true); out.setUint16(20, 0x11, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, Math.round((rate * BLOCK) / EACH), true);
  out.setUint16(32, BLOCK, true); out.setUint16(34, 4, true); out.setUint16(36, 2, true); out.setUint16(38, EACH, true);
  put(40, "fact"); out.setUint32(44, 4, true); out.setUint32(48, n, true);
  put(52, "data"); out.setUint32(56, size, true);
  let index = 0;
  for (let b = 0; b < blocks; b++) {
    const from = b * EACH, at = 60 + b * BLOCK;
    let guess = all[from];
    out.setInt16(at, guess, true); out.setUint8(at + 2, index);
    for (let i = 1; i < EACH; i++) {
      const step = STEP[index];
      let gap = all[from + i] - guess, code = 0, move = step >> 3;
      if (gap < 0) { code = 8; gap = -gap; }
      if (gap >= step) { code |= 4; gap -= step; move += step; }
      if (gap >= step >> 1) { code |= 2; gap -= step >> 1; move += step >> 1; }
      if (gap >= step >> 2) { code |= 1; move += step >> 2; }
      guess = Math.max(-32768, Math.min(32767, code & 8 ? guess - move : guess + move));
      index = Math.max(0, Math.min(88, index + TURN[code & 7]));
      const spot = at + 4 + ((i - 1) >> 1);
      out.setUint8(spot, (i - 1) & 1 ? out.getUint8(spot) | (code << 4) : code);
    }
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}
