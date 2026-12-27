import "server-only";
import { SAID } from "./logic.ts";
import { judge } from "./sarvam.ts";
import type { Line, Point } from "./types.ts";

const INDIC = /[\u0900-\u0D7F]/;

/**
 * Um's English line has to mean what they meant. "Repo rate is what the RBI charges banks" once came back as
 * "RBI gives repo rate to banks". A line that says something else, or is not English, gives way to their own idea.
 * Each line is read alone, as if the student had said it. Measured on 20 lines about six ideas: all 9 wrong ones
 * stayed under 0.7, and 10 of 11 right ones were over it.
 */
export async function fits(points: Point[], lines: Record<string, Line>): Promise<Record<string, Line>> {
  const sure = await Promise.all(points.map((x) => INDIC.test(lines[x.id].en) ? 0 : judge(`Question: Say this one idea in English.\nStudent's spoken answer: ${lines[x.id].en}`,
    { same: `Does the student's answer state this idea, in any language or grammar: ${x.en}?` }).then((p) => p.same, () => 0)));
  return Object.fromEntries(points.map((x, i) => {
    const l = lines[x.id];
    return [x.id, sure[i] < SAID ? { ...l, en: x.en.slice(0, 220), own: x.own || l.own } : l];
  }));
}

/** Keeps only ideas the student really said, and a question that does not rest on something untrue. */
export async function ideas(said: string, list: Point[], ask: string): Promise<{ points: Point[]; ask: string }> {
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
