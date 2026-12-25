import "server-only";
import { onWrong, pageOf, theirs } from "./ground.ts";
import { style } from "./languages.ts";
import { unused } from "./fresh.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import { cap, LEVEL, moves } from "./topic.ts";
import type { Act, Claim, Depth, LangCode, Mark, Result, Topic, Turn } from "./types.ts";

export type Page = { page: number; text: string };
type Case = { lang: LangCode; title: string; field: string; told: string; map: Topic[]; turns: Turn[]; most: number; pages: Page[] };

const str = { type: "string" }, list = (items: object) => ({ type: "array", items });
const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

/** What every prompt starts with. It is the same for biology, law, poetry or databases. */
const WHO = (c: { field: string }) => `You are a fair but demanding oral examiner in ${c.field || "the student's subject"}. You find out whether a student really understands what they say. If an idea is only in their document and they have not said it, call it "your notes" or "your report", never "you said". You never teach during the viva, never praise, never give away the answer to your own question.
The student speaks an Indian language mixed with English. Their words come from speech recognition, so a strange word is probably a mishearing, not a mistake. Never judge accent, grammar, language or speed.`;

const talk = (turns: Turn[]) => turns.map((t, i) => `Q${i + 1} (${t.topic}): ${t.question}${t.answer !== undefined ? `\nStudent: ${t.answer || "(said nothing)"}` : ""}`).join("\n");
const sheets = (pages: Page[]) => pages.map((p) => `[page ${p.page}] ${p.text.slice(0, 1500)}`).join("\n");

/** Read first, ask later: what is this student talking about, and what did they actually say? */
export async function open(c: { lang: LangCode; told: string }): Promise<{ title: string; field: string; map: Topic[]; heard: string[]; question: string; topic: string }> {
  const r = await structured<{ title: string; field: string; heard: { quote: string; idea: string }[]; topics: { name: string; mentioned: boolean }[]; first_topic: string; question: string }>(
    `${WHO({ field: "" })}

Before the viva you read everything the student has already said or brought, and prepare. Put real content in every field.

1. title: the topic in 1 to 4 plain words. field: the subject it belongs to, like agriculture, history, physics, law, cooking, computer science.
2. heard: the 2 to 4 main ideas the student gave. quote: 3 to 14 words copied exactly from the text. idea: what they mean by it, one short, full sentence about the subject itself, like "Two programs wait for each other, so both stop." Never "you said", "you think" or "they". ${style(c.lang)}
3. topics: 4 to 6 parts of this topic to examine, 1 to 4 plain English words each, most important first. Take most from what the student said or brought. mentioned: true only if they already talked about it. You may add 1 or 2 important ones they left out.
4. question: your first question, about something they said or brought. Start from their own idea and ask how or why. One sentence, at most 22 words, spoken to them as "you". Do not ask for a definition they already gave. first_topic: the exact name of the topic it is about.
Language of question and idea: ${style(c.lang)}`, { "What the student already said or brought": c.told.slice(0, 14_000) }, "ingest",
    obj({ title: must(), field: must(), heard: many(obj({ quote: must(), idea: must(5) })), topics: many(obj({ name: must(), mentioned: { type: "boolean" } }), 3), first_topic: must(), question: must(10) }), 2500, undefined, (o) => o.topics.length > 1 && o.question.trim().length > 8);
  const map: Topic[] = [];
  for (const t of r.topics) if (t.name.trim() && !map.some((m) => m.name.toLowerCase() === t.name.trim().toLowerCase())) map.push({ name: t.name.trim().slice(0, 50), depth: t.mentioned ? 1 : 0 });
  const topic = map.find((m) => m.name.toLowerCase() === r.first_topic.trim().toLowerCase())?.name ?? map[0]?.name ?? r.title;
  return {
    title: r.title.trim().slice(0, 60), field: r.field.trim().slice(0, 40), map: map.slice(0, 6), topic, question: r.question.trim().slice(0, 300),
    heard: r.heard.filter((h) => theirs(h.quote, c.told)).map((h) => h.idea.trim().slice(0, 200)).filter(Boolean).slice(0, 4),
  };
}

const KIND: Record<Act, string> = {
  open: "open the topic",
  probe: "ask how or why about something specific they just said",
  challenge: "push on one claim they made: a limit, an exception, or an opposite case",
  transfer: "describe one small, new, real situation in a few words, with a person or a place in it, that needs this idea, and ask what would happen there or what they would do",
  clarify: "ask the same idea in a much simpler, everyday way",
  advance: "move to a different topic",
  revisit: "go back to an earlier weak topic from a new angle",
};

