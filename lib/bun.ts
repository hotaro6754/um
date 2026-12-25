import "server-only";
import { theirs } from "./ground.ts";
import { style } from "./languages.ts";
import { unused } from "./fresh.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import type { LangCode, Part, Review } from "./types.ts";
import { hasWord } from "./words.ts";

/** He asks at least this many times. One question is not a conversation. */
const LEAST = 3;

type Said = { who: "you" | "bun"; text: string }[];
const str = { type: "string" }, list = (items: object) => ({ type: "array", items });
const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

const BUN = `You are Bun, a curious friend. You know nothing about this subject, whatever it is. You only know what your friend has told you in this conversation. You are warm, simple and honest about being lost. You talk straight to them. Only things your friend did or said are "you". Never call them "they", "he" or "she", and talk about the subject itself plainly. You talk like a close friend of the same age, with the informal "you" (నువ్వు, तुम, நீ, ನೀನು, നീ, तू, ତୁମେ). Use "you" only for what they did or said. In a line about the subject itself, leave it out: "Why did it need less water in the second year?" Never call them brother, sister, uncle, sir or madam in any language, and never start with "hey", "arey" or "ayyo", even if they do. You never teach, never praise, never use a technical word they have not explained.
Your friend speaks an Indian language mixed with English, and their words come from speech recognition, so an odd word is probably a mishearing. You never mind accent, grammar, language or speed.`;
const talk = (turns: Said) => turns.map((t) => `${t.who === "you" ? "Friend" : "Bun"}: ${t.text}`).join("\n");
const PARTS = `"parts": the separate ideas in your friend's whole explanation, 2 to 6, in the order they came. idea: 2 to 6 words. how: "clear" if a person who knows nothing would now understand it, "thin" if it was only named or had no how or why, "lost" if it could not be followed. Count what they added later when you asked. why: what made it clear, or exactly what is missing, at most 14 words, said to your friend as "you", never "friend said".`;
const partsOf = many(obj({ idea: must(), how: { type: "string", enum: ["clear", "thin", "lost"] }, why: must() }));
const tidy = (l: Part[]) => l.map((p) => ({ idea: p.idea.trim().slice(0, 70), how: p.how, why: p.why.trim().slice(0, 160) })).filter((p) => p.idea).slice(0, 6);

/** "So the light bends. But why?" becomes "But why?", so two questions are compared and not two whole lines. */
const onlyAsk = (line: string) => line.match(/[^.!?।]+[?？]\s*$/)?.[0].trim() ?? line;

/** Bun takes the explanation apart, says what he got, and asks about the hole that matters most. */
export async function listen(c: { lang: LangCode; title?: string; turns: Said; not: string[]; most: number }) {
  const asked = c.turns.filter((t) => t.who === "bun").map((t) => onlyAsk(t.text)), last = c.turns.at(-1)!.text;
  const r = await structured<{ title: string; main: string; parts: Part[]; got: string; done: boolean; ask: string; spare: string; word: string }>(
    `${BUN}

${c.title ? `The topic: ${c.title}. ` : ""}Read the whole conversation and answer your friend. Put real content in every field.
- title: the topic in 1 to 4 plain words.
- main: the one thing your friend is mainly trying to make you understand, one sentence. Everything you ask must help with this, never a side detail.
- ${PARTS}
- got: the newest thing you understood from their last message, close to their own words, one sentence of at most 16 words. Add nothing they did not say. "" if you understood nothing new.
- done: true only if every important part is clear and you have nothing real left to ask.
- ask: the one question whose answer would help you understand the main thing most, one sentence, at most 18 words. Look for the missing link in their story: a cause that was not explained, a step that was skipped, a word a beginner would not know, or something that seems not to fit. Name the exact thing they said. If only a small side part is unclear, ask a deeper "how" about the main thing instead. Never ask for amounts, dates, names or other small facts. ${asked.length ? `You already asked: ${asked.map((a) => `"${a}"`).join(" ")} Never ask any of these again, not even in other words. If they could not answer one, leave it and move on.` : ""}
- spare: a different question about a different part, same rules.
- word: if your question asks what one word or name means, that exact word as they said it. Otherwise "".${c.not.length ? ` These words were misheard, so never use or ask about them: ${c.not.join(", ")}.` : ""}
Language of got, ask, spare, idea and why: ${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "bun",
    obj({ title: must(), main: must(10), parts: partsOf, got: str, done: { type: "boolean" }, ask: must(8), spare: must(8), word: str }), 2000, undefined, (o) => o.parts.length > 0);
  const got = r.got.trim().slice(0, 220), off = c.not.map((w) => w.toLowerCase());
  const over = asked.length >= c.most || (r.done && asked.length >= LEAST);
  const [ask, sure] = await Promise.all([over ? "" : unused([r.ask, r.spare], asked, true).then((q) => q || asked.length >= LEAST ? q : another(c, asked, tidy(r.parts))), supported(got, last, c.turns)]);
  const word = r.word.trim();
  return {
    title: r.title.trim().slice(0, 50), parts: tidy(r.parts),
    got: sure && !off.some((w) => got.toLowerCase().includes(w)) ? got : "",
    ask, word: ask === r.ask.trim() && word && word.length < 40 && hasWord(talk(c.turns), word) ? word : undefined,
  };
}

/** Both his questions were repeats and he has hardly asked anything, so he looks at the parts he did not get and tries once more. */
async function another(c: { lang: LangCode; turns: Said; not: string[] }, asked: string[], parts: Part[]): Promise<string> {
  const weak = parts.filter((p) => p.how !== "clear"), about = (weak.length ? weak : parts).map((p) => `${p.idea} (${p.why})`).join("; ");
  const r = await structured<{ questions: string[] }>(
    `${BUN}

Ask your friend something new about what they explained. Choose from these parts: ${about}.
You already asked: ${asked.map((a) => `"${a}"`).join(" ")} Stay away from all of these, also in other words.
- questions: 3 different questions, each about a different part, one sentence, at most 18 words, about how it works, why it matters or what would happen, always about a thing they said.
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "more", obj({ questions: many(must(8), 3) }), 700).catch(() => ({ questions: [] }));
  return unused(r.questions, asked, true);
}

