import "server-only";
import { agree, alone, sweep, tails, unread } from "./agree.ts";
import { wrongs } from "./facts.ts";
import { alike, madeUp, marked, noReason, onWrong, pageOf, pin, plain, sentence, theirs, touches } from "./ground.ts";
import { phrases, polite } from "./languages.ts";
import { unused } from "./fresh.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import { second } from "./second.ts";
import { best, isAsk, putRight, opinion, LEVEL, moves, ownTold, proven, SAID_IT, single, type Proof } from "./topic.ts";
import type { Act, Claim, Depth, LangCode, Mark, Result, Topic, Turn } from "./types.ts";

export type Page = { page: number; text: string };
type Case = { lang: LangCode; title: string; field: string; told: string; map: Topic[]; turns: Turn[]; most: number; pages: Page[] };

const str = { type: "string", maxLength: 400 }, list = (items: object, most = 4) => ({ type: "array", maxItems: most, items });
const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

/** What every prompt starts with. It is the same for biology, law, poetry or databases. */
const WHO = (c: { field: string; told?: string }) => `You are a fair but demanding oral examiner in ${c.field || "the student's subject"}. Your questions are easy to understand and hard to fake: short, everyday words, plus only the subject words the student has used. You find out whether a student really understands what they say. ${/^Ideas in the document/m.test(c.told ?? "") ? `If an idea is only in their document and they have not said it, call it "your notes" or "your report", never "you said".` : "They brought no notes and no report, so never mention any."} When you repeat what they said, say it in clean, simple words. Never copy their broken grammar or their fillers. You never teach during the viva, never praise, never give away the answer to your own question.
The student speaks an Indian language mixed with English. Their words come from speech recognition, so a strange word is probably a mishearing, not a mistake. Never judge accent, grammar, language or speed.`;

const talk = (turns: Turn[]) => turns.map((t, i) => `Q${i + 1} (${t.topic}): ${t.question}${t.answer !== undefined ? `\nStudent: ${t.answer || "(said nothing)"}` : ""}`).join("\n");
const sheets = (pages: Page[]) => pages.map((p) => `[page ${p.page}] ${p.text.slice(0, 1500)}`).join("\n");

/** The topic a question is really about. The model often names one topic and asks about another, and the answer then counts for the wrong one. */
async function filed(question: string, name: string, map: Topic[]): Promise<string> {
  const names = [...new Set([name, ...map.map((t) => t.name)])];
  if (names.length < 2) return name;
  const p = await judge(`An examiner asks: ${question}`, Object.fromEntries(names.map((x, i) => [`t${i}`, `Is this question about this topic, more than about anything else? Topic: ${x}`]))).catch((): Record<string, number> => ({}));
  const top = names.map((x, i) => ({ x, n: p[`t${i}`] ?? 0 })).sort((a, b) => b.n - a.n)[0];
  return top.n >= 0.5 && top.n - (p.t0 ?? 0) >= 0.2 ? top.x : name;
}

/** "That is a proven fact" says nothing about the subject, so it is no mistake either. */
const ONLY_SURE = "Is this only the student saying that they do not know, forgot, are not sure or did not study something, or how sure they are, and not a fact about the subject";

/** Read first, ask later: what is this student talking about, and what did they actually say? */
export async function open(c: { lang: LangCode; told: string }): Promise<{ title: string; field: string; map: Topic[]; heard: string[]; question: string; topic: string }> {
  const was = putRight(c.told);
  const r = await structured<{ title: string; field: string; heard: { quote: string; idea: string }[]; topics: { name: string; mentioned: boolean }[]; first_topic: string; question: string; spare: string }>(
    `${WHO({ field: "", told: c.told })}

Before the viva you read everything the student has already said or brought, and prepare. Put real content in every field.

1. title: the topic in 1 to 4 plain words. field: the subject it belongs to, like agriculture, history, physics, law, cooking, computer science.
2. heard: the 2 to 4 main ideas the student gave. quote: 3 to 14 words copied exactly from the text. idea: the same thing as one short, full sentence about the subject itself, in their own words made complete. Add nothing they did not say, not even something true. Never "you said", "you think" or "they". ${polite(c.lang)}${was.length ? " What they put right with Bun is not their view any more: never write the first version down, and never ask as if they still think it." : ""}
3. topics: 4 to 6 parts of this topic to examine, 1 to 4 plain English words each, most important first. Take most from what the student said or brought, and always include what is listed as still not clear. mentioned: true only if they already talked about it. You may add 1 or 2 important ones they left out.
4. question: your first question, about something they said or brought. Start from their own idea and ask how or why. One short sentence with one question in it, at most 18 words, asked to them directly and about the subject itself, never "how do you say". Do not ask for a definition they already gave. first_topic: the exact name of the topic it is about.
5. spare: a different first question about another thing they said, same rules.
Language of question, spare and idea: ${polite(c.lang)}`, { "What the student already said or brought": c.told.slice(0, 14_000) }, "ingest",
    obj({ title: must(), field: must(), heard: many(obj({ quote: must(), idea: must(5) })), topics: many(obj({ name: must(), mentioned: { type: "boolean" } }), 3), first_topic: must(), question: must(10), spare: must(10) }), 2500, undefined, (o) => o.topics.length > 1 && isAsk(asksOne(o.question)));
  const map: Topic[] = [];
  for (const t of r.topics) if (t.name.trim() && !map.some((m) => m.name.toLowerCase() === t.name.trim().toLowerCase())) map.push({ name: t.name.trim().slice(0, 50), depth: t.mentioned ? 1 : 0 });
  const heard = r.heard.filter((h) => theirs(h.quote, c.told)).map((h) => h.idea.trim().slice(0, 200)).filter(Boolean).slice(0, 4);
  // "What I understood from you" must not hold a fact that is really his own.
  const asks = [r.question, r.spare].map((q) => asksOne(q ?? "").slice(0, 300)).filter(isAsk);
  // Two wordings, because each alone missed some. On 15 lines in two languages their average was 0.44 or more for an old belief, and 0.28 or less for all others but a plain "Why does ice float?".
  const lines = Object.entries(Object.fromEntries([...heard.map((h, i) => [`o${i}`, h]), ...asks.map((q, i) => [`q${i}`, q]), ...map.map((t, i) => [`t${i}`, t.name])]));
  const old = was.length ? await judge("Lines from a talk with a student.", Object.fromEntries(lines.flatMap(([id, x]) => was.flatMap((w, k) => [[`${id}_${k}b`, `Does this question take for granted that they still believe "${w.wrong}"? The line: ${x}`], [`${id}_${k}c`, `Wrong idea: "${w.wrong}" Right idea: "${w.fact}" Does this line still rest on the wrong idea? The line: ${x}`]])))).catch((): Record<string, number> => ({})) : {} as Record<string, number>;
  const stale = (id: string) => was.some((_, k) => ((old[`${id}_${k}b`] ?? 0) + (old[`${id}_${k}c`] ?? 0)) / 2 >= 0.42);
  const kept = map.filter((_, i) => !stale(`t${i}`));
  if (kept.length > 1) map.splice(0, map.length, ...kept);
  const question = asks.find((_, i) => !stale(`q${i}`)) ?? asks[0], named = map.find((m) => m.name.toLowerCase() === r.first_topic.trim().toLowerCase())?.name ?? map[0]?.name ?? r.title;
  const [sure, topic] = await Promise.all([heard.length ? judge(`A student said or brought this:\n${c.told.slice(0, 14_000)}`, Object.fromEntries(heard.map((h, i) => [`h${i}`, `Did the student themselves say all of this, in any language, with no fact added: ${h}`]))).catch((): Record<string, number> => ({})) : {} as Record<string, number>, filed(question, named, map.slice(0, 6))]);
  return {
    title: r.title.trim().slice(0, 60), field: r.field.trim().slice(0, 40), map: map.slice(0, 6), topic, question,
    heard: heard.filter((_, i) => (sure[`h${i}`] ?? 1) >= 0.5 && !stale(`o${i}`)),
  };
}