/** One step of the viva: understand the last answer, answer them if they asked something, then ask the next thing. */
export async function next(c: Case): Promise<{ claims: Claim[]; map: Topic[]; turn: Turn }> {
  const last = c.turns.at(-1)!;
  const { claims, depth, asked } = await understand(c, last);
  const map = c.map.map((t) => (t.name === last.topic ? { ...t, depth: Math.max(t.depth, depth) as Depth } : t));
  const turns = [...c.turns.slice(0, -1), { ...last, claims }];
  const plan = moves(turns, map, c.most);
  const r = await structured<{ reply: string; act: Act; topic: string; basis: Turn["basis"]; page: number; question: string; spare: string }>(
    `${WHO(c)}

Topic of the viva: ${c.title}. Topics: ${map.map((t) => `${t.name} (${LEVEL[t.depth].toLowerCase()})`).join("; ")}.
${claims.length ? `Your private notes on the last answer: ${claims.map((x) => `"${x.said}" is ${x.ok}${x.ok === "wrong" ? ` (${x.why})` : ""}`).join("; ")}.` : ""}

Take the next step of the viva. Put real content in every field.
- reply: ${asked ? `the student asked you something in the last answer (${asked}). Really answer it, with the fact and the reason, in one or two short sentences, the way a good teacher would. If they asked how much, how long or how many, give a usual number and say it is rough. If it depends, say on what and give one example. Never send the question back to them, not here and not as your next question, and never comment on whether they were right.` : `write "" because the student asked you nothing.`}
- act: one of ${plan.may.map((a) => `"${a}" (${KIND[a]})`).join(", ")}. ${plan.note}
- topic: the exact name of a topic from the list, or a new one of 1 to 4 plain English words if they brought up something important that is not there.
- question: one question, one sentence, at most 24 words, spoken to them as "you". Unless you move to a new topic, start from something they said in the last answer, using their own words for it. It must need thinking, not a definition. Never repeat or reword an earlier question. Do not give away the answer or say that they were wrong.${asked ? " Your reply is your knowledge, not theirs: do not ask about it and do not say they said it. Go on from what they said themselves." : ""} End with a question mark.
- spare: a different question on a different part of the topic, same rules, in case the first is too close to an earlier one.
- basis: "said" if it comes from their words, "document" if it comes from a page above, "subject" if it comes from general knowledge of the subject. page: that page number, or 0.
Language of reply, question and spare: ${style(c.lang)}`,
    { "What the student told others before the viva": c.told.slice(0, 5000), "Pages of their document that fit the last answer": sheets(c.pages), "The viva so far": talk(turns) }, "next",
    obj({ reply: asked ? must(15) : str, act: { type: "string", enum: plan.may }, topic: must(), question: must(10), spare: must(10), basis: { type: "string", enum: ["said", "document", "subject"] }, page: { type: "integer" } }), 1600, undefined, (o) => o.question.trim().length > 8);
  const question = await unused([r.question, r.spare], [...c.turns.map((t) => t.question), ...(asked ? [asked, r.reply] : [])]);
  const topic = map.find((t) => t.name.toLowerCase() === r.topic.trim().toLowerCase())?.name ?? (r.topic.trim().slice(0, 50) || last.topic);
  const page = r.basis === "document" && c.pages.some((p) => p.page === r.page) ? r.page : undefined;
  return {
    claims, map: map.some((t) => t.name === topic) ? map : [...map, { name: topic, depth: 0 }],
    turn: { act: r.act, topic, question, basis: r.basis === "document" && !page ? "subject" : r.basis, ...(page && { page }), ...(asked && r.reply.trim() && { reply: r.reply.trim().slice(0, 360) }) },
  };
}

