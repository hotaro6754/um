import "server-only";
import { judge } from "./sarvam.ts";
import type { Slip } from "./types.ts";

/**
 * Does this short text say this? One text at a time, in the same words as the check of the English round,
 * because Prism told right from wrong best that way: 0.7 or more is yes, 0.3 or less is no.
 */
export const states = async (text: string, ideas: string[], asked = "Say this one idea in English."): Promise<number[]> => {
  const p = await judge(`Question: ${asked}\nStudent's spoken answer: ${text}`, Object.fromEntries(ideas.map((x, i) => [`s${i}`, `Does the student's answer state this idea, in any language or grammar: ${x}?`])));
  return ideas.map((_, i) => p[`s${i}`]);
};

/** "Winter comes" becomes "winter comes", and "RBI" stays. */
const inside = (x: string) => x.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase());

/** Which of these questions could only come from someone who still believes a mistake that was put right? 9 of 11 bad ones were over 0.3, and 1 of 11 good ones. */
export const believes = (asks: string[], slips: Slip[]): Promise<boolean[]> => Promise.all(asks.map((q) => !slips.length ? false
  : states(q, slips.slice(0, 4).map((s) => `The asker of this question believes that ${inside(s.wrong)}`), "What does this question take for granted?").then((l) => l.some((n) => n > 0.3), () => false)));