const KIND: Record<Act, string> = {
  open: "open the topic",
  probe: "ask how or why about something specific they just said",
  challenge: "push on one claim they made: a limit, an exception, or an opposite case",
  transfer: "describe one small, new, real situation in a few words, with a person or a place in it, that needs this idea, and ask what would happen there or what they would do",
  clarify: "ask a much easier question on this topic, about something they already said, in everyday words",
  advance: "move to a different topic",
  revisit: "go back to an earlier weak topic from a new angle",
};

/** One question, without the ", you?" the model likes to hang on the end when it is told to speak to them. */
const asksOne = (q: string) => marked(single(q).replace(/^Q\d+\b[^?]*:\s*/, "")).replace(/,\s*you\s*\?$/i, "?").replace(/^¿\s*/, "");

/**
 * Which of these ask the same thing as an earlier question? The meaning-as-numbers check sees the shared words and not the question:
 * two different questions that both start with "you said the pressure rises" were closer (0.96) than a real repeat (0.92).
 * On 60 pairs in ten languages this wording gave every repeat 0.45 or more and the others 0.36 or less.
 */
async function asksAgain(qs: string[], old: string[]): Promise<boolean[]> {
  const p = await judge("Two questions an examiner asks a student.", Object.fromEntries(qs.flatMap((q, i) => old.map((o, k) => [`r${i}_${k}`, `Question 1: ${o} Question 2: ${q} Is question 2 the same question as question 1, only in other words or with something put in front of it?`]))));
  return qs.map((q, i) => old.some((o, k) => o.trim() === q.trim() || (p[`r${i}_${k}`] ?? 0) >= 0.42));
}

/** Is this question about the mistake, without telling them the right fact? "Pressure is lower up there, so why..." hands it over. */
const pushes = async (q: string, said: string): Promise<boolean> => {
  const p = await judge(`A student said: ${said}\nThen the examiner asked: ${q}`, { on: "Is the examiner's question about what the student just said?", off: "Does the examiner's question tell the student the right fact, or tell them that what they said is not so?", take: "Does the examiner's question take what the student said for true?" });
  return (p.on ?? 0) >= 0.6 && (p.off ?? 1) < 0.5 && (p.take ?? 0) < 0.6;
};

/**
 * Which of these stand on something wrong the student said? "Sweat dries faster in damp air, so who takes the heat from the skin?" tells them it is true.
 * With the wrong line alone, "why does it dry slower in damp air?" looked wrong too. So he gets the truth next to it, and two questions.
 * On 40 questions in five languages every bad one had an average of 0.83 or more, and every other one 0.48 or less.
 */
async function rests(qs: string[], wrong: Claim[]): Promise<boolean[]> {
  if (!qs.length || !wrong.length) return qs.map(() => false);
  const p = await judge("Questions an examiner could ask a student.", Object.fromEntries(qs.flatMap((q, i) => wrong.flatMap((w, k) => [
    [`f${i}_${k}`, `Wrong statement: ${w.said}${w.why ? `\nThe truth: ${w.why}` : ""}\nQuestion: ${q}\nDoes the question take the wrong statement for granted, so that nobody could answer it without accepting the wrong statement?`],
    ...(w.why ? [[`v${i}_${k}`, `The truth: ${w.why}\nQuestion: ${q}\nDoes the question say something that goes against the truth?`]] : []),
  ]))));
  return qs.map((_, i) => wrong.some((_, k) => { const f = p[`f${i}_${k}`] ?? 0; return (f + (p[`v${i}_${k}`] ?? f)) / 2 >= 0.65; }));
}

/**
 * What he teaches has to be true. On 13 test answers in four languages the check gave every wrong one 0.95 or more
 * and every right one 0.34 or less. A wrong one is written again, and if that fails too he says he is not sure.
 */
async function truthful(c: Case, asked: string, reply: string): Promise<string> {
  const wrong = async (x: string) => (await judge(`Subject: ${c.field}.\nA student asked an examiner: ${asked}\nThe examiner answered: ${x}`, { w: `Is something in this answer factually wrong, in the fact or in the reason it gives: ${x}` }).catch(() => ({ w: 0 }))).w >= 0.7;
  // A price sounds sure and he can't know it, so an amount that is not in what they brought never goes out.
  const own = `${c.told} ${sheets(c.pages)} ${c.turns.map((t) => t.answer ?? "").join(" ")}`, made = madeUp(asked, reply, own);
  if (!reply || (!made && !(await wrong(reply)))) return reply;
  const r = await structured<{ fact: string; reply: string }>(
    `You are a careful teacher of ${c.field || "this subject"}. A student asked: ${asked}
A colleague answered this, and ${made ? "the amount in it is made up" : "something in it is wrong"}: ${reply}
- fact: the correct fact and the real reason, one plain English sentence.
- reply: the correct answer for the student, one or two short sentences, with no word about the colleague.${made ? " Give no price and no amount. Say what it depends on, and how they could find it out." : ""} Language: ${polite(c.lang)}`, {}, "again", obj({ fact: must(8), reply: must(8) }), 600).catch(() => null);
  const again = r?.reply.trim().slice(0, 360);
  return again && !madeUp(asked, again, own) && !(await wrong(again)) ? again : phrases(c.lang).unsure;
}

