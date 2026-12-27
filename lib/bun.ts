import "server-only";
import { alike, marked, onward, theirs } from "./ground.ts";
import { style } from "./languages.ts";
import { repeats, unused } from "./fresh.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import { single } from "./topic.ts";
import type { LangCode, Part, Review } from "./types.ts";
import { hasWord } from "./words.ts";

/** He asks at least this many times. One question is not a conversation. */
const LEAST = 3;

/** "You" between close friends. Without this he sometimes turns formal. */
const YOU: Partial<Record<LangCode, string>> = { te: "నువ్వు", hi: "तुम", ta: "நீ", kn: "ನೀನು", ml: "നീ", mr: "तू", or: "ତୁମେ" };

type Ask = { part: string; ask: string; word: string };
type Said = { who: "you" | "bun"; text: string }[];
const str = { type: "string", maxLength: 400 }, list = (items: object, most = 4) => ({ type: "array", maxItems: most, items });
const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

const ASK = obj({ part: must(), ask: must(8), word: str });

const BUN = `You are Bun, a curious friend. You know nothing about this subject, whatever it is. You only know what your friend has told you in this conversation. You are warm, simple and honest about being lost. You talk straight to them. Only things your friend did or said are "you". Never call them "they", "he" or "she", and talk about the subject itself plainly. You talk like a close friend of the same age, with the informal "you" (నువ్వు, तुम, நீ, ನೀನು, നീ, तू, ତୁମେ). Use "you" only for what they did or said. In a line about the subject itself, leave it out. Never call them brother, sister, uncle, sir or madam in any language, and never start with "hey", "arey" or "ayyo", even if they do. You never teach, never praise, never use a technical word they have not explained.
Your friend speaks an Indian language mixed with English, and their words come from speech recognition, so an odd word is probably a mishearing. You never mind accent, grammar, language or speed.`;
const talk = (turns: Said) => turns.map((t) => `${t.who === "you" ? "Friend" : "Bun"}: ${t.text}`).join("\n");
const PARTS = `"parts": the separate ideas in your friend's whole explanation, 2 to 6, in the order they came. idea: 2 to 6 words. how: "clear" if a person who knows nothing would now understand it, "thin" if it was only named or had no how or why, "lost" if it could not be followed. Count what they added later when you asked. A story or example of their own belongs to the idea it shows, it is never a part. An opening like "I will tell you about this" is not a part. why: what made it clear, or exactly what is missing, at most 14 words, said to your friend as "you", never "friend said".`;
const partsOf = many(obj({ idea: must(), how: { type: "string", enum: ["clear", "thin", "lost"] }, why: must() }), 1, 6);
const tidy = (l: Part[]) => l.map((p) => ({ idea: p.idea.trim().slice(0, 70), how: p.how, why: p.why.trim().slice(0, 160) })).filter((p) => p.idea).slice(0, 6);

/** "So the light bends. But why?" becomes "But why?", so two questions are compared and not two whole lines. */
const onlyAsk = (line: string) => line.match(/[^.!?।]+[?？]\s*$/)?.[0].trim() ?? line;

/** The idea a question belongs to, if it belongs to one. */
const closest = (part: string, ideas: string[]) => ideas.map((x) => ({ x, n: alike(x, part) })).filter((y) => y.n >= 0.5).sort((a, b) => b.n - a.n)[0]?.x;

/**
 * Bun takes the explanation apart, says what he got, and asks about the hole that matters most.
 * The model offers three questions. A second check and code decide which one is asked, if any.
 */
