import "server-only";
import { asksAbout, check, doubting, NOT_SURE, onlyTrue, place, repeating, wrongs, type Checked } from "./facts.ts";
import { alike, capital, marked, onWrong, onward, sentence, settled, theirs, withSlips } from "./ground.ts";
import { friendly, phrases, style } from "./languages.ts";
import { repeats } from "./fresh.ts";
import { judge, many, must, structured } from "./sarvam.ts";
import { inTongue } from "./spoken.ts";
import { SAID_IT, single } from "./topic.ts";
import { second } from "./second.ts";
import type { Doubt, LangCode, Part, Review, Slip } from "./types.ts";
import { believes, rotten, untrue } from "./states.ts";
import { hasWord } from "./words.ts";

/** He asks at least this many times. One question is not a conversation. */
const LEAST = 3;

/** Putting something right may take him past the usual number of questions, but not far. */
const EXTRA = 2;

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
const tidy = (l: Part[]) => l.map((p) => ({ idea: capital(p.idea).slice(0, 70), how: p.how, why: capital(p.why).slice(0, 160) })).filter((p) => p.idea).slice(0, 6);

/** "So the light bends. But why?" becomes "But why?", so two questions are compared and not two whole lines. */
const onlyAsk = (line: string) => line.match(/[^.!?।]+[?？]\s*$/)?.[0].trim() ?? line;

/** The idea a question belongs to, if it belongs to one. */
const closest = (part: string, ideas: string[]) => ideas.map((x) => ({ x, n: alike(x, part) })).filter((y) => y.n >= 0.5).sort((a, b) => b.n - a.n)[0]?.x;

/**
 * Bun takes the explanation apart, says what he got, and asks about the hole that matters most.
 * The model offers three questions. A second check and code decide which one is asked, if any.
 */