const isSame = (a: string, b: string) => alike(a, b) >= 0.6;
/** Which of these mistakes does this answer put right? undefined: nobody could check. holds: they say it again. */
async function mending(field: string, t: Turn, wrong: { said: string }[]): Promise<{ right?: boolean; holds: boolean }[]> {
  if (!wrong.length || !t.answer) return wrong.map(() => ({ right: false, holds: false }));
  const p = await judge(`Subject: ${field}.\nExaminer: ${t.question}\nStudent: ${t.answer}`, Object.fromEntries(wrong.flatMap((w, i) => [
    [`f${i}`, `Earlier the student had this mistake: ${w.said} Does the student now say or accept that it is the other way? Details they leave out and other mistakes do not matter.`],
    [`k${i}`, `Does the student still claim this: ${w.said}`],
  ]))).catch((): Record<string, number> => ({}));
  return wrong.map((_, i) => ({ right: p[`f${i}`] === undefined ? undefined : p[`f${i}`] >= 0.6 && p[`k${i}`] < 0.6, holds: (p[`k${i}`] ?? 0) >= 0.6 }));
}

/** Is this question one more try at the same mistake, without the answer in it? */
const retries = async (q: string, wrong: Claim): Promise<boolean> => {
  const p = await judge(`A student said: ${wrong.said}\nThat is wrong.${wrong.why ? ` The right answer: ${wrong.why}` : ""}\nThe examiner asks: ${q}`, { on: "Is the examiner's question about the same thing, so that a right answer to it would put the mistake right?", away: "Does the examiner's question already give the right answer away?", take: "Does the examiner's question take what the student said for true?" });
  return (p.on ?? 0) >= 0.5 && (p.away ?? 1) < 0.6 && (p.take ?? 1) < 0.4;
};

/** The help he gives for one more try. It has to be true, and it may not be the answer. "" when it is not. */
async function clue(field: string, x: string, wrong: Claim): Promise<string> {
  const line = x.trim();
  if (line.split(/\s+/).length < 3 || line.split(/\s+/).length > 26 || /[?？]/.test(line)) return "";
  const p = await judge(`Subject: ${field}.`, {
    x: `Is something in this factually wrong, in the fact or in the reason it gives: ${line}`,
    ...(wrong.why ? { g: `The right answer: ${wrong.why}\nA hint: ${line}\nDoes the hint already give the right answer away?` } : {}),
    h: `A student said: ${wrong.said}\nA hint: ${line}\nIs the hint about the same thing, so that it can help them see why that is not right?`,
  }).catch((): Record<string, number> => ({}));
  return (p.x ?? 1) < 0.6 && (p.g ?? 0) < 0.4 && (p.h ?? 0) >= 0.5 ? sentence(line).slice(0, 220) : "";
}

/** The right fact after a second try that did not work. The same checks as everything he teaches, and without them he sends them to their book. */
async function rightFact(c: Case, x: string, wrong: { said: string; why: string }): Promise<string> {
  const good = async (line: string) => {
    if (line.split(/\s+/).length < 3 || /[?？]/.test(line)) return false;
    const [p, k, other] = await Promise.all([wrongs(c.field, [line]), judge(`Subject: ${c.field}.`, { k: `A student said: "${wrong.said}" A textbook says: "${line}" Does the textbook show that the student is wrong?` }).catch((): Record<string, number> => ({})), second(c.field, "", line, [{ said: line, meaning: line }], 3500)]);
    return (p.x0 ?? 1) < (other?.[0].student === "right" ? 0.85 : 0.6) && (k.k ?? 0) >= 0.5 && other?.[0].student !== "wrong"; // it called "mulch cuts evaporation, it does not pull water from the air" wrong, 0.68
  };
  const line = x.trim(), [own, spare] = await Promise.all([good(line), c.lang === "en" && wrong.why ? good(wrong.why) : false]);
  return own ? sentence(line).slice(0, 300) : spare ? sentence(wrong.why) : phrases(c.lang).unsure;
}

/** One more try at a mistake: a hint and a question about exactly that. It is asked for alone, because next to everything else he wrote about other things. */
const another = (c: Case, asked: string, wrong: Claim) => structured<{ hint: string; question: string; spare: string }>(
  `You help a student in an oral exam in ${c.field || "their subject"}. They said something that is wrong. They have just been told that it is not right, and now they get one more try. Do not tell them what is right.
- hint: one short sentence of at most 16 words that helps them find it alone: one thing they can see, touch or try in daily life that does not fit with what they said. It is true, and more than "that is not so". It is not a question, and it does not say what is right.
- question: one short question of at most 16 words about the same thing they got wrong, so that the right answer to it puts it right. Ask what really happens there, or what that thing really does, never a yes or no question. Never take what they said for true, and never put the right answer into it.
- spare: the same in a simpler way.
Speak to them directly, in short everyday words. Language of hint, question and spare: ${polite(c.lang)}`, { "They were asked": asked, "What they said, and it is wrong": wrong.said, "What is right, only for you": wrong.why }, "retry", obj({ hint: str, question: must(8), spare: must(8) }), 500, undefined, (o) => isAsk(asksOne(o.question)), true).catch(() => ({ hint: "", question: "", spare: "" }));
/** The right fact, after a second try that did not work. */
const theFact = (c: Case, wrong: { said: string; why: string }) => structured<{ fact: string }>(
  `You are a kind teacher of ${c.field || "this subject"}. A student said something that is wrong.
- fact: tell them what is right about exactly that, with one short reason. One or two short sentences, at most 28 words, about the subject itself. A date, a name or a number needs no reason. No question, no praise, and no word about them.
Language of fact: ${polite(c.lang)}`, { "What they said, and it is wrong": wrong.said, "What is right": wrong.why }, "fact", obj({ fact: must(8) }), 400, undefined, undefined, true).then((x) => x.fact, () => "");

