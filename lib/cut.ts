/**
 * The speech service takes 30 seconds at a time, and an answer can be three minutes. So a long answer is cut into pieces,
 * always in a quiet moment, so no word is cut in half and nothing is heard twice.
 */
export const FRAME = 0.032;
const EARLY = Math.round(17 / FRAME), LATE = Math.round(28 / FRAME), GAP = Math.round(0.3 / FRAME);

/** Where to end the piece that starts at `from`, or null if it is too soon to say. `db` is the loudness of every frame so far. */
export function cutAt(db: number[], from: number): number | null {
  const n = db.length - from;
  if (n < EARLY) return null;
  // Loud is what speech is like at the start of this piece, so a noisy room still has quiet moments,
  // and the answer is the same whether we ask now or when they have finished.
  const loud = db.slice(from, from + EARLY).toSorted((a, b) => b - a)[Math.floor(EARLY * 0.2)];
  let best = -1, least = Infinity;
  for (let end = from + EARLY; end <= Math.min(db.length, from + LATE); end++) {
    const q = Math.max(...db.slice(end - GAP, end));
    if (q < loud - 18) return end - (GAP >> 1);
    if (q < least) { least = q; best = end; }
  }
  return n >= LATE ? best - (GAP >> 1) : null;
}

/** Every piece of a finished recording, as [start, end) in frames. */
export function cuts(db: number[]): [number, number][] {
  const out: [number, number][] = [];
  let from = 0;
  for (let end = cutAt(db, 0); end !== null; end = cutAt(db, from)) { out.push([from, end]); from = end; }
  out.push([from, db.length]);
  return out;
}
