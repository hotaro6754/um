import type { LangCode } from "./types.ts";

const INDIC = /[\u0900-\u0D7F]/, LATIN = /[a-z]/i;
/** The small words that make English English. "Full table scan" has none, and people say that in the middle of Hindi. */
const SMALL = /^(?:i|you|he|she|it|we|they|my|your|his|her|its|our|their|this|that|these|those|the|a|an|is|are|was|were|am|be|do|does|did|don['’]?t|not|has|have|had|can|will|would|because|so|when|if|then|and|but|or|of|to|in|on|for|from|with|at|by|as|what|why|how|which|there)$/i;

/**
 * Which language did they just speak? Saaras writes each word in the letters of its own language, so the words tell.
 * It hears English just as well with another language picked: 10 clips gave the same words as letting it guess, and in
 * loud noise the guess turned a Hindi answer into Bengali once and into English once. So it is told what they picked,
 * and only the reply follows what was said. When it could be either, he stays in the language they were in.
 */
export function spoken(text: string, picked: LangCode, was: LangCode): LangCode {
  if (picked === "en") return "en";
  const words = text.split(/[^\p{L}\p{M}\p{N}'’]+/u).filter(Boolean), own = words.filter((w) => INDIC.test(w)).length;
  if (own > 1 || own > words.length / 5) return picked;
  if (own) return was;
  const english = words.filter((w) => LATIN.test(w));
  return english.length > 2 && english.some((w) => SMALL.test(w)) ? "en" : was;
}

/** Is this line in the language it will be read out in? After a switch the model now and then writes in the one they just left. */
export const inTongue = (line: string, lang: LangCode) => INDIC.test(line) === (lang !== "en");

type Picked = { lang: LangCode; spoke?: LangCode };
/** The language to listen for. In a talk that went on in English, that is still the one they picked. */
export const homeOf = (now: LangCode, p: Picked): LangCode => (now === "en" ? p.lang : now);
/** Where a new talk starts: in English if that is what they spoke last. */
export const startIn = (p: Picked): LangCode => (p.spoke === "en" ? "en" : p.lang);