export async function listen(c: { lang: LangCode; title?: string; turns: Said; not: string[]; most: number; left?: string[]; had?: Part[] }) {
  const asked = c.turns.filter((t) => t.who === "bun").map((t) => onlyAsk(t.text)), last = c.turns.at(-1)!.text;
  const list1 = c.left?.length ? `this list of things they said at the start, which you have not asked about yet: ${c.left.map((x) => `"${x}"`).join(", ")}` : c.left ? "their FIRST message" : '"first"';
  const r = await structured<{ title: string; main: string; parts: Part[]; got: string; first?: string[]; gap: Ask; follow: Ask; other: Ask }>(
    `${BUN}

${c.title ? `The topic: ${c.title}. ` : ""}Read the whole conversation and answer your friend. Put real content in every field.
- title: the topic in 1 to 4 plain words.
- main: the one thing your friend is mainly trying to make you understand, one sentence. Everything you ask must help with this, never a side detail.
- ${PARTS}${c.had?.length ? ` You already split it into these: ${c.had.map((x) => `"${x.idea}"`).join(", ")}. Keep them all, with exactly these names and in this order. Add one only if their newest message brought a really new idea.` : ""}
- got: the newest thing you understood from their last message, close to their own words, one sentence of at most 16 words. Add nothing they did not say. "" if you understood nothing new.
${c.left ? "" : `- first: every separate idea in your friend's FIRST message, 2 to 7, in 2 to 6 words each, also the ones said in a single short sentence. An opening like "I will tell you about this" is not an idea.
`}- gap, follow, other: 3 different questions you could ask now. In each, part: the idea it is about, copied exactly from where you found it. ask: one sentence, at most 18 words, whose answer would help you understand the main thing.
  gap: about the idea in ${list1} that matters most for the main thing and was not explained.
  follow: about their newest message, something in it that you still do not get.
  other: about a different idea in ${list1}.
  Look for a cause that was not explained, a step that was skipped, a word a beginner would not know, or something that seems not to fit. Ask about the subject itself, never about how your friend explained it, their class, notes or teacher, never why they said something, never whether they said it, and never dig into a thing they said they do not know. Name the exact thing they said, and ask it straight out, never "can you tell me" or "did you explain". If everything is clear, ask a deeper "how" or "what if" about the main thing. Never ask for amounts, dates, names, formulas or other small facts, never about their own example, and never ask for something they have already told you. ${asked.length ? `You already asked: ${asked.map((a) => `"${a}"`).join(" ")} Stay away from all of these, also in other words.` : ""} word: if the question asks what one word or name means, that exact word as they said it. Otherwise "".${c.not.length ? ` These words were misheard, so never use or ask about them: ${c.not.join(", ")}.` : ""}
Language of got, ask, idea and why: ${style(c.lang)}${YOU[c.lang] ? ` Always say "you" the way close friends do: ${YOU[c.lang]}.` : ""}`, { "The whole conversation": talk(c.turns) }, "bun",
    obj({ title: must(), main: must(10), parts: partsOf, got: str, ...(c.left ? {} : { first: many(must(), 1, 7) }), gap: ASK, follow: ASK, other: ASK }), 2200, undefined, (o) => o.parts.length > 0);
  const left = (c.left ?? r.first ?? []).map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 7);
  const got = r.got.trim().slice(0, 220), off = c.not.map((w) => w.toLowerCase()), drafts = tidy(r.parts);
  // He opens with the biggest gap, follows up on the first answer once, and then goes back to what is still open.
  const asks = (asked.length === 1 ? [r.follow, r.gap, r.other] : [r.gap, r.other, r.follow]).map((x) => ({ ...x, ask: marked(single(x.ask)).slice(0, 300) })).filter((x) => /[?？]$/.test(x.ask) && x.ask.split(/\s+/).length <= 24);
  const [p, same] = await Promise.all([
    judge(`A conversation between a friend, who explains ${r.main}, and Bun, who listens.\n${talk(c.turns).slice(-14_000)}`, {
      ...(last.split(/\s+/).length > 3 && got ? { got: `Is this supported by what the friend said, in any language or grammar: ${got}?` } : {}),
      ...Object.fromEntries(drafts.map((d, i) => [`p${i}`, `Did the friend explain how or why about "${d.idea}", and not only name it or state it?`])),
      ...Object.fromEntries(asks.flatMap((x, i) => [
        [`a${i}`, `Has Bun already asked about this same thing, or has the friend already answered it: ${x.ask}`],
        [`d${i}`, `Did the friend already say that they do not know this: ${x.ask}`],
        [`e${i}`, `Does this ask about one person's own case, or for an exact number or formula, instead of how the idea works in general: ${x.ask}`],
        [`f${i}`, `Does this only ask whether the friend said, explained or did something, and not about the subject itself: ${x.ask}`],
        [`m${i}`, `Would the answer to this question help someone understand ${r.main} Question: ${x.ask}`],
      ])),
    }).catch((): Record<string, number> => ({})),
    repeats(asks.map((x) => x.ask), asked).catch(() => asks.map(() => false)),
  ]);
  // Naming a thing is not explaining it, so "clear" needs a reason that was really given.
  const parts = onward(c.had ?? [], drafts.map((d, i) => (d.how === "clear" && (p[`p${i}`] ?? 1) < 0.5 ? { ...d, how: "thin" as const } : d)));
  // A question has to be new and to the point. The best one is about something from the start that he never asked about, that he did not get, and that matters.
  const weak = parts.filter((x) => x.how !== "clear"), no = (k: string, i: number) => (p[`${k}${i}`] ?? 0) < 0.5;
  const rated = asks.map((x, i) => {
    const idea = closest(x.part, left), open = !!idea, hole = weak.some((w) => alike(w.idea, x.part) >= 0.5), m = p[`m${i}`] ?? 0.7;
    return { ...x, idea, open, fair: !same[i] && no("d", i) && no("f", i), score: m + (open ? 0.4 : 0) + (hole ? 0.2 : 0) - (p[`a${i}`] ?? 0) / 2, ok: !same[i] && no("a", i) && no("d", i) && no("f", i) && (p[`e${i}`] ?? 0) < 0.45 && m >= 0.4 };
  }).sort((x, y) => y.score - x.score), good = rated.filter((x) => x.ok);
  // His second question may follow up on the first answer. After that he only goes back to what they told him first, so he cannot run after one thread and forget the rest.
  const pick = asked.length > 1 && left.length ? good.find((x) => x.open) : good[0];
  // He stops when he has asked enough and it is all clear, or when anything more would be a repeat.
  const over = asked.length >= c.most || (asked.length >= LEAST && !weak.length) || (!pick && !weak.length && asked.length >= LEAST - 1);
  let next: { ask: string; word: string; idea?: string } | null | undefined = over ? null : pick ?? (await another(c, asked, parts, left));
  // Nobody explains a whole topic to a friend who then asks nothing.
  if (!over && !next?.ask && asked.length < LEAST) next = rated.find((x) => x.fair);
  const ask = next?.ask ?? "", word = (ask && pick?.word.trim()) || "";
  return {
    title: r.title.trim().slice(0, 50), parts,
    got: (p.got ?? 0) >= 0.7 && !off.some((w) => got.toLowerCase().includes(w)) ? got : "",
    // What he has still not asked about. The app hands this back next time, so he never has to remember it.
    left: left.filter((x) => x !== (next?.idea ?? null)),
    ask, word: word && word.length < 40 && hasWord(talk(c.turns), word) ? word : undefined,
  };
}

