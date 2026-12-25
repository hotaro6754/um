import type { Shelf } from "./types.ts";

const DIM = 256;
/** Cut a document into pieces of about a paragraph or two, each with its page. */
export function chunk(pages: string[], size = 900): { page: number; text: string }[] {
  const total = pages.reduce((n, p) => n + p.length, 0), big = Math.max(size, Math.ceil(total / 110));
  return pages.flatMap((p, i) => {
    const out: string[] = [];
    for (const s of p.replace(/[ \t]+/g, " ").split(/(?<=[.!?।])\s+|\n{2,}/)) {
      const t = s.trim();
      if (!t) continue;
      if (out.length && out.at(-1)!.length + t.length < big) out[out.length - 1] += ` ${t}`;
      else for (let k = 0; k < t.length; k += big) out.push(t.slice(k, k + big));
    }
    return out.filter((t) => t.length > 25).map((text) => ({ page: i + 1, text }));
  });
}

/** The first 256 numbers carry most of the meaning, and one byte each is enough to compare. */
export const pack = (v: number[][]) => {
  const out = new Int8Array(v.length * DIM);
  v.forEach((x, i) => { const y = x.slice(0, DIM), n = Math.hypot(...y) || 1; y.forEach((z, k) => { out[i * DIM + k] = Math.round((z / n) * 127); }); });
  return Buffer.from(out.buffer).toString("base64");
};

/** The pieces of the document closest in meaning to what was just said, whatever language it was said in. */
export function nearest(shelf: Shelf, vector: number[], n = 4) {
  const all = new Int8Array(new Uint8Array(Buffer.from(shelf.vectors, "base64")).buffer);
  const q = vector.slice(0, DIM), len = Math.hypot(...q) || 1;
  return shelf.chunks.map((c, i) => ({ ...c, score: q.reduce((s, x, k) => s + (x / len) * ((all[i * DIM + k] ?? 0) / 127), 0) })).sort((a, b) => b.score - a.score).slice(0, n);
}
export const cosine = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
