import "server-only";
import { judge } from "./sarvam.ts";
import { SURE } from "./topic.ts";
import type { Second, Verdict } from "./second.ts";

type Read = { meaning: string; ok: Verdict };
/** Every claim once more, all by itself. What was asked and said around it can make a wrong one look right: "moving the soil keeps the moisture in" went from 0.64 to 0.45. */
export const alone = (field: string, claims: Read[]) => judge(`Subject: ${field}.`, Object.fromEntries(claims.map((x, i) => [`b${i}`, `The student claims this: ${x.meaning} Is the claim factually wrong? Simplified but basically true is not wrong.`]))).catch((): Record<string, number> => ({}));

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
