/** A call that takes much longer than usual gets a second try next to it, and the first answer counts. */
export async function twice<T>(go: (spare: boolean) => Promise<T>, ms: number): Promise<T> {
  let late = false, timer: ReturnType<typeof setTimeout> | undefined;
  const first = go(false), spare = new Promise<T>((ok, no) => { timer = setTimeout(() => { late = true; go(true).then(ok, no); }, ms); });
  try { return await Promise.race([first.catch((e) => { if (!late) throw e; return spare; }), spare.catch(() => first)]); } finally { clearTimeout(timer); }
}

export const LATE = "This is taking too long. Nothing you said is lost. Try again.";
/** How long the phone waits for one answer, and when it tries a second time. The server stops a little before that. */
export const LIMIT = 25_000, SPARE = 12_000, SERVER = 23_000;
/** Reading a whole document takes longer, and the screen says which page he is on. */
export const READING = 115_000;

/**
 * Nobody waits longer than this, whatever happens to the answer on its way. A real student looked at "thinking" for two minutes,
 * because a phone does not notice that a reply got lost.
 */
export async function intime<T>(go: (signal: AbortSignal, spare: boolean) => Promise<T>, limit = LIMIT, spare = SPARE): Promise<T> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(LATE)), limit); });
  try { return await Promise.race([late, twice((x) => go(stop.signal, x), spare)]); } finally { clearTimeout(timer); stop.abort(); }
}