/** One step of the viva: understand the last answer, answer them if they asked something, then ask the next thing. */
export async function next(c: Case): Promise<{ claims: Claim[]; depth: Depth; map: Topic[]; turn: Turn; righted?: boolean }> {
  const last = c.turns.at(-1)!, tried = last.again;
  // A mistake he has not spoken about yet, from an answer with two of them. What they said in a second try that did not work is that same mistake.
  const older = c.turns.slice(0, -1).flatMap((t) => (t.again && !t.righted ? [] : t.claims ?? [])).filter((x, i, all) => x.ok === "wrong" && !c.turns.some((t) => t.again && isSame(t.again.said, x.said)) && !all.slice(0, i).some((y) => y.ok === "wrong" && isSame(x.said, y.said))).slice(-3);
  const [read, put] = await Promise.all([understand(c, last), mending(c.field, last, [...(tried ? [tried] : []), ...older])]);
  const { claims, depth, gap, lost } = read, holds = !!tried && (put[0].holds || claims.some((x) => x.ok === "wrong" && isSame(x.said, tried.said))), righted = tried && !holds && put[0].right === true;
  const failed = !!tried && !righted, asked = failed ? "" : read.asked, open = older.filter((_, i) => !put[i + (tried ? 1 : 0)].right);
  const map = c.map.map((t) => (t.name === last.topic ? { ...t, depth: Math.max(t.depth, depth) as Depth } : t));
  const turns = [...c.turns.slice(0, -1), { ...last, claims, depth, ...(tried && { righted }) }];
  const plan = moves(turns, map, c.most, lost, open), told = plan.push?.ok === "wrong" ? plan.push : undefined;
  const main = told && !asked ? null : structured<{ reply: string; act: Act; topic: string; basis: Turn["basis"]; page: number; question: string; spare: string }>(
    `${WHO(c)}

Topic of the viva: ${c.title}. Topics: ${map.map((t) => `${t.name} (${LEVEL[t.depth].toLowerCase()})`).join("; ")}.
${claims.length ? `Your private notes on the last answer: ${claims.map((x) => `"${x.said}" is ${x.ok}${x.ok === "wrong" ? ` (${x.why})` : ""}`).join("; ")}.` : ""}${gap ? ` Still missing from it: ${gap}. You may ask about that, without saying it.` : ""}

Take the next step of the viva. Put real content in every field.
- reply: ${asked ? `the student asked you something in the last answer (${asked}). Really answer it, with the fact and the reason, in one or two short sentences, the way a good teacher would, and nothing about the viva or what comes next. If they asked how much, how long or how many, give the usual textbook number with "about" in front of it. A price, or a number about their own project, is only yours to say if it is written in their pages. If it is not, say that it is not in their document, and what it depends on. Never send the question back to them, not here and not as your next question, and never comment on whether they were right.` : `write "" because the student asked you nothing.`}
- act: one of ${plan.may.map((a) => `"${a}" (${KIND[a]})`).join(", ")}. ${plan.note}
- topic: the exact name of a topic from the list, or a new one of 1 to 4 plain English words if they brought up something important that is not there.
- question: ${plan.may.includes("transfer") ? "one short sentence with one question in it, at most 20 words. Only for \"transfer\", two short sentences: first the small situation, then the question, together at most 32 words. Always" : "one short sentence with one question in it, at most 20 words,"} asked to them directly and about the subject itself: say "you" only when you mention something they said, and never "how do you think" or "how do you say". A 15 year old must understand every word you add. Unless you move to a new topic, start from something they said in the last answer, using their own words for it. It must need thinking, not a definition. Never repeat or reword an earlier question. Do not give away the answer, do not slip the right fact into the question, and do not say that they were wrong.${asked ? " Your reply is your knowledge, not theirs: do not ask about it and do not say they said it. Go on from what they said themselves." : ""} End with a question mark.
- spare: a different question on a different part of the topic, same rules, in case the first is too close to an earlier one.
- basis: "said" if it comes from their words, "document" if it comes from a page above, "subject" if it comes from general knowledge of the subject. page: that page number, or 0.
Language of reply, question and spare: ${polite(c.lang)}`,
    { "What the student told others before the viva": c.told.slice(0, 14_000), "Pages of their document that fit the last answer": sheets(c.pages), "The viva so far": talk(turns) }, "next",
    obj({ reply: asked ? must(15) : str, act: { type: "string", enum: plan.may }, topic: must(), question: must(10), spare: must(10), basis: { type: "string", enum: ["said", "document", "subject"] }, page: { type: "integer" } }), 1600, undefined, (o) => [o.question, o.spare].some((q) => isAsk(asksOne(q))));
  const [more, once, fact] = await Promise.all([main, told ? another(c, last.question, told) : null, failed ? theFact(c, tried!) : ""]);
  const r = { reply: more?.reply ?? "", act: more?.act ?? plan.may[0], topic: told ? last.topic : more!.topic, basis: told ? "said" as const : more!.basis, page: told ? 0 : more!.page, question: once?.question ?? more!.question, spare: once?.spare ?? more!.spare };
  const all = [asksOne(r.question), asksOne(r.spare)], real = all.filter(isAsk), drafts = real.length ? real : all;
  const said = `What the student said or brought before the viva. Anything under "Ideas in the document" is only in their document, and they have not said it:\n${c.told.slice(0, 5000)}\n\nThe viva.\n${talk(turns).slice(-9000)}${asked ? `\nThe student asked: ${asked}\nExaminer's reply: ${r.reply}` : ""}`;
  const fairOnes = async (qs: string[]) => {
    const p = await judge(said, Object.fromEntries(qs.flatMap((q, i) => [
      [`g${i}`, `Is the answer to this next question already given, by the question itself or by the examiner's reply: ${q}`],
      [`s${i}`, `Does this next question claim the student said something that they did not say themselves${/^Ideas in the document/m.test(c.told) ? ", for example something that is only written in their document" : ""}: ${q}`],
      [`k${i}`, `Did the student already say that they do not know the answer to this same question, or already answer it: ${q}`],
    ]))).catch((): Record<string, number> => ({}));
    return qs.map((_, i) => ["g", "s", "k"].every((k) => (p[`${k}${i}`] ?? 0) < 0.6));
  };
  const old = [...c.turns.map((t) => t.question), ...(asked ? [asked, r.reply] : [])], push = plan.push, wrong: Claim[] = turns.flatMap((t) => t.claims ?? []).filter((x) => x.ok === "wrong" || x.doubt).slice(-5);
  /** The ones that are fair, new, and about the mistake if there was one. rest: at least new. */
  const sift = async (qs: string[]) => {
    // One more try is about the same thing, so it may be close to the question they got wrong. It has its own check.
    if (told) { const on = await Promise.all(qs.map((q) => (!q || old.includes(q) ? false : retries(q, told).catch(() => false)))); return { good: qs.filter((_, i) => on[i]), rest: [] }; }
    const [fair, repeat, stands] = await Promise.all([fairOnes(qs), asksAgain(qs, old).catch(async () => { const q = await unused(qs, old, true); return qs.map((x) => x !== q); }), rests(qs, wrong).catch(() => qs.map(() => false))]);
    const again = repeat.map((x, i) => x || stands[i]), good = qs.filter((_, i) => fair[i] && !again[i]), on = push ? await Promise.all(good.map((q) => pushes(q, last.answer ?? "").catch(() => true))) : [];
    return { good: push ? good.filter((_, i) => on[i]) : good, rest: qs.filter((_, i) => !again[i]) };
  };
  const named = map.find((t) => t.name.toLowerCase() === r.topic.trim().toLowerCase())?.name ?? (r.topic.trim().slice(0, 50) || last.topic);
  const [{ good, rest }, answer, help, about] = await Promise.all([sift(drafts), asked ? truthful(c, asked, r.reply.trim().slice(0, 360)) : "", told ? clue(c.field, once!.hint, told) : failed ? rightFact(c, fact, tried!) : "", Promise.all(drafts.map((q) => filed(q, named, map)))]);
  // Both checks said it is wrong, so he says so now, and not at the end.
  const say = phrases(c.lang), reply = [told ? say.wrong(told.said.trim().replace(/[.!?।,]+$/, "")) : holds ? say.still : "", help, answer].filter(Boolean).join(" ");
  let question = good[0] ?? "", topic = about[drafts.indexOf(question)] ?? named;
  if (!question && push) { question = told ? say.retry : say.why(push.said.trim().replace(/[.!?।,]+$/, "")); topic = last.topic; }
  if (!question) {
    // Both were asked before, or not fair. "I don't know" must never be answered with the same question.
    const more = await structured<{ questions: string[] }>(`${WHO(c)}

Topic of the viva: ${c.title}. ${plan.note}
- questions: 3 new questions, each about a different thing: one about why something they said happens, one about what would happen if one thing was different, one about a part that nobody has asked about yet. Each is one short sentence of at most 16 words that ends with a question mark, and never gives its own answer away.
These were asked already or are not good. Never ask any of them again, not in other words and not in another language: ${JSON.stringify([...c.turns.map((t) => t.question), ...drafts])}
Language: ${polite(c.lang)}`, { "What the student told others before the viva": c.told.slice(0, 6000), "The viva so far": talk(turns) }, "other", obj({ questions: many(must(10), 3, 3) }), 700).then((x) => x.questions.map(asksOne).filter(isAsk), () => [] as string[]);
    const next = more.length ? await sift(more) : { good: [], rest: [] };
    question = next.good[0] ?? next.rest[0] ?? rest[0] ?? "";
    // Nothing new at all: he opens a part nobody has asked about, in words that are always the same and always there.
    const part = map.find((t) => !turns.some((q) => q.topic === t.name))?.name ?? map.find((t) => !c.turns.some((q) => q.question === phrases(c.lang).bun(t.name)))?.name;
    topic = question ? await filed(question, about[drafts.indexOf(question)] ?? named, map) : part ?? named;
    question ||= part ? phrases(c.lang).bun(part) : drafts[0];
  }
  question = question.trim().slice(0, 400);
  const page = r.basis === "document" && c.pages.some((p) => p.page === r.page) ? r.page : undefined;
  return {
    claims, depth, map: map.some((t) => t.name === topic) ? map : [...map, { name: topic, depth: 0 }],
    turn: { act: r.act, topic, question, basis: r.basis === "document" && !page ? "subject" : r.basis, ...(page && { page }), ...(reply && { reply }), ...(told && { again: { said: told.said, why: told.why } }) },
    ...(tried && { righted }),
  };
}

