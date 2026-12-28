import "server-only";
import { judge } from "./sarvam.ts";
import { second } from "./second.ts";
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

const no = (): Record<string, number> => ({});
/**
 * Which questions rest on something false? "Why do astronauts float on the moon?" does, and no mistake was known yet.
 * Two wordings, because each alone also drops good ones. On 18 questions the average of both dropped 7 of 8 bad ones and no good one.
 */
export async function rotten(asks: string[]): Promise<boolean[]> {
  if (!asks.length) return [];
  const p = await judge("Questions from a friend who listens to an explanation.", Object.fromEntries(asks.flatMap((x, i) => [
    [`g${i}`, `Does this question take for granted something that is factually wrong: ${x}`],
    [`r${i}`, `Is there a false belief inside this question, one that a teacher would have to correct before answering: ${x}`],
  ]))).catch(no);
  return asks.map((_, i) => ((p[`g${i}`] ?? 0) + (p[`r${i}`] ?? 0)) / 2 >= 0.75);
}

/**
 * Which ideas are false as they stand? Prism alone also calls true ones false ("Moon pulls water toward it"), so it only points,
 * and the outside model decides. It had 22 of 22 right in three languages. Without its answer nothing is called false.
 */
export async function untrue(ideas: string[], subject: string, said: string): Promise<boolean[]> {
  const none = ideas.map(() => false);
  if (!ideas.length) return none;
  const p = await judge(`Subject: ${subject}.\nThe student said: ${said.slice(-8000)}`, Object.fromEntries(ideas.map((x, i) => [`w${i}`, `Is this factually wrong as a school textbook would see it: ${x}`]))).catch(no);
  const odd = ideas.filter((_, i) => (p[`w${i}`] ?? 0) >= 0.65), r = await second(subject, "", said, odd.map((x) => ({ said: x, meaning: x }))).catch(() => null);
  return ideas.map((x) => r?.[odd.indexOf(x)]?.student === "wrong");
}