/** All his questions were repeats and he has hardly asked anything, so he looks at the parts he did not get and tries once more. */
async function another(c: { lang: LangCode; turns: Said; not: string[] }, asked: string[], parts: Part[], left: string[]): Promise<{ ask: string; word: string; idea?: string }> {
  const weak = parts.filter((p) => p.how !== "clear"), about = left.length ? left : (weak.length ? weak : parts).map((p) => p.idea);
  const r = await structured<{ questions: { part: string; ask: string }[] }>(
    `${BUN}

Ask your friend something new about what they explained. You have not asked about these yet: ${about.map((x) => `"${x}"`).join(", ")}. Leave out what they said they do not know, and their own example.
You already asked: ${asked.map((a) => `"${a}"`).join(" ")} Stay away from all of these, also in other words.
- questions: 3 different questions. part: the thing it is about, copied exactly from the list. ask: one sentence, at most 18 words, about how it works, why it matters or what would happen.
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "more", obj({ questions: many(obj({ part: must(), ask: must(8) }), 1, 3) }), 700).catch(() => ({ questions: [] }));
  const all = r.questions.map((q) => ({ part: q.part, ask: marked(single(q.ask)).slice(0, 300) }));
  // These have to pass too: about what the friend really said, and not answered yet.
  const p = await judge(`A friend explains something to Bun.\n${talk(c.turns).slice(-14_000)}`, Object.fromEntries(all.flatMap((q, i) => [
    [`s${i}`, `Is this question about something the friend talked about: ${q.ask}`],
    [`a${i}`, `Has Bun already asked about this same thing, or has the friend already answered it: ${q.ask}`],
  ]))).catch((): Record<string, number> => ({}));
  const list = all.filter((_, i) => (p[`s${i}`] ?? 1) >= 0.5 && (p[`a${i}`] ?? 0) < 0.5), ask = await unused(list.map((q) => q.ask), asked, true);
  return { ask, word: "", idea: closest(list.find((q) => q.ask.trim().slice(0, 300) === ask)?.part ?? "", left) };
}

/** Bun tells it back from the student's words alone. Anything the student never said is thrown away. */
export async function tellBack(c: { lang: LangCode; turns: Said; not: string[] }): Promise<string[]> {
  const said = c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n");
  const r = await structured<{ lines: string[] }>(
    `${BUN}

Your friend explained something to you. Tell it back to them: 3 to 6 lines, each one short sentence of at most 15 words. Cover all their main ideas, in the order that makes sense, with their reasons and examples. Use only what they said. If something was unclear, leave it out.${c.not.length ? ` Never use these misheard words: ${c.not.join(", ")}.` : ""} No ending or moral of your own. Never a question. Do not say "you said".
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "back", obj({ lines: many(must(5), 2, 6) }), 1500);
  const lines = [...new Set(r.lines.map((l) => l.trim().slice(0, 240)).filter((l) => l && !/[?？]$/.test(l)))].slice(0, 6); // his own question is not something they said
  if (!lines.length) return [];
  const p = await judge(`A friend said: ${said.slice(-14_000)}`, Object.fromEntries(lines.map((l, i) => [`l${i}`, `Is this supported by what the friend said, in any language or grammar: ${l}?`])));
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
- plan: the order to tell it next time, 3 to 5 steps. Each step says the actual content from this topic, at most 14 words, in the form "First why this must happen, then how that follows", with the real names from this topic in place of "this" and "that". Never general advice.
- start: two or three sentences they could open with, built from their own best words and examples, easy to say aloud. Add no fact they did not say.
Remember the language: ${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "review",
    obj({ parts: partsOf, good: list(obj({ quote: must(), why: must() })), lost: list(obj({ idea: must(), why: must() })), plan: many(must(5), 2, 5), start: must(20) }), 3000, 40_000);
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