/** What did they claim, is it right, and how deep did it go? Every claim gets a second opinion before anyone acts on it. */
async function understand(c: Case, last: Turn): Promise<{ claims: Claim[]; depth: Depth; asked: string; gap: string; lost: boolean }> {
  const said = last.answer ?? "";
  if (said.trim().split(/\s+/).length < 3) return { claims: [], depth: 0, asked: "", gap: "", lost: true };
  const sweeping = sweep(c.title, said);
  const r = await structured<{ gist: string; claims: { said: string; meaning: string; ok: Claim["ok"]; why: string }[]; depth: number; gap: string; asked: string }>(
    `${WHO(c)}

Topic: ${c.title}. You asked about "${last.topic}": ${last.question}
Read the student's answer and take notes.
- gist: what they said, one plain English sentence.
- claims: up to 6 separate things they stated about the subject. One that is not true, or may not be, always belongs here, also when it is small and in the middle. Then the ones that matter most for your question, and also when they give a wrong cause or a wrong account of how it works. A question, "I don't know" or small talk is not a claim. Never the same claim twice. said: 3 to 14 words copied exactly from the answer. meaning: the claim as one plain English sentence. ok: "right", "wrong" or "unsure". Simplified but basically true is "right". Use "wrong" only for a clear factual mistake. Their own experience or opinion is "right". If you do not know, "unsure". why: at most 12 words in English.
- depth: 0 no real answer; 1 only named things; 2 explained how or why in their own words; 3 used it on a real case or example; 4 held up against a challenge with a reason.
- gap: the one most important cause, step or reason this answer leaves out, in plain English, at most 12 words. If nothing important is missing, write "none".
- asked: did the student ask YOU something they want to know, in any language, like "what happens to the data then, sir?" or "can you tell me why?" Write that question in English. A tag like "no?", "right?", "kadha?" or "na?" is not a question. If they asked nothing, write "none".`, { "Pages of their document": sheets(c.pages), "The student's answer": said }, "answer",
    obj({ gist: must(8), claims: list(obj({ said: must(), meaning: must(), ok: { type: "string", enum: ["right", "wrong", "unsure"] }, why: str }), 6), depth: { type: "integer" }, gap: must(4), asked: must(4) }), 1500, undefined, (o) => !o.claims.length || o.claims.filter((x) => pin(x.said, said)).length >= (said.split(/(?<=[.!?।])\s+/).length > 3 ? 2 : 1)); // four sentences with one note are not read yet
  // What they asked is not something they claimed.
  const stated = said.split(/(?<=[.!?।])\s+/).filter((x) => !/[?？]\s*$/.test(x)).join(" ");
  const noted = r.claims.map((x) => ({ ...x, said: pin(x.said, stated) ?? x.said, meaning: noReason(stated, x.meaning) })).filter((x, i, all) => theirs(x.said, stated) && !all.slice(0, i).some((y) => theirs(x.said, y.said) || theirs(y.said, x.said))).slice(0, 6);
  noted.push(...unread(await sweeping, noted).filter((x) => theirs(x, stated)).map((x) => ({ said: x, meaning: x, ok: "unsure" as const, why: "" })));
  noted.sort((a, b) => stated.indexOf(a.said) - stated.indexOf(b.said));
  // Now and then it writes a full answer down as nothing. Then every sentence is checked as it is, and only one that looks wrong counts.
  const claims = noted.length ? noted : stated.split(/(?<=[.!?।])\s+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length > 5).slice(0, 6).map((x) => ({ said: x, meaning: x, ok: "unsure" as const, why: "" }));
  const none: Record<string, number> = {};
  // Everyone is asked about everything, at the same time: alone, two of them missed "memory cells keep a small copy of the virus".
  const [other, bare, sure, proof] = await Promise.all([
    second(c.field, last.question, said, claims, 4000).catch(() => null),
    alone(c.field, claims),
    claims.length || r.depth < 2 ? judge(`Subject: ${c.field}.${c.pages.length ? `\nReference pages:\n${sheets(c.pages).slice(0, 5000)}` : ""}\nExaminer: ${last.question}\nStudent: ${said}`,
      Object.fromEntries([["lost", "Does the student say that they do not know, forgot or cannot answer what the examiner asked?"], ...claims.flatMap((x, i) => [
        [`w${i}`, `The student claims this: ${x.meaning} Read with the question it answers, is the claim factually wrong? Simplified but basically true is not wrong.`],
        [`n${i}`, `${ONLY_SURE}: ${x.said}`],
        [`r${i}`, `Is this a fair reading of what the student said, with nothing added that they did not say: ${x.meaning}`],
      ])])).catch(() => none) : none,
    // The level at the end rests on this, so the model that read the answer does not decide it alone.
    r.depth > 1 ? judge(`Subject: ${c.field}.\nExaminer: ${last.question}\nStudent: ${said}`, {
      why: "Does the student say how or why something happens, and not only name things?",
      used: "Does the student use the idea on one specific situation, person or example, and say what happens there and why?",
      held: "Does the student answer the examiner's question directly, with a reason that is correct?",
    }).catch(() => ({})) as Promise<Proof> : {},
  ]);
  // "I don't know this one" is honest, but it is not something they know.
  const stands = claims.map((_, i) => (sure[`n${i}`] ?? 0) < 0.6 && (!!noted.length || (sure[`w${i}`] ?? 0) >= 0.6)), reads = claims.map((x, i) => (sure[`r${i}`] ?? 1) >= 0.35 || plain(x.said, x.meaning));
  const votes = agree(claims, claims.map((_, i) => sure[`w${i}`]), other, bare);
  const seen = claims.map((x, i): Pick<Claim, "ok" | "doubt"> => (!stands[i] ? { ok: "unsure" } : other || reads[i] ? settle(opinion(x.ok, sure[`w${i}`], other?.[i]?.student), votes[i]) : (sure[`w${i}`] ?? 0) >= 0.75 ? { ok: "unsure", doubt: true } : { ok: "unsure" })), tail = await tails(claims, seen);
  const checked = claims.flatMap((x, i) => (!stands[i] ? [] : [{ said: x.said.trim(), ...(tail.has(i) ? { ok: "unsure" as const } : seen[i]), why: (other?.[i]?.student === "wrong" && other[i].truth ? other[i].truth : x.why).trim().slice(0, 240) }]));
  const some = (x: string) => (/\w/.test(x) && !/^(no|none|nothing|n\/a)\b/i.test(x.trim()) ? x.trim().slice(0, 200) : "");
  const depth = proven(r.depth, last.act, proof, checked.some((x) => x.ok === "wrong"));
  // With a doubt in it, an answer is mentioned and no more.
  return { claims: checked, depth: checked.some((x) => x.doubt) ? Math.min(1, depth) as Depth : depth, asked: some(r.asked), gap: some(r.gap), lost: r.depth < 2 && (sure.lost ?? 0) >= 0.6 };
}

