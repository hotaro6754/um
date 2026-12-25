/** What has been used today, by everyone and by each network. */
export type Tally = { calls: number; by: Record<string, number> };
/** Somewhere every copy of the server can look. */
export type Board = { get: (key: string) => Promise<unknown>; set: (key: string, value: Tally) => Promise<unknown> };
export type Left = "ok" | "network" | "day";

const none = (): Tally => ({ calls: 0, by: {} });
const add = (a: Tally, b: Tally): Tally => {
  const by = { ...a.by };
  for (const [k, n] of Object.entries(b.by)) by[k] = (by[k] ?? 0) + n;
  return { calls: a.calls + b.calls, by };
};
const read = (x: unknown): Tally => {
  const t = x as Tally | null | undefined;
  return t && typeof t.calls === "number" && t.by && typeof t.by === "object" ? t : none();
};

/**
 * A daily limit that holds when the host runs several copies of the server. Each copy counts for itself and,
 * every few calls, adds its count to a shared board and reads what the others used. Two copies writing at the
 * same instant can lose a few calls, and a board that is down leaves each copy with its own count.
 */
export function budget(board: Board, cap: () => number, { every = 4, after = 15_000, now = Date.now } = {}) {
  let day = "", seen = none(), mine = none(), at = -Infinity, busy: Promise<void> | null = null;
  const sync = async (key: string) => {
    const sent = mine;
    mine = none();
    try {
      const all = add(read(await board.get(key)), sent);
      if (sent.calls) await board.set(key, all);
      if (key === day) seen = all;
    } catch { if (key === day) seen = add(seen, sent); }
    at = now();
  };
  return async (who: string): Promise<Left> => {
    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== day) { day = today; seen = none(); mine = none(); at = -Infinity; busy = null; }
    if (mine.calls >= every || now() - at > after) {
      const run = (busy ??= sync(today).finally(() => { if (busy === run) busy = null; }));
      await run;
    }
    const all = add(seen, mine);
    if (all.calls >= cap()) return "day";
    // One network can use half of the day's calls, so nobody can empty it for everyone.
    if ((all.by[who] ?? 0) >= cap() / 2) return "network";
    mine = add(mine, { calls: 1, by: { [who]: 1 } });
    return "ok";
  };
}
