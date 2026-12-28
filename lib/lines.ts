import "server-only";
import { SAID } from "./logic.ts";
import { judge } from "./sarvam.ts";
import { states } from "./states.ts";
import type { Line, Point } from "./types.ts";

const INDIC = /[\u0900-\u0D7F]/;

/**
 * Um's English line has to mean what they meant. "Repo rate is what the RBI charges banks" once came back as
 * "RBI gives repo rate to banks". A line that says something else, or is not English, gives way to their own idea.
 * Each line is read alone, as if the student had said it. Measured on 20 lines about six ideas: all 9 wrong ones
 * stayed under 0.7, and 10 of 11 right ones were over it.
 */
export async function fits(points: Point[], lines: Record<string, Line>): Promise<Record<string, Line>> {
  const sure = await Promise.all(points.map((x) => INDIC.test(lines[x.id].en) ? 0 : states(lines[x.id].en, [x.en]).then(([n]) => n, () => 0)));
  return Object.fromEntries(points.map((x, i) => {
    const l = lines[x.id];
    return [x.id, sure[i] < SAID ? { ...l, en: x.en.slice(0, 220), own: x.own || l.own } : l];
  }));
}

/** Which of these ideas are not on their list yet? The model is told to leave the old ones out, and still brings some back in other words. */
export async function news(had: Point[], list: Point[]): Promise<Point[]> {
  if (!list.length) return [];
  const p = await judge(`Ideas that are on the list already:\n${had.map((x) => `- ${x.en}`).join("\n")}`, Object.fromEntries(list.map((x) => [x.id, `Is this on the list already, in the same or in other words: ${x.en}`])));
  return list.filter((x) => p[x.id] < 0.5);
}

/** Keeps only ideas the student really said, and a question that does not rest on something untrue. */
export async function ideas(said: string, list: Point[], ask: string): Promise<{ points: Point[]; ask: string }> {
  if (!list.length) return { points: [], ask: "" };
  const p = await judge(`Student's spoken answer: ${said}`, {
    ...Object.fromEntries(list.flatMap((x) => [
      [x.id, `Does the student's answer state this idea, in any language or grammar: ${x.en}?`],
      [`t_${x.id}`, `Is this only a greeting, or someone trying out the microphone or this app, and not an idea about a subject: ${x.en}`],
    ])),
    ...(ask ? { ask: `Does this question take something factually wrong as true: ${ask}` } : {}),
  });
  return {
    points: list.filter((x) => p[x.id] >= 0.4 && p[`t_${x.id}`] < 0.6).map((x, i) => ({ ...x, id: `p${i + 1}` })),
    ask: (p.ask ?? 0) >= 0.6 ? "" : ask,
  };
}
