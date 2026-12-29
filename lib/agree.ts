import "server-only";
import { judge } from "./sarvam.ts";
import { SURE } from "./topic.ts";
import type { Second, Verdict } from "./second.ts";

type Read = { meaning: string; ok: Verdict };
/** Every claim once more, all by itself. What was asked and said around it can make a wrong one look right: "moving the soil keeps the moisture in" went from 0.64 to 0.45. */
export const alone = (field: string, claims: Read[]) => judge(`Subject: ${field}.`, Object.fromEntries(claims.map((x, i) => [`b${i}`, `The student claims this: ${x.meaning} Is the claim factually wrong? Simplified but basically true is not wrong.`]))).catch((): Record<string, number> => ({}));

/**
 * "The moisture stays inside, so the plant gets water. That is why farmers do tillage." Only the first part is wrong, but the other two were called wrong with it in 9 of 20 answers.
 * So once there is a mistake, everything else in that answer that is wrong or in doubt is asked about without it. Returns the ones that are only its tail.
 * A second mistake has to stay, so to drop a wrong one, their own words must be fine alone, and under 0.2 that is enough: the true ones here never went over 0.18. Over it, one of the other three has to say so too.
 * In 117 saved answers with more than one, everything it dropped was a true line, or the first mistake again. "You need a phone with more RAM" stayed.
 */
export async function tails(claims: { said: string; meaning: string }[], found: { ok: string; doubt?: true }[]): Promise<Set<number>> {
  const root = found.findIndex((x) => x.ok === "wrong"), rest = found.flatMap((x, i) => (i !== root && (x.ok === "wrong" || x.doubt) ? [i] : []));
  if (root < 0 || !rest.length) return new Set();
  const p = await judge("Checking a student's answer.", Object.fromEntries(rest.flatMap((i) => [
    [`d${i}`, `Forget any "so", "because" or "that is why". Is this line by itself factually wrong: "${claims[i].said}"`],
    [`m${i}`, `Forget any "so", "because" or "that is why". Is this line by itself factually wrong: "${claims[i].meaning}"`],
    [`g${i}`, `Take only what this line says happens, or what people do, and leave out the reason for it: "${claims[i].meaning}". Is it untrue in real life?`],
    [`a${i}`, `The student made this mistake: ${claims[root].meaning} They also said: "${claims[i].said}". Is that a true fact by itself, once the mistake is put right?`],
  ]))).catch((): Record<string, number> => ({}));
  return new Set(rest.filter((i) => { const d = p[`d${i}`] ?? 1, alone = d < 0.4, fact = (p[`a${i}`] ?? 0) >= 0.4; return found[i].ok === "wrong" ? d < 0.2 || (alone && (fact || (p[`m${i}`] ?? 1) < 0.4 || (p[`g${i}`] ?? 1) < 0.4)) : alone || fact; }));
}

/**
 * When one check says no, or nobody could answer, that is not a yes.
 * open: not settled, so he asks why and calls it neither right nor wrong. holds: the outside model says it is right, and so does the sentence on its own.
 * Right ones scored 0.09 or less there, so a true line is not questioned.
 * wrong: the outside model says no, and so does the sentence on its own. On 835 claims from 137 talks this named three more mistakes and no right line.
 */
export function agree(claims: Read[], wrong: (number | undefined)[], other: Second[] | null, bare: Record<string, number>): { open: boolean; holds: boolean; wrong: boolean }[] {
  return claims.map((x, i) => {
    const w = wrong[i], b = bare[`b${i}`], third = other?.[i]?.student;
    // The outside model slips too, about 1 in 12.
    const slip = third === "wrong" && x.ok === "right" && (w ?? 1) < 0.3, holds = (b ?? 1) < (slip ? 0.15 : third === "right" ? 0.3 : 0);
    // "Therefore rust is less" means nothing by itself and scored 0.64. When the three who know what was said before it all say right, that is no reason to ask.
    const sure = x.ok === "right" && third === "right" && (w ?? 1) < 0.15;
    const no = x.ok === "wrong" || (w ?? 0) >= 0.6 || third === "wrong" || (!sure && (b ?? 0) >= 0.5);
    return { open: (no || (w === undefined && !third)) && !holds, holds, wrong: third === "wrong" && (b ?? 0) >= 0.5 && (w ?? 1) >= SURE };
  });
}
