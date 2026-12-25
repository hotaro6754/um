import "server-only";
import { lang } from "./languages.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import type { LangCode, Word } from "./types.ts";
import { hasWord, without } from "./words.ts";

const LETTERS = /^[a-z][a-z' -]{1,38}$/i;
/** Asked together with everything else, so looking costs nothing extra. */
export const mixedIn = (code: LangCode) =>
  `Does the student's answer contain a ${lang(code).english} word that was written down in English letters, such as a ${lang(code).english} verb or adverb in the middle of an English sentence? Broken English, names of people, places, foods and technical words do not count.`;

/**
 * Speech to text sometimes writes their own language in English letters: "the body veganga fights".
 * Finds those words and the English for each. A word only counts if it was really said and a second look agrees.
 */
export async function lettersIn(text: string, code: LangCode): Promise<{ words: Word[]; english: string }> {
  const own = lang(code).english;
  const out = await structured<{ words: Word[] }>(
    `A student is practising in English only. Some ${own} words may have slipped in, written in English letters. List only those ${own} words, at most 4.
- own: copied exactly from what they said, 1 to 3 words.
- en: the everyday English for it, 1 to 4 words, in the form that fits right there in their sentence.
Leave out every English word, also broken or misspelled ones, and names of people, places and foods. If there is none, write one item with "none" in both.`,
    { "What the student said": text }, "words",
    { type: "object", additionalProperties: false, required: ["words"], properties: { words: many({ type: "object", additionalProperties: false, required: ["own", "en"], properties: { own: must(2, 40), en: must(2, 40) } }, 1, 4) } }, 500);
  const list = out.words.map((w) => ({ own: w.own.trim(), en: w.en.trim() }))
    .filter((w, i, all) => LETTERS.test(w.own) && LETTERS.test(w.en) && w.own.toLowerCase() !== w.en.toLowerCase() && hasWord(text, w.own) && all.findIndex((x) => x.own === w.own) === i);
  if (!list.length) return { words: [], english: text };
  const p = await judge(`Student's spoken answer: ${text}`, Object.fromEntries(list.map((w, i) => [`w${i}`, `Is "${w.own}" in this answer a ${own} word that means "${w.en}", and not an English word or a name?`])));
  const words = list.filter((_, i) => p[`w${i}`] >= 0.5);
  return { words, english: without(text, words.map((w) => w.own)) };
}
