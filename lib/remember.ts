import { known, stuck } from "./logic.ts";
import type { Point, Recall, Session, State } from "./types.ts";

/** How many Um asks for in one go. More than this feels like homework. */
export const SITTING = 4;

/** Late at night and early next morning are two dates but not two days. There has to be a night's sleep in between. */
const REST = 8 * 3_600_000;
const rested = (from: number, to: number) => daysAgo(from, to) > 0 && to - from >= REST;

/** Something that did not come out in English the first time, kept until it does. */
export type Um = {
  session: Session; point: Point;
  /** What Um shows: the same idea in their own language, never the English. */
  cue: string;
  /** The first time it did not come out. */
  since: number;
  /** The last time they worked on it. */
  last: number;
  gone: boolean;
};

const INDIC = /[\u0900-\u0D7F]/;
const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const daysAgo = (at: number, now = Date.now()) => Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000);

/**
 * Every um of one topic. It is gone only when they said it on a later day than they last practised it,
 * with nothing on the screen to help. Saying it right after hearing it proves little.
 */
export function umsOf(s: Session): Um[] {
  const first = s.takes.find((t) => t.kind === "english");
  if (!first) return [];
  const knows = new Set(known(s));
  return s.points.flatMap((p) => {
    // With no words of their own to show, the cue would be the answer.
    const cue = [p.own, s.lines[p.id]?.own ?? ""].find((x) => INDIC.test(x));
    if (!cue || !knows.has(p.id) || first.verdicts[p.id] === "said") return [];
    const asked = (s.recalls ?? []).filter((r) => r.id === p.id);
    const worked = s.takes.filter((t) => t.kind !== "own" && t.verdicts[p.id] === "said").map((t) => t.at);
    const before = (r: Recall) => Math.max(first.at, ...worked.filter((t) => t < r.at), ...asked.filter((x) => x.at < r.at).map((x) => x.at));
    return [{
      session: s, point: p, cue, since: first.at, last: Math.max(first.at, ...worked, ...asked.map((r) => r.at)),
      gone: asked.some((r) => r.said && rested(before(r), r.at)),
    }];
  });
}

/** The ones Um asks for today: still here, and not touched since yesterday. The hardest first, then the oldest. */
export function waiting(state: State, now = Date.now(), id?: string): Um[] {
  return state.sessions.filter((s) => !id || s.id === id).flatMap((s) => {
    const left = new Set(stuck(s));
    return umsOf(s).filter((x) => !x.gone && rested(x.last, now)).map((x) => ({ x, hard: left.has(x.point.id) }));
  }).sort((a, b) => Number(b.hard) - Number(a.hard) || a.x.since - b.x.since).map(({ x }) => x);
}

export const ago = (at: number, now = Date.now()) => { const d = daysAgo(at, now); return d < 1 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`; };