export async function listen(c: { lang: LangCode; title?: string; turns: Said; not: string[]; most: number; left?: string[]; had?: Part[]; slips?: Slip[]; facts: Promise<Checked> }) {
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
Language of got, ask, idea and why: ${friendly(c.lang)}`, { "The whole conversation": talk(c.turns) }, "bun",
    obj({ title: must(), main: must(10), parts: partsOf, got: str, ...(c.left ? {} : { first: many(must(), 1, 7) }), gap: ASK, follow: ASK, other: ASK }), 2200, undefined, (o) => o.parts.length > 0);
  const first = (c.left ?? r.first ?? []).map((x) => capital(x).slice(0, 80)).filter(Boolean).slice(0, 7);
  const got = inTongue(r.got, c.lang) ? sentence(r.got).slice(0, 220) : "", off = c.not.map((w) => w.toLowerCase()), drafts = tidy(r.parts);
  // He opens with the biggest gap, follows up on the first answer once, and then goes back to what is still open.
  const asks = (asked.length === 1 ? [r.follow, r.gap, r.other] : [r.gap, r.other, r.follow]).map((x) => ({ ...x, ask: capital(marked(single(x.ask))).slice(0, 300) })).filter((x) => /[?？]$/.test(x.ask) && x.ask.split(/\s+/).length <= 24 && inTongue(x.ask, c.lang));
  const f = await c.facts; // it started together with the questions, so this is hardly a wait
  const told = f.slips.filter((x) => x.told || x.fixed), wrong = f.slips.map((x) => `"${x.wrong}"`).join(", ");
  const lines = [...asks.map((x) => x.ask), ...(f.ask ? [f.ask] : [])];
  const [p, same, old, bad, shaky] = await Promise.all([
    judge(`A conversation between a friend, who explains ${r.main}, and Bun, who listens.\n${talk(c.turns).slice(-14_000)}${f.note ? `\nBun: ${f.note}` : ""}`, {
      ...(last.split(/\s+/).length > 3 && got ? { got: `Is this supported by what the friend said, in any language or grammar: ${got}?` } : {}),
      ...Object.fromEntries(drafts.map((d, i) => [`p${i}`, `Did the friend explain how or why about "${d.idea}", and not only name it or state it?`])),
      ...Object.fromEntries(asks.flatMap((x, i) => [
        [`a${i}`, `Has Bun already asked about this same thing, or has it already been answered: ${x.ask}`],
        [`h${i}`, `Did the friend already give the answer to this question: ${x.ask}`],
        [`d${i}`, `Did the friend already say that they do not know this: ${x.ask}`],
        [`e${i}`, `Does this ask about one person's own case, or for an exact number or formula, instead of how the idea works in general: ${x.ask}`],
        [`f${i}`, `Does this only ask whether the friend said, explained or did something, and not about the subject itself: ${x.ask}`],
        ...(wrong ? [[`b${i}`, `The truth: ${f.slips.map((s) => s.fact).join(" ")} The friend once believed this, and it is wrong: ${wrong}. Does this question treat the wrong belief as true: ${x.ask}`]] : []),
        [`m${i}`, `Would the answer to this question help someone understand ${r.main} Question: ${x.ask}`],
      ])),
      ...(told.length ? Object.fromEntries(first.map((x, i) => [`l${i}`, `Is "${x}" only another way to say one of these wrong beliefs: ${told.map((s) => `"${s.wrong}"`).join(", ")}`])) : {}),
    }).catch((): Record<string, number> => ({})),
    repeats(lines, asked).catch(() => lines.map(() => false)),
    believes(asks.map((x) => x.ask), f.slips),
    rotten(lines),
    untrue(drafts.map((d) => d.idea), r.title, c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n")),
  ]);
  // Naming a thing is not explaining it, so "clear" needs a reason that was really given.
  const all = onward((c.had ?? []).map(({ off: _, ...x }) => x), drafts.map((d, i) => ({ ...d, ...(d.how === "clear" && (p[`p${i}`] ?? 1) < 0.5 && { how: "thin" as const }), ...(shaky[i] && { off: true as const }) }))), kept = c.had?.length ?? 0;
  const [placed, says] = await Promise.all([place(f.slips, all), repeating(f.slips, all.map((x) => x.idea))]);
  // A new part that only repeats a mistake they took back is left out, unless that mistake has no other place on the list.
  const stays = all.map((x, i) => i < kept || !f.slips[says[i]]?.fixed || placed.some((s) => s.fixed && s.idea === x.idea)), heard = all.filter((_, i) => stays[i]);
  const own = says.filter((_, i) => stays[i]);
  // A reason makes a part clear only when the part is true. One that looks false waits until he has checked it.
  const settledParts = withSlips(heard, placed).map((x, i): Part => {
    const { off, ...clean } = x, s = placed.some((s) => s.idea === heard[i].idea) ? undefined : placed[own[i]];
    if (s) return s.fixed ? { idea: s.name || x.idea, how: "clear", why: s.fact } : { ...clean, how: "wrong", why: s.fact };
    return off && x.how !== "wrong" && x.idea === heard[i].idea ? { ...clean, how: x.how === "lost" ? "lost" : "thin", why: x.how === "clear" ? NOT_SURE : x.why, off: true } : clean;
  });
  // When nothing could be checked this time, what is new is not clear either.
  const parts = (await doubting(settledParts, f.unsure ?? [])).map((x): Part => (f.blind && x.how === "clear" && !c.had?.some((h) => h.idea === x.idea && h.how === "clear") ? { ...x, how: "thin", why: NOT_SURE, off: true } : x));
  // A part that was put right has a new name now, and its slip has to follow it.
  const slips = placed.map((x) => { const i = heard.findIndex((h) => h.idea === x.idea); return i >= 0 ? { ...x, idea: parts[i].idea } : x; });
  // What he has put right is off the list, or he comes back later and asks why the wrong thing happens.
  const gone = first.map((x, i) => settled(x, told) || (p[`l${i}`] ?? 0) >= 0.5), left = first.filter((x, i) => !gone[i] && !parts.some((y) => y.how === "clear" && alike(y.idea, x) >= 0.5)), done = first.filter((_, i) => gone[i]);
  // A question has to be new and to the point. The best one is about something from the start that he never asked about, that he did not get, and that matters.
  const weak = parts.filter((x) => x.how !== "clear"), no = (k: string, i: number) => (p[`${k}${i}`] ?? 0) < 0.5;
  const rated = asks.map((x, i) => {
    const idea = closest(x.part, left), open = !!idea, hole = weak.some((w) => alike(w.idea, x.part) >= 0.5), m = p[`m${i}`] ?? 0.7;
    const doubted = parts.some((y) => y.off && (alike(y.idea, x.part) >= 0.5 || alike(y.idea, x.ask) >= 0.6)), sound = no("b", i) && !old[i] && !bad[i] && !doubted && (p[`h${i}`] ?? 0) < 0.6 && !(!open && closest(x.part, done));
    return { ...x, idea, open, fair: sound && !same[i] && no("d", i) && no("f", i), score: m + (open ? 0.4 : 0) + (hole ? 0.2 : 0) - (p[`a${i}`] ?? 0) / 2, ok: sound && !same[i] && no("a", i) && no("d", i) && no("f", i) && (p[`e${i}`] ?? 0) < 0.45 && m >= 0.4 };
  }).sort((x, y) => y.score - x.score), good = rated.filter((x) => x.ok);
  // His second question may follow up on the first answer. After that he only goes back to what they told him first, so he cannot run after one thread and forget the rest.
  const pick = asked.length > 1 && left.length ? good.find((x) => x.open) : good[0];
  // He stops when he has asked enough and it is all clear, or when anything more would be a repeat.
  const fixes = Math.min(EXTRA, c.slips?.reduce((n, x) => n + x.told, 0) ?? 0), n = asked.length - fixes, over = n >= c.most || (!weak.length && asked.length >= (pick ? LEAST - 1 : 1));
  type Next = { ask: string; word: string; idea?: string };
  const more = over || pick ? [] : await another(c, asked, parts, left, f.slips);
  // Nobody explains a whole topic to a friend who then asks nothing. So the checks get looser, and the last way out is a line written by hand.
  const plain = (): Next | undefined => {
    const near = (x: string) => Math.max(0, ...asked.map((a) => alike(x, a)));
    const idea = [...left, ...weak.map((x) => x.idea)].filter((x) => !settled(x, f.slips) && !parts.some((y) => (y.off || y.how === "wrong") && alike(y.idea, x) >= 0.5)).sort((x, y) => near(x) - near(y))[0];
    return idea ? { ask: phrases(c.lang).bun(idea), word: "", idea } : undefined;
  };
  const some = (): Next | undefined => rated.find((x) => x.fair) ?? more[0] ?? plain();
  let next: Next | undefined = over ? undefined : pick ?? more.find((x) => x.ok) ?? (asked.length < LEAST || n < LEAST - 1 ? some() : undefined);
  // A wrong point comes before any other question. After it he asks something that needs the right fact.
  const fix = f.kind === "fix" && c.most > 0 && asked.length < c.most + EXTRA;
  if (fix) next = f.ask && !same[asks.length] && !bad[asks.length] ? { ask: f.ask, word: "" } : next ?? some();
  // A part that only looks false is asked about too, and checked at the next turn. One that nobody could check is only checked.
  const unsure: Doubt[] = [...(f.unsure ?? []), ...parts.filter((x, i) => (settledParts[i].off || (f.blind && x.off)) && !(f.unsure ?? []).some((d) => alike(d.means, x.idea) >= 0.5)).map((x): Doubt => ({ said: x.idea, means: x.idea, ok: f.blind ? "unsure" : "wrong", part: true }))].slice(0, 5);
  // Not sure is not a yes. He asks why, at most twice in a talk and never twice in a row, and their answer is checked again.
  const doubt = !fix && c.most > 0 && asked.length < c.most + EXTRA && unsure.filter((d) => d.asked).length < 2 && !unsure.some((d) => asksAbout(d, c.turns.filter((t) => t.who === "bun").at(-1)?.text ?? "")) ? unsure.find((d) => !d.asked && !d.part) : undefined;
  if (doubt) next = { ask: phrases(c.lang).doubt(doubt.said.replace(/[.!?।,\s]+$/, "")), word: "" };
  const ask = next?.ask ?? "", word = (ask && !fix && !doubt && pick?.word.trim()) || "";
  const note = ask && (fix || f.kind === "add") ? f.note : "";
  return {
    title: r.title.trim().slice(0, 50), parts, slips, unsure: unsure.map((d) => (d === doubt ? { ...d, asked: true as const } : d)),
    ...(note ? { kind: f.kind } : !ask && f.kind === "add" && f.note ? { tip: f.note } : {}),
    // He does not say that he got something he is not sure about.
    got: note || (!doubt && !unsure.some((d) => Math.max(alike(d.means, got), alike(d.said, got)) >= 0.6) && (p.got ?? 0) >= 0.7 && !off.some((w) => got.toLowerCase().includes(w)) ? got : ""),
    // What he has still not asked about. The app hands this back next time, so he never has to remember it.
    left: left.filter((x) => x !== (next?.idea ?? null)),
    ask, word: word && word.length < 40 && hasWord(talk(c.turns), word) ? word : undefined,
  };
}