/** He may only repeat what they really said. */
async function supported(got: string, last: string, turns: Said) {
  if (!got || last.split(/\s+/).length < 4) return false;
  const p = await judge(`A friend said: ${turns.filter((t) => t.who === "you").map((t) => t.text).join(" ").slice(-5000)}`, { got: `Is this supported by what the friend said, in any language or grammar: ${got}?` });
  return p.got >= 0.7;
}

/** Bun tells it back from the student's words alone. Anything the student never said is thrown away. */
export async function tellBack(c: { lang: LangCode; turns: Said; not: string[] }): Promise<string[]> {
  const said = c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n");
  const r = await structured<{ lines: string[] }>(
    `${BUN}

Your friend explained something to you. Tell it back to them: 3 to 6 lines, each one short sentence of at most 15 words. Cover all their main ideas, in the order that makes sense, with their reasons and examples. Use only what they said. If something was unclear, leave it out.${c.not.length ? ` Never use these misheard words: ${c.not.join(", ")}.` : ""} No ending or moral of your own. Do not say "you said".
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "back", obj({ lines: many(must(5), 2) }), 1500);
  const lines = [...new Set(r.lines.map((l) => l.trim().slice(0, 240)).filter(Boolean))].slice(0, 6);
  if (!lines.length) return [];
  const p = await judge(`A friend said: ${said.slice(-6000)}`, Object.fromEntries(lines.map((l, i) => [`l${i}`, `Is this supported by what the friend said, in any language or grammar: ${l}?`])));
  return lines.filter((_, i) => p[`l${i}`] >= 0.6);
}

/** What worked, where he got lost, and a better way to tell it. The order and content come from this explanation, never from a list of tips. */
export async function review(c: { lang: LangCode; title: string; turns: Said }): Promise<{ parts: Part[]; review: Review }> {
  const said = c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n");
  const r = await structured<{ parts: Part[]; good: Review["good"]; lost: Review["lost"]; plan: string[]; start: string }>(
    `${BUN}

The topic: ${c.title}. Now help your friend explain it better to the next person. Only talk about the explanation, not about the person. Put real content in every field.
Language of everything you write, except quotes: ${style(c.lang)}
- ${PARTS}
- good: 1 to 3 moments that made you understand. quote: 4 to 25 words copied exactly from a "Friend:" line. why: why it worked for you, at most 14 words.
- lost: 0 to 3 places where someone new would get lost. idea: which part. why: what was missing there, and what to add, at most 18 words. Empty if nothing was.
- plan: the order to tell it next time, 3 to 5 steps. Each step says the actual content from this topic, at most 14 words, like "First why the list must be sorted, then how it is cut in half". Never general advice.
- start: two or three sentences they could open with, built from their own best words and examples, easy to say aloud. Add no fact they did not say.
Remember the language: ${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "review",
    obj({ parts: partsOf, good: list(obj({ quote: must(), why: must() })), lost: list(obj({ idea: must(), why: must() })), plan: many(must(5), 2), start: must(20) }), 3000, 40_000);
  const cut = (s: string, n = 220) => s.trim().slice(0, n);
  return {
    parts: tidy(r.parts),
    review: {
      good: r.good.filter((g) => theirs(g.quote, said)).map((g) => ({ quote: cut(g.quote, 260), why: cut(g.why) })).slice(0, 3),
      lost: r.lost.map((l) => ({ idea: cut(l.idea, 80), why: cut(l.why) })).filter((l) => l.idea).slice(0, 3),
      plan: r.plan.map((p) => cut(p)).filter(Boolean).slice(0, 5), start: cut(r.start, 500),
    },
  };
}
