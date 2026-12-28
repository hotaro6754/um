import "server-only";
import { BAD_ANSWER, caller, DAILY_CAP, NETWORK_CAP, SarvamError } from "./sarvam.ts";
import { LATE, SERVER } from "./intime.ts";
import type { Point } from "./types.ts";

type Hits = Map<string, { n: number; until: number }>;

/**
 * Who is calling. A proxy adds the real address at the end, and anything before it could be made up.
 * Behind more than one proxy, set PROXIES to how many there are.
 */
const from = (req: Request) => req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).at(-Number(process.env.PROXIES || 1)) || "local";

/** Per route and per network, high enough for a whole class on one college Wi-Fi. */
function limited(hits: Hits, who: string, max: number, ms: number) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(who);
  if (!h || h.until < now) return hits.set(who, { n: 1, until: now + ms }), false;
  return ++h.n > max;
}

/** Only this app's own pages may use the voice credits. It stops other sites, not a determined script. */
function ours(req: Request) {
  const origin = req.headers.get("origin");
  try { return !!origin && new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}

export class BadInput extends Error {}

const say = (status: number, error: string) => Response.json({ error }, { status });

/** Same errors everywhere, in words a student can act on. */
export function route<A extends unknown[]>(fn: (req: Request, ...rest: A) => Promise<Response>, max = 120, ms = SERVER) {
  const hits: Hits = new Map();
  return async (req: Request, ...rest: A): Promise<Response> => {
    if (!ours(req)) return say(403, "Open the app to use this.");
    const who = from(req);
    if (limited(hits, who, max, 60_000)) return say(429, "That was a lot in one minute. Wait a moment and try again.");
    try {
      return await caller.run({ who, until: Date.now() + ms }, () => fn(req, ...rest));
    } catch (e) {
      if (e instanceof BadInput) return say(400, e.message);
      if (e instanceof SarvamError && e.status === 402) return say(503, "The app has used up its voice credits for now. Your work is saved.");
      if (e instanceof SarvamError && e.message === NETWORK_CAP) return say(429, "That’s all for today on this network. Your work is saved. Come back tomorrow.");
      if (e instanceof SarvamError && e.message === DAILY_CAP) return say(503, "Um has talked enough for one day. Your work is saved. Come back tomorrow.");
      if (e instanceof SarvamError && e.status === 429) return say(503, "Too many people are talking right now. Try again in a minute.");
      if (e instanceof SarvamError && e.message === BAD_ANSWER) return say(502, "I heard you, but lost my train of thought. Nothing is lost. Try again.");
      if ((e instanceof Error && e.name === "TimeoutError") || (e instanceof SarvamError && e.message === LATE)) return say(504, LATE);
      console.error(e);
      return say(502, "We couldn't reach the voice service. Your recording is still here. Try again.");
    }
  };
}

export const text = (x: unknown, max: number, what = "text"): string => {
  if (typeof x !== "string" || !x.trim()) throw new BadInput(`Missing ${what}.`);
  if (x.length > max) throw new BadInput(`That ${what} is too long.`);
  return x.trim();
};

/** One telling gives at most 8 ideas. A story that is told again can hold more. */
export const MOST_POINTS = 16;
export const pointList = (x: unknown): Point[] => {
  if (!Array.isArray(x) || !x.length || x.length > MOST_POINTS) throw new BadInput("Missing points.");
  return x.map((p, i) => ({
    id: /^p\d{1,2}$/.test(p?.id) ? p.id : `p${i + 1}`,
    own: typeof p?.own === "string" ? p.own.slice(0, 200) : "",
    en: text(p?.en, 240, "point"),
  }));
};