/** None of his questions was good enough, so he looks at what he has not asked about and tries once more. Best first. ok: it passed every check. */
async function another(c: { lang: LangCode; turns: Said; not: string[] }, asked: string[], parts: Part[], left: string[], slips: Slip[]): Promise<{ ask: string; word: string; idea?: string; ok: boolean }[]> {
  const weak = parts.filter((p) => p.how !== "clear"), about = left.length ? left : (weak.length ? weak : parts).map((p) => p.idea);
  const r = await structured<{ questions: { part: string; ask: string }[] }>(
    `${BUN}

Ask your friend something new about what they explained. You have not asked about these yet: ${about.map((x) => `"${x}"`).join(", ")}. Leave out what they said they do not know, and their own example. If they could not answer your last question, leave that point and ask something easier about a different one.${slips.length ? ` These things are true: ${slips.map((s) => s.fact).join(" ")} Never ask as if something else were true.` : ""}
You already asked: ${asked.map((a) => `"${a}"`).join(" ")} Stay away from all of these, also in other words.
- questions: 3 different questions. part: the thing it is about, copied exactly from the list. ask: one sentence, at most 18 words, about how it works, why it matters or what would happen.
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "more", obj({ questions: many(obj({ part: must(), ask: must(8) }), 1, 3) }), 700).catch(() => ({ questions: [] }));
  const all = r.questions.map((q) => ({ part: q.part, ask: capital(marked(single(q.ask))).slice(0, 300) })).filter((q) => /[?？]$/.test(q.ask) && inTongue(q.ask, c.lang));
  if (!all.length) return [];
  // These have to pass too: about what the friend really said, not answered yet, and not resting on something wrong.
  const [p, same, old, bad] = await Promise.all([
    judge(`A friend explains something to Bun.\n${talk(c.turns).slice(-14_000)}`, Object.fromEntries(all.flatMap((q, i) => [
      [`s${i}`, `Is this question about something the friend talked about: ${q.ask}`],
      [`a${i}`, `Has Bun already asked about this same thing, or has the friend already answered it: ${q.ask}`],
      [`h${i}`, `Did the friend already give the answer to this question: ${q.ask}`],
      [`d${i}`, `Did the friend already say that they do not know this: ${q.ask}`],
      ...(slips.length ? [[`b${i}`, `The truth: ${slips.map((s) => s.fact).join(" ")} The friend once believed this, and it is wrong: ${slips.map((s) => `"${s.wrong}"`).join(", ")}. Does this question treat the wrong belief as true: ${q.ask}`]] : []),
    ]))).catch((): Record<string, number> => ({})),
    repeats(all.map((q) => q.ask), asked).catch(() => all.map(() => false)),
    believes(all.map((q) => q.ask), slips),
    rotten(all.map((q) => q.ask)),
  ]);
  return all.flatMap((q, i) => (same[i] || old[i] || bad[i] || (p[`b${i}`] ?? 0) >= 0.5 ? [] : [{ ask: q.ask, word: "", idea: closest(q.part, left), ok: (p[`s${i}`] ?? 1) >= 0.5 && (p[`a${i}`] ?? 0) < 0.5 && (p[`h${i}`] ?? 0) < 0.6 && (p[`d${i}`] ?? 0) < 0.5 }]))
    .sort((x, y) => Number(y.ok) - Number(x.ok));
}

/** Bun tells it back from the student's words alone. Anything the student never said is thrown away. */
export async function tellBack(c: { lang: LangCode; title?: string; turns: Said; not: string[]; slips: Slip[]; unsure?: Doubt[] }): Promise<{ lines: string[]; open: string[] }> {
  const said = c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n");
  const facts = c.slips.map((s) => s.fact).join(" "), unsure = c.unsure ?? [];
  const r = await structured<{ lines: string[] }>(
    `${BUN}

Your friend explained something to you. Tell it back to them: 3 to 6 lines, each one short sentence of at most 15 words. Cover all their main ideas, in the order that makes sense, with their reasons and examples. Use only what they said. If something was unclear, leave it out.${c.slips.length ? ` These things were not true: ${c.slips.map((s) => `"${s.wrong}"`).join(", ")}. Never tell them back. Say the right fact in their place: ${facts}` : ""}${unsure.length ? ` You are not sure that these are true, so leave them out: ${unsure.map((d) => `"${d.means}"`).join(", ")}.` : ""}${c.not.length ? ` Never use these misheard words: ${c.not.join(", ")}.` : ""} No ending or moral of your own. Only the subject itself, never about your friend or what they did not know. Never a question. Do not say "you said".
${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "back", obj({ lines: many(must(5), 2, 6) }), 1500);
  const lines = [...new Set(r.lines.map((l) => l.trim().slice(0, 240)).filter((l) => l && !/[?？]$/.test(l)))].slice(0, 6); // his own question is not something they said
  // What he says back as understood has to be true too, and every line is asked about. If nobody can answer, he is not sure.
  const [p, w, other] = !lines.length ? [{} as Record<string, number>, {} as Record<string, number>, null] : await Promise.all([judge(`A friend said: ${said.slice(-14_000)}${facts ? `\nLater they agreed on: ${facts}` : ""}`, Object.fromEntries(lines.flatMap((l, i) => [[`l${i}`, `Is this supported by what was said, in any language or grammar: ${l}?`], ...[...c.slips.map((s) => s.wrong), ...unsure.map((d) => d.means)].map((x, k) => [`w${i}_${k}`, `Does this line repeat this wrong idea: ${x} Line: ${l}`])]))), wrongs(c.title ?? "", lines), second(c.title ?? "", "", said, lines.map((l) => ({ said: l, meaning: l })), 4000)]);
  const mine = lines.map((_, i) => p[`l${i}`] >= 0.6), again = lines.map((_, i) => [...c.slips, ...unsure].some((_, k) => (p[`w${i}_${k}`] ?? 0) >= 0.6));
  const off = lines.map((_, i) => { const x = w[`x${i}`], o = other?.[i]?.student; return o === "wrong" || (x === undefined ? !o : x >= (o === "right" ? 0.85 : 0.6)); });
  return { lines: lines.filter((_, i) => mine[i] && !again[i] && !off[i]), open: [...unsure.map((d) => d.said), ...lines.filter((l, i) => mine[i] && !again[i] && off[i] && !unsure.some((d) => alike(d.means, l) >= 0.6))].slice(0, 4) };
}

/** What worked, where he got lost, and a better way to tell it. The order and content come from this explanation, never from a list of tips. */
export async function review(c: { lang: LangCode; title: string; turns: Said; slips: Slip[]; had: Part[]; unsure?: Doubt[] }): Promise<{ parts: Part[]; slips: Slip[]; review: Review }> {
  const said = c.turns.filter((t) => t.who === "you").map((t) => t.text).join("\n");
  const r = await structured<{ parts: Part[]; good: Review["good"]; add: { idea: string; fact: string }[]; plan: string[]; start: string }>(
    `${BUN}

The topic: ${c.title}. Now help your friend explain it better to the next person. You have read about it by now, so you may teach. Only talk about the explanation, not about the person.${c.slips.length ? ` These things they said are not true: ${c.slips.map((s) => `"${s.said}". Really: ${s.fact}`).join(" ")} Never praise or repeat them. Use the right fact.` : ""}${c.unsure?.length ? ` These may not be true, so never praise, repeat or build on them: ${c.unsure.map((d) => `"${d.means}"`).join(", ")}.` : ""} Put real content in every field.
Language of everything you write, except quotes: ${style(c.lang)}
- ${PARTS}${c.had.length ? ` You already split it into these, so use exactly these names: ${c.had.map((x) => `"${x.idea}"`).join(", ")}.` : ""}
- good: 1 to 3 moments that made you understand. quote: 4 to 25 words copied exactly from a "Friend:" line. why: why it worked for you, at most 14 words.
- add: 2 to 5 real points to add next time. One for each idea that is "thin" or "lost", and 1 or 2 important ones about this topic that they never mentioned. idea: the exact name of the part it belongs to, or "new". fact: the point itself with its reason, a true full sentence they could say aloud, at most 24 words. Never "you should explain" or "add more about", but the content.
- plan: the order to tell it next time, 3 to 5 steps. Each step says the actual content from this topic, at most 14 words: the thing itself and what follows from it. Never general advice, and never "explain" or "tell".
- start: two or three sentences they could open with, built from their own best words and examples, easy to say aloud. Add no fact they did not say, except a right fact given above.
Remember the language: ${style(c.lang)}`, { "The whole conversation": talk(c.turns) }, "review",
    obj({ parts: partsOf, good: list(obj({ quote: must(), why: must() })), add: many(obj({ idea: must(), fact: must(12) }), 1, 5), plan: many(must(5), 2, 5), start: must(20) }), 3000);
  const cut = (s: string, n = 220) => s.trim().slice(0, n), parts = c.had.length ? c.had : tidy(r.parts), slips = await place(c.slips, parts);
  const good = r.good.filter((g) => theirs(g.quote, said) && !onWrong(g.quote, c.slips)), add = r.add.map((a) => ({ idea: parts.find((x) => alike(x.idea, a.idea) >= 0.6)?.idea ?? "", fact: cut(a.fact, 260) })).filter((a) => parts.find((x) => x.idea === a.idea)?.how !== "clear"), plan = r.plan.map((x) => cut(x)).filter(Boolean), start = cut(r.start, 500);
  // He is teaching now, so everything he says is checked first. A line that fails is left out.
  const [ok, had] = await Promise.all([
    onlyTrue(c.title, [...good.map((g) => g.quote), ...add.map((a) => a.fact), ...plan, start], good.length),
    // "Add this" is no place for what they already told him.
    add.length ? judge(`Everything a student said about ${c.title}:\n${said.slice(-14_000)}`, Object.fromEntries(add.map((a, i) => [`h${i}`, `${SAID_IT}: ${a.fact}`]))).catch(() => null) : null,
  ]);
  const shaky = (x: string) => !!c.unsure?.some((d) => alike(d.means, x) >= 0.7 || theirs(d.said, x) || theirs(x, d.said));
  const kept = <T,>(l: T[], from: number) => l.filter((_, i) => ok[from + i]), steps = kept(plan, good.length + add.length);
  return {
    parts: await doubting(withSlips(parts, slips), c.unsure ?? []), slips,
    review: {
      good: kept(good, 0).filter((g) => !shaky(g.quote)).map((g) => ({ quote: cut(g.quote, 260), why: cut(g.why) })).slice(0, 3),
      add: add.filter((_, i) => ok[good.length + i] && had && (had[`h${i}`] ?? 0) < 0.3).slice(0, 5), plan: steps.filter((x) => !shaky(x)).slice(0, 5), start: ok.at(-1) && !shaky(start) ? start : "",
    },
  };
}

export { check };