/** Not a yes until they agree. He pushes on it, and never says that it is wrong. */
const settle = (o: Pick<Claim, "ok" | "doubt">, v: { open: boolean; holds: boolean; wrong: boolean }): Pick<Claim, "ok" | "doubt"> => (o.ok === "wrong" || v.wrong ? { ok: "wrong" } : v.holds ? { ok: "right" } : v.open ? { ok: "unsure", doubt: true } : o);

/** Once four of five steps were the same sentence, two of them with a slip in the spelling. */
const steps = (plan: string[]) => plan.filter((x, i) => !plan.slice(0, i).some((y) => alike(x, y) >= 0.8));

/** Their own words from one answer, for when the model picked a quote that is not in it. */
const ownWords = (t: Turn, wrong: Claim[]) => t.claims?.find((x) => x.ok === "right" && !onWrong(x.said, wrong))?.said
  ?? t.answer?.split(/(?<=[.!?।])\s+/).find((x) => x.split(/\s+/).length > 2 && !/[?？]\s*$/.test(x) && !onWrong(x, wrong) && !touches(x, t.answer!, wrong))?.trim().slice(0, 260);

const A_FACT = "Does this line state a fact, and not ask a question, give a task or tell someone what they did not say";
/** "You left out that the soil turns sour." is told as "The soil turns sour." */
const bare = (x: string) => x.trim().replace(/^(?:missing:|you (?:left out|did not (?:say|mention|explain)|didn['’]t (?:say|mention|explain))(?: that)?|say that)\s+/i, "").replace(/^[a-z]/, (l) => l.toUpperCase());

/** What they showed, each time with their own words as the proof. A quote they never said is thrown away, and so is the level that rested on it. */
export async function finish(c: Case): Promise<{ result: Result; claims?: Claim[]; depth?: Depth; righted?: boolean }> {
  const last = c.turns.at(-1);
  // The last question may have been their second try.
  const [end, put] = await Promise.all([last?.answer && !last.claims ? understand(c, last) : undefined, last?.answer && last.again && last.righted === undefined ? mending(c.field, last, [last.again]) : undefined]), read = end?.claims;
  const righted = put ? put[0].right === true && !put[0].holds && !read?.some((x) => x.ok === "wrong" && isSame(x.said, last!.again!.said)) : undefined;
  const turns = last && (read || put) ? [...c.turns.slice(0, -1), { ...last, ...(read && { claims: read, depth: end!.depth }), ...(put && { righted }) }] : c.turns;
  const done = turns.filter((t) => t.answer), mine = done.map((t) => t.answer).join("\n");
  // They may have found it themselves when he pushed. Then it is something they learned, not something they got wrong.
  const slips = done.flatMap((t, i) => (t.claims ?? []).filter((x) => x.ok === "wrong").map((x) => ({ x, at: i, later: i < done.length - 1, try: done.slice(i + 1).find((d) => d.again && isSame(d.again.said, x.said)) }))
    // The same mistake once more, in the second try, is not a second mistake.
    .filter((s) => !(t.again && !t.righted && alike(t.again.said, s.x.said) >= 0.5)));
  const own = [ownTold(c.told), mine].filter(Boolean).join("\n");
  // Two questions, two readings: with the whole talk in front of it, an "I don't know" from another answer rubs off on every line.
  const [sure, back] = await Promise.all([
    slips.length ? judge(`Subject: ${c.field}.`, Object.fromEntries(slips.map((s, i) => [`s${i}`, `${ONLY_SURE}: ${s.x.said}`]))).catch((): Record<string, number> => ({})) : {} as Record<string, number>,
    // Put right is: they said the truth later on, or said that they were wrong. "Did they take it back" gave 0.93 to "the loop is broken, so everything stops", after "the first bulb is always brighter".
    // His own questions quote the mistake, so "were they wrong about this" is asked with only their answers there. With the questions it said yes 24 of 24 times to a student who took back something else.
    Promise.all(slips.map(async (s, i): Promise<[string, number]> => {
      // He asked about this one straight away, and after that he told them the right fact. Only their own second try counts.
      if (s.try) return [`b${i}`, s.try.righted ? 1 : 0];
      if (!s.later) return [`b${i}`, 0];
      const later = done.slice(s.at + 1), none = (): Record<string, number> => ({});
      const [p, own] = await Promise.all([judge(`Subject: ${c.field}.\n${talk(later).slice(-10_000)}`, {
        truth: s.x.why ? `Does the student say this here, in any words: ${s.x.why}` : `Earlier the student said "${s.x.said}", which is wrong. Does the student take it back here, or say the right thing instead?`,
        admit: "Does the student say here that they were wrong, made a mistake, or said it the wrong way round? Not knowing is not the same.",
      }).catch(none), judge(`Subject: ${c.field}.\n${later.map((t) => `Student: ${t.answer}`).join("\n").slice(-10_000)}`, { about: `Does the student say here that they were wrong when they said "${s.x.said}"?` }).catch(none)]);
      return [`b${i}`, Math.max(p.truth ?? 0, Math.min(p.admit ?? 0, own.about ?? 0))];
    })).then((x): Record<string, number> => Object.fromEntries(x)),
  ]);
  // It was asked once already, when the answer came in. Alone, a half like "so food cooks faster there" scored 0.67 here, and "that is a proven fact" 0.95.
  const real = slips.filter((_, i) => (sure[`s${i}`] ?? 0) < 0.85);
  const took = real.filter((s) => (back[`b${slips.indexOf(s)}`] ?? 0) >= 0.5), left = took.length ? real.filter((s) => !took.includes(s) && took.some((t) => t.at === s.at)) : [];
  // "This copy stays in the muscle" falls with "they keep a copy of the virus". Nobody has to take back every half of it.
  const hangs = left.length ? await judge(`Subject: ${c.field}.\n${talk(done).slice(-14_000)}`, Object.fromEntries(left.map((s, i) => [`h${i}`, `The student took back this mistake: ${took.filter((t) => t.at === s.at).map((t) => `"${t.x.said}"`).join(", ")}. Is this other line only a detail of that same mistake, so that it falls with it: "${s.x.said}"`]))).catch((): Record<string, number> => ({})) : {} as Record<string, number>;
  const mended = real.filter((s) => took.includes(s) || (hangs[`h${left.indexOf(s)}`] ?? 0) >= 0.6).map((s) => s.x), wrong = real.map((s) => s.x).filter((x) => !mended.includes(x));
  const seen = [...new Set(done.map((t) => t.topic))], levels = new Map(seen.map((name) => [name, best(name, done)]));
  const r = await structured<{ marks: { name: string; next: string; quote: string }[]; good: { quote: string; why: string }[]; missing: string[]; plan: string[]; next: string; talk: string }>(
    `${WHO(c)}

The viva on ${c.title} is over. Tell the student what they showed and how to get better. Speak to them as "you" in every field. Never "they" or "the student". Be kind and plain. Now you may explain. Put real content in every field.
Language of everything you write, except quotes and topic names: ${polite(c.lang)}
${wrong.length ? `Checked and wrong: ${wrong.map((x) => `"${x.said}" (${x.why})`).join("; ")}.` : "Nothing was found to be wrong. Do not call anything wrong."}${mended.length ? ` They first said ${mended.map((x) => `"${x.said}"`).join(", ")} and then put it right themselves. Never list that as wrong or missing, and never quote it.` : ""}

- marks: one for each of these topics. The level is already decided from their best answer, so never argue with it:
${seen.map((name) => { const b = levels.get(name)!; return `  ${name}: ${["no real answer", "only named it", "explained how or why", "used it on a real case", "held up when challenged"][b.level]}. Best answer: "${b.proof?.answer ?? ""}"`; }).join("\n")}
  name: the topic. quote: the best 4 to 25 words of that best answer, copied exactly. next: the one fact, cause or step about this topic that would take them further and that they never said, as one plain sentence about the subject itself, at most 18 words. Never "you", never what they did or did not do.
- good: 1 to 3 things they explained well, never one that was checked and wrong. quote: copied exactly from the viva. why: what was good about it, at most 14 words.
- missing: up to 4 specific facts, causes or examples that they had wrong and never put right, or never said, not in the viva and not before it. Read everything they said first. Each is the right idea itself, one short sentence about the subject, never "you left out" or "you did not say", and each a different one. Fewer is fine.
- plan: a better way to tell this, 3 to 5 steps in order, and no two steps say the same. Each step names the actual content to say from this topic, at most 14 words. Never general advice like "speak clearly".
- talk: one sentence to the student on how easy it was to follow what they said: their order, their examples, words they did not explain. Nothing about you or your questions. Never accent, grammar, language or speed.
- next: one harder question for next time that was not asked in the viva, at most 22 words, in short everyday words and the subject words the student has used, ending with a question mark. It gives nothing away.
Remember the language: ${polite(c.lang)}`, { "What they told others before": c.told.slice(0, 14_000), "The viva": talk(done) }, "result",
    obj({ marks: many(obj({ name: must(), next: must(), quote: str }), 1, 8), good: list(obj({ quote: must(), why: must() })), missing: list(must(5)), plan: many(must(5), 2, 5), next: must(10), talk: str }), 2600, undefined, (o) => steps(o.plan).length > 1 && isAsk(asksOne(o.next)) && !!o.talk.trim());
  const bad = [...wrong, ...mended, ...done.flatMap((t) => (t.claims ?? []).filter((x) => x.doubt))]; // put right or not, it is never quoted as proof
  const marks = seen.map((name) => {
    const { level, proof } = levels.get(name)!, m = r.marks.find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
    // The proof has to come from the answer that earned the level.
    const quote = m && proof?.answer && theirs(m.quote, proof.answer) && !onWrong(m.quote, bad) && !touches(m.quote, proof.answer, bad) ? m.quote.trim().slice(0, 260) : (proof && ownWords(proof, bad)) ?? "";
    return { name, level: quote ? level : 0, next: (m?.next ?? "").trim().slice(0, 200), quote: level ? quote : "" };
  });
  // What he teaches at the end has to be true, and something they have not said. "Missing" is no place for their own words.
  const teach = r.missing.map((x) => bare(x).slice(0, 260)).filter(Boolean).filter((x, i, all) => !all.slice(0, i).some((y) => alike(x, y) >= 0.8)).slice(0, 5);
  const praise = r.good.filter((g) => theirs(g.quote, mine) && !onWrong(g.quote, bad) && !touches(g.quote, mine, bad) && ![g.quote, g.why].some((x) => /[?？]\s*$/.test(x))).slice(0, 3), none: Record<string, number> = {};
  const [p, had] = await Promise.all([
    judge(`Subject: ${c.field}. ${c.pages.length ? `Reference pages:\n${sheets(c.pages).slice(0, 5000)}` : ""}`, Object.fromEntries([...teach.map((x, i) => [`t${i}`, `Is this statement factually correct: ${x}`]), ...marks.flatMap((m, i) => (m.next ? [[`m${i}`, `Is this statement factually correct: ${m.next}`]] : [])), ...praise.map((g, i) => [`g${i}`, `A student said this. Is something in it factually wrong: ${g.quote}`]), ...praise.map((g, i) => [`q${i}`, `${ONLY_SURE}: ${g.quote}`]), ...marks.flatMap((m, i) => (m.quote ? [[`u${i}`, `${ONLY_SURE}: ${m.quote}`]] : [])), ["talk", `Is this feedback to a student on how easy it was to follow their own explanation, and not about the examiner: ${r.talk}`]])).catch(() => null),
    judge(`Everything a student said about ${c.title}:\n${own.slice(-14_000)}`, Object.fromEntries([...teach.map((x, i) => [`t${i}`, `${SAID_IT}: ${x}`]), ...marks.flatMap((m, i) => (m.next ? [[`m${i}`, `${SAID_IT}: ${m.next}`], [`y${i}`, `${A_FACT}: ${m.next}`]] : [])), ...teach.map((x, i) => [`z${i}`, `${A_FACT}: ${x}`])])).catch(() => null),
  ]);
  // "I don't know" is no proof. Then a claim of theirs that was right is, and without one the level goes too.
  marks.forEach((m, i) => { if ((p?.[`u${i}`] ?? 0) < 0.6) return; m.quote = levels.get(m.name)?.proof?.claims?.find((x) => x.ok === "right" && x.said !== m.quote && !onWrong(x.said, bad))?.said ?? ""; if (!m.quote) m.level = 0; });
  const before = ownTold(c.told).trim() && marks.some((m) => !m.level) ? await judge(`What a student told a friend about ${c.title}:\n${ownTold(c.told).slice(-14_000)}`, Object.fromEntries(marks.map((m, i) => [`e${i}`, `Does the student explain "${m.name}" here, at least in a simple way?`]))).catch(() => none) : none;
  // A question they answered with a reason is no challenge for next time. One they could not answer is.
  const good = isAsk(asksOne(r.next)) ? asksOne(r.next).slice(0, 260) : "", known = done.filter((t) => (t.depth ?? 0) > 1).map((t) => t.question), [same, stands] = good ? await Promise.all([known.length ? asksAgain([good], known).catch(() => [false]) : [false], rests([good], bad.slice(-6)).catch(() => [false])]) : [[false], [false]], again = same[0] || stands[0];
  // Each thing is told once: next to its topic, or in the list.
  const once = (x: string, i: number) => !marks.slice(0, i).some((m) => alike(x, m.next) >= 0.8);
  // If nobody could check what they said, nothing is called missing.
  const fresh = (k: string) => !!had && (p?.[k] ?? 1) >= 0.6 && (had[k] ?? 0) < 0.3 && (had[k.replace("m", "y").replace("t", "z")] ?? 1) >= 0.7;
  const tidy = (l: string[], n: number) => l.map((x) => x.trim().slice(0, 260)).filter(Boolean).slice(0, n);
  return {
    claims: read, depth: end?.depth, ...(put && { righted }),
    result: {
      marks: marks.map((m, i): Mark => ({ ...m, next: m.level < 4 && fresh(`m${i}`) && once(m.next, i) ? m.next : "", ...(!m.level && (before[`e${i}`] ?? 0) >= 0.6 && { before: true }) })), good: praise.filter((_, i) => (p?.[`g${i}`] ?? 0) < 0.7 && (p?.[`q${i}`] ?? 0) < 0.6).map((g) => ({ quote: g.quote.trim().slice(0, 260), why: g.why.trim().slice(0, 180) })).slice(0, 3),
      missing: teach.filter((x, i) => fresh(`t${i}`) && !marks.some((m, j) => m.level < 4 && fresh(`m${j}`) && alike(x, m.next) >= 0.8)).slice(0, 4), plan: tidy(steps(r.plan), 5), next: good && !again ? good : done.find((t) => t.depth === 0 && t.act !== "challenge")?.question.slice(0, 260) ?? "", talk: (p?.talk ?? 1) >= 0.4 ? r.talk.trim().slice(0, 260) : "",
      ...(mended.length && { mended: mended.map((x) => x.said) }),
    },
  };
}

/** What is this document about? Every idea keeps the exact words that prove it, or it is dropped. */
export async function readDocument(text: string, pages: string[]) {
  const ask = () => structured<{ title: string; field: string; ideas: { name: string; note: string; quote: string }[] }>(
    `A student will be examined on this document. It can be about any subject, and it can be a report, a textbook chapter or handwritten notes.
title: what it is about, 1 to 5 words. field: the subject it belongs to, like agriculture, history, physics or law.
ideas: the 6 to 12 most important ideas in it, spread over the whole document. name: 1 to 4 plain English words. note: the idea in one simple English sentence. quote: 5 to 25 words copied exactly from the document, letter for letter, that prove it.`, { "The document": text }, "document", obj({ title: must(), field: must(), ideas: many(obj({ name: must(), note: must(8), quote: must(12) }), 3, 12) }), 5000, 75_000);
  const r = await ask(), seen = new Set<string>();
  const ideas = r.ideas.flatMap((x) => {
    const page = pageOf(x.quote, pages), k = x.name.trim().toLowerCase();
    if (!page || !k || seen.has(k)) return [];
    seen.add(k);
    return [{ name: x.name.trim().slice(0, 50), note: x.note.trim().slice(0, 240), quote: x.quote.trim().slice(0, 240), page }];
  });
  return { title: r.title.trim().slice(0, 60), field: r.field.trim().slice(0, 40), ideas: ideas.slice(0, 12) };
}