/** What did they claim, is it right, and how deep did it go? A "wrong" needs a second opinion before anyone acts on it. */
async function understand(c: Case, last: Turn): Promise<{ claims: Claim[]; depth: number; asked: string }> {
  const said = last.answer ?? "";
  if (said.trim().split(/\s+/).length < 3) return { claims: [], depth: 0, asked: "" };
  const r = await structured<{ gist: string; claims: { said: string; meaning: string; ok: Claim["ok"]; why: string }[]; depth: number; asked: string }>(
    `${WHO(c)}

Topic: ${c.title}. You asked about "${last.topic}": ${last.question}
Read the student's answer and take notes.
- gist: what they said, one plain English sentence.
- claims: up to 4 separate things they stated about the subject. A question, "I don't know" or small talk is not a claim. Never the same claim twice. said: 3 to 14 words copied exactly from the answer. meaning: the claim as one plain English sentence. ok: "right", "wrong" or "unsure". Simplified but basically true is "right". Use "wrong" only for a clear factual mistake. Their own experience or opinion is "right". If you do not know, "unsure". why: at most 12 words in English.
- depth: 0 no real answer; 1 only named things; 2 explained how or why in their own words; 3 used it on a real case or example; 4 held up against a challenge with a reason.
- asked: did the student ask YOU something they want to know, in any language, like "what happens to the data then, sir?" or "can you tell me why?" Write that question in English. A tag like "no?", "right?", "kadha?" or "na?" is not a question. If they asked nothing, write "none".`, { "Pages of their document": sheets(c.pages), "The student's answer": said }, "answer",
    obj({ gist: must(8), claims: list(obj({ said: must(), meaning: must(), ok: { type: "string", enum: ["right", "wrong", "unsure"] }, why: str })), depth: { type: "integer" }, asked: must(4) }), 1500);
  // What they asked is not something they claimed.
  const stated = said.split(/(?<=[.!?।])\s+/).filter((x) => !/[?？]\s*$/.test(x)).join(" ");
  const claims = r.claims.filter((x, i, all) => theirs(x.said, stated) && !all.slice(0, i).some((y) => theirs(x.said, y.said) || theirs(y.said, x.said))).slice(0, 4);
  const bad = claims.filter((x) => x.ok === "wrong");
  const sure = bad.length ? await judge(`Subject: ${c.field}. ${c.pages.length ? `Reference pages:\n${sheets(c.pages).slice(0, 5000)}` : ""}`,
    Object.fromEntries(bad.map((x, i) => [`w${i}`, `Is this statement factually wrong: ${x.meaning}`]))).catch(() => ({} as Record<string, number>)) : {};
  return {
    claims: claims.map((x) => ({ said: x.said.trim(), ok: x.ok === "wrong" && !((sure[`w${bad.indexOf(x)}`] ?? 0) >= 0.7) ? "unsure" : x.ok, why: x.why.trim().slice(0, 140) })),
    depth: Math.max(0, Math.min(4, r.depth)), asked: /\w/.test(r.asked) && !/^(no|none|n\/a)\b/i.test(r.asked.trim()) ? r.asked.trim().slice(0, 200) : "",
  };
}

/** What they showed, each time with their own words as the proof. A quote they never said is thrown away, and so is the level that rested on it. */
export async function finish(c: Case): Promise<{ result: Result; claims?: Claim[] }> {
  const last = c.turns.at(-1);
  const end = last?.answer && !last.claims ? await understand(c, last) : undefined, read = end?.claims;
  const turns = read ? [...c.turns.slice(0, -1), { ...last!, claims: read }] : c.turns;
  const done = turns.filter((t) => t.answer), mine = done.map((t) => t.answer).join("\n");
  const wrong = done.flatMap((t) => t.claims ?? []).filter((x) => x.ok === "wrong");
  const seen = [...new Set(done.map((t) => t.topic))];
  const r = await structured<{ marks: { name: string; level: number; why: string; quote: string }[]; good: { quote: string; why: string }[]; missing: string[]; plan: string[]; next: string; talk: string }>(
    `${WHO(c)}

The viva on ${c.title} is over. Tell the student what they showed and how to get better. Speak to them as "you" in every field, like "You explained why, but not how". Never "they" or "the student". Be kind and plain. Now you may explain. Put real content in every field.
Language of everything you write, except quotes and topic names: ${style(c.lang)}
${wrong.length ? `Checked and wrong: ${wrong.map((x) => `"${x.said}" (${x.why})`).join("; ")}.` : "Nothing was found to be wrong. Do not call anything wrong."}

- marks: one for each of these topics: ${seen.join("; ")}. level: 0 no real answer, 1 named it, 2 explained how or why, 3 used it on a real case, 4 held up when challenged. quote: their best words on it, 4 to 25 words copied exactly from a "Student:" line in the viva, or "" for level 0. why: what is missing for the next level, or what made it strong, at most 16 words.
- good: 1 to 3 things they explained well, never one that was checked and wrong. quote: copied exactly from the viva. why: what was good about it, at most 14 words.
- missing: 1 to 4 specific facts, causes or examples that were wrong or left out. Say the right idea in one short sentence each.
- plan: a better way to tell this, 3 to 5 steps in order. Each step names the actual content to say from this topic, at most 14 words. Never general advice like "speak clearly".
- talk: one sentence on how it was to follow: order, examples, unexplained words. Never accent, grammar, language or speed.
- next: one harder question for next time, at most 22 words.
Remember the language: ${style(c.lang)}`, { "What they told others before": c.told.slice(0, 4000), "The viva": talk(done) }, "result",
    obj({ marks: many(obj({ name: must(), level: { type: "integer" }, why: must(), quote: str })), good: list(obj({ quote: must(), why: must() })), missing: list(must(5)), plan: many(must(5), 2), next: must(10), talk: must(5) }), 3500, 45_000);
  // The notes he took after each answer count too, so one hasty mark at the end cannot wipe out a good answer.
  const noted = (name: string) => Math.max(c.map.find((t) => t.name === name)?.depth ?? 0, last?.topic === name ? end?.depth ?? 0 : 0);
  const marks: Mark[] = seen.map((name) => {
    const m = r.marks.find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
    const quote = m && theirs(m.quote, mine) && !onWrong(m.quote, wrong) ? m.quote.trim().slice(0, 260) : done.filter((t) => t.topic === name).flatMap((t) => t.claims ?? []).find((x) => x.ok !== "wrong")?.said ?? "";
    return { name, level: cap(Math.max(m?.level ?? 0, noted(name)), name, turns, quote), why: (m?.why ?? "").trim().slice(0, 200), quote };
  });
  // What he teaches at the end has to be true as well.
  const teach = r.missing.map((x) => x.trim().slice(0, 260)).filter(Boolean).slice(0, 5);
  const p = teach.length ? await judge(`Subject: ${c.field}. ${c.pages.length ? `Reference pages:\n${sheets(c.pages).slice(0, 5000)}` : ""}`, Object.fromEntries(teach.map((x, i) => [`t${i}`, `Is this statement factually correct: ${x}`]))).catch(() => null) : null;
  const tidy = (l: string[], n: number) => l.map((x) => x.trim().slice(0, 260)).filter(Boolean).slice(0, n);
  return {
    claims: read,
    result: {
      marks, good: r.good.filter((g) => theirs(g.quote, mine) && !onWrong(g.quote, wrong)).map((g) => ({ quote: g.quote.trim().slice(0, 260), why: g.why.trim().slice(0, 180) })).slice(0, 3),
      missing: teach.filter((_, i) => !p || p[`t${i}`] >= 0.4).slice(0, 4), plan: tidy(r.plan, 5), next: r.next.trim().slice(0, 260), talk: r.talk.trim().slice(0, 260),
    },
  };
}

/** What is this document about? Every idea keeps the exact words that prove it, or it is dropped. */
export async function readDocument(text: string, pages: string[]) {
  const ask = () => structured<{ title: string; field: string; ideas: { name: string; note: string; quote: string }[] }>(
    `A student will be examined on this document. It can be about any subject, and it can be a report, a textbook chapter or handwritten notes.
title: what it is about, 1 to 5 words. field: the subject it belongs to, like agriculture, history, physics or law.
ideas: the 6 to 12 most important ideas in it, spread over the whole document. name: 1 to 4 plain English words. note: the idea in one simple English sentence. quote: 5 to 25 words copied exactly from the document, letter for letter, that prove it.`, { "The document": text }, "document", obj({ title: must(), field: must(), ideas: many(obj({ name: must(), note: must(8), quote: must(12) }), 3) }), 5000, 75_000);
  const r = await ask(), seen = new Set<string>();
  const ideas = r.ideas.flatMap((x) => {
    const page = pageOf(x.quote, pages), k = x.name.trim().toLowerCase();
    if (!page || !k || seen.has(k)) return [];
    seen.add(k);
    return [{ name: x.name.trim().slice(0, 50), note: x.note.trim().slice(0, 240), quote: x.quote.trim().slice(0, 240), page }];
  });
  return { title: r.title.trim().slice(0, 60), field: r.field.trim().slice(0, 40), ideas: ideas.slice(0, 12) };
}
