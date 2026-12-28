import "server-only";
import { alike, ownPart, sentence, theirs } from "./ground.ts";
import { friendly, lang } from "./languages.ts";
import { SAID } from "./logic.ts";
import { judge, many, must, structured, unless } from "./sarvam.ts";
import { second } from "./second.ts";
import { states } from "./states.ts";
import { isAsk, opinion, single } from "./topic.ts";
import type { Claim, LangCode, Part, Slip } from "./types.ts";

type Said = { who: "you" | "bun"; text: string }[];
export type Checked = { slips: Slip[]; /** What Bun says before his question: a wrong point put right, or the point they left out. */ note: string; kind?: "fix" | "add"; ask: string };

const str = { type: "string", maxLength: 300 };
const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const talk = (turns: Said) => turns.map((t) => `${t.who === "you" ? "Student" : "Bun"}: ${t.text}`).join("\n").slice(-12_000);
const some = (x: string) => (/[\p{L}]/u.test(x) && !/^(no|none|nothing|n\/a)\b/i.test(x.trim()) ? x.trim() : "");
/** He says a wrong thing is wrong, and once more if they hold on to it. Then he lets it go, and it is in the list at the end. */
const TELL = 2;
const NOT_WRONG = "Simplified but basically true is right. An opinion, a story or something from their own life is right. An odd word is probably a mishearing of a word that sounds like it, and that is never wrong.";

/**
 * Is what they just said true? A friend who nods at everything is no help.
 * The model reads the claims, Prism and a model from outside Sarvam each give their own opinion, and the real fact has to be written before anyone is told they are wrong.
 */
export async function check(c: { lang: LangCode; title?: string; turns: Said; slips: Slip[]; not: string[]; /** Parts of the earlier explanation that looked false and were not checked yet. */ doubts?: string[]; /** A last telling, all of it once more. */ again?: boolean }): Promise<Checked> {
  const said = ownPart(c.turns.at(-1)!.text), asked = c.turns.at(-2)?.who === "bun" ? c.turns.at(-2)!.text : "", none: Record<string, number> = {};
  const quiet: Checked = { slips: c.slips, note: "", ask: "" };
  if (said.trim().split(/\s+/).length < 2) return quiet;
  const r = await structured<{ field: string; claims: { said: string; meaning: string; truth: string; ok: Claim["ok"] }[]; gap: string }>(
    `You check facts for a student who is explaining something out loud. ${c.title ? `The topic: ${c.title}. ` : ""}They speak an Indian language mixed with English, and the words come from speech recognition. Put real content in every field.
- field: the school or college subject this belongs to.
- claims: up to 7 separate things they state about the subject in their newest message, also small ones, and also when they give a wrong cause or mix two things up. A question or "I don't know" is not a claim. said: 3 to 16 words copied exactly from the message${c.lang !== "en" ? `, every letter as it is there: ${lang(c.lang).english} stays in ${lang(c.lang).script} letters, never in the letters of another language` : ""}. meaning: the claim as one plain English sentence that makes sense alone, with the condition or cause they gave for it, exactly as they mean it, also when it is wrong. truth: what is really true about exactly this, one plain English sentence. ok: "right", "wrong" or "unsure". ${NOT_WRONG} "wrong" only if a textbook would clearly say something else. Judge each claim alone: a true thing that follows after a wrong start is still right.
- gap: ${asked ? `Bun asked them: ${asked} The one fact or reason that a full answer to this needs and that they have not said, one plain English sentence. If they do not know, the answer itself. If they answered it well, write "none".` : `write "none".`}`,
    { "The conversation before": talk(c.turns.slice(0, -1)) || "Nothing yet.", "Their newest message": said }, "facts",
    obj({ field: must(), claims: { type: "array", maxItems: 7, items: obj({ said: must(), meaning: must(), truth: must(), ok: { type: "string", enum: ["right", "wrong", "unsure"] } }) }, gap: str }), 2000, undefined, (o) => !o.claims.length || o.claims.some((x) => theirs(x.said, said))).catch(unless(null));
  if (!r) return quiet;
  const lines = said.split(/(?<=[.!?।])\s+/).filter((x) => !/[?？]\s*$/.test(x)).slice(0, 30), stated = lines.join(" ");
  const now = r.claims.filter((x, i, all) => theirs(x.said, stated) && !c.not.some((w) => x.said.includes(w)) && !all.slice(0, i).some((y) => theirs(x.said, y.said) || theirs(y.said, x.said))), gap = asked ? some(r.gap) : "";
  const doubts = (c.doubts ?? []).filter((d) => !now.some((x) => alike(x.meaning, d) >= 0.6) && !c.slips.some((s) => alike(s.wrong, d) >= 0.6)).slice(0, 3);
  // If they took it back by themselves, there is nothing left to put right. Putting another mistake right is not taking this one back: real ones scored 0.88 or more, the others 0.76 or less.
  const gone = doubts.length ? await judge(`Everything a student said, in order:\n${c.turns.filter((t) => t.who === "you").map((t) => ownPart(t.text)).join("\n").slice(-12_000)}`, Object.fromEntries(doubts.map((d, i) => [`t${i}`, `Does the student say later that exactly this is not so: ${d}`]))).catch(() => none) : none;
  const claims = [...now, ...doubts.filter((_, i) => (gone[`t${i}`] ?? 0) < 0.82).map((d) => ({ said: d, meaning: d, truth: "", ok: "wrong" as const }))];
  const open = c.slips;
  const p = await judge(`Subject: ${r.field}.${asked ? `\nBun asked: ${asked}` : ""}\nThe student said: ${said}`, {
    ...Object.fromEntries(claims.map((x, i) => [`w${i}`, `The student claims this: ${x.meaning} Is the claim factually wrong? Simplified but basically true is not wrong.`])),
    ...Object.fromEntries(claims.map((x, i) => [`o${i}`, `Is this true on its own, as it stands: ${x.said}`])),
    // Once "they remember the germ" was read as "they remember it for speech recognition", and he corrected that.
    ...Object.fromEntries(claims.map((x, i) => [`r${i}`, `Is this a fair reading of what the student said, with nothing added that they did not say: ${x.meaning}`])),
    // "Only a weakened virus is given" is them putting it right, not a new mistake about the word "only".
    ...(open.length ? Object.fromEntries(claims.map((x, i) => [`y${i}`, `Truth: ${open.map((s) => s.fact).join(" ")} Does this claim say the same as that truth, or part of it, in simpler words: ${x.meaning}`])) : {}),
    ...Object.fromEntries(open.flatMap((s, i) => [ // also the ones they put right, because people slip back
      [`f${i}`, `Earlier the student had this mistake: ${s.wrong} Does the student now say or accept that it is the other way? Details they leave out and other mistakes do not matter.`],
      [`k${i}`, `Does the student still claim this: ${s.wrong}`],
    ])),
    ...(asked ? { lost: "Does the student say that they do not know, forgot or cannot answer what Bun asked?" } : {}),
    ...(gap ? { gap: `Did the student already say this, in any language: ${gap}`, part: `Is this needed to answer what Bun asked: ${gap}` } : {}),
  }).catch(unless(none));
  const of = (k: string, i: number) => p[`${k}${i}`] ?? 0;
  const agrees = claims.some((_, i) => of("y", i) >= 0.85);
  const before = c.slips.map((s, i) => (of("k", i) >= 0.7 && of("f", i) < 0.5 ? { ...s, fixed: false } : of("f", i) >= (agrees ? 0.4 : 0.6) && of("k", i) < 0.6 ? { ...s, fixed: true } : s));
  // Something looks wrong to one of them, so the outside model is asked about exactly that. It has to agree before anyone is told they are wrong. Without its answer: both checks together, or Prism alone when it is very sure.
  const reads = (i: number) => i >= now.length || (p[`r${i}`] ?? 1) >= 0.35;
  const odd = claims.filter((x, i) => reads(i) && of("y", i) < 0.7 && (x.ok === "wrong" || of("w", i) >= 0.6)), other = await second(r.field, asked, said, odd);
  const third = (x: (typeof claims)[number]) => other?.[odd.indexOf(x)];
  const bad = (x: (typeof claims)[number], i: number) => opinion(x.ok, p[`w${i}`], third(x)?.student).ok === "wrong" || (!other && of("w", i) >= 0.85);
  const found = claims.flatMap((x, i) => (reads(i) && of("y", i) < 0.7 && bad(x, i) ? [{ said: x.said.trim(), wrong: x.meaning.trim(), truth: third(x)?.truth || x.truth.trim(), sure: !!other, alone: of("o", i) >= 0.85 }] : []));
  // "The sky looks blue in the day" is true. The mistake sits in the next sentence, so it is pinned there.
  const spoken = found.filter((x) => !doubts.includes(x.said)), pinned = spoken.some((x) => !x.alone) ? spoken.filter((x) => !x.alone) : spoken;
  const every = c.turns.filter((t) => t.who === "you").flatMap((t) => ownPart(t.text).split(/(?<=[.!?।])\s+/)).slice(0, 30);
  const fresh = await Promise.all([...pinned, ...found.filter((x) => doubts.includes(x.said))].map(async (x) => {
    const old = doubts.includes(x.said), lines = old ? every : stated.split(/(?<=[.!?।])\s+/);
    if (!old && (!x.alone || lines.length < 2)) return x;
    const p = await judge(`The student said: ${lines.join(" ")}`, Object.fromEntries(lines.map((l, i) => [`l${i}`, OLD(l, x)]))).catch(() => none);
    const top = lines.map((l, i) => ({ l, n: p[`l${i}`] ?? 0 })).sort((a, b) => b.n - a.n)[0];
    return top.n >= 0.5 ? { ...x, said: top.l.trim() } : x;
  }));
  // Saying the same wrong thing again is holding on to it, not a second mistake.
  const held = before.filter((s, i) => !s.fixed && s.told > 0 && (of("k", i) >= 0.6 || fresh.some((x) => alike(x.wrong, s.wrong) >= 0.6)));
  // One mistake drags others along. Once it is put right, the ones that rest on the same fact are gone too, unless they say them again. Another mistake stays, and it is next.
  const cured = (x: Slip) => before.some((s, i) => s.fixed && !c.slips[i].fixed && alike(s.fact, x.fact) >= 0.6), live = before.filter((s, i) => (c.again ? s.fixed || of("k", i) >= 0.5 : s.told || s.fixed || !cured(s) || of("k", i) >= 0.6));
  const news = fresh.filter((x, i) => !fresh.slice(0, i).some((y) => alike(x.wrong, y.wrong) >= 0.8)).filter((x) => !before.some((s) => alike(x.wrong, s.wrong) >= (held.includes(s) ? 0.4 : 0.6)));
  const waiting = live.filter((s) => !s.fixed && !s.told);
  const again = held.find((s) => s.told < TELL);
  // While they argue about one thing, the rest of what they say is mostly the same mistake in other words.
  const todo: (Slip & { sure?: boolean })[] = (again ? [again] : news.length ? news.map((x) => ({ said: x.said, wrong: x.wrong, fact: x.truth, told: 0, sure: x.sure })) : waiting.slice(0, 1)).slice(0, 5);
  if (todo.length) {
    let put = await putRight(c.lang, r.field, c.turns, todo, again);
    // Now and then his new line is too close to the last one, and then he let it go without a word: 2 of 16. So he looks for another once.
    if (again && !put.some(Boolean)) put = await putRight(c.lang, r.field, c.turns, todo, again, true);
    const first = put.find(Boolean);
    const known = live.map((s) => { const i = todo.indexOf(s); return i >= 0 && put[i] && put[i] === first ? { ...s, told: s.told + 1 } : s; });
    const added = todo.flatMap((s, i) => (before.includes(s) || !put[i] ? [] : [{ said: s.said.slice(0, 200), wrong: s.wrong.slice(0, 240), fact: put[i]!.fact, name: put[i]!.name, told: put[i] === first ? 1 : 0 }]));
    const slips = [...known, ...added].slice(0, 8);
    if (first) return { slips, note: first.line, kind: "fix", ask: first.ask };
    return { ...quiet, slips };
  }
  const lost = (p.lost ?? 0) >= 0.6;
  // They could not answer, or left out the main reason. He gives it to them instead of only saying it is not clear.
  if (asked && !held.length && (lost || (gap && (p.gap ?? 1) < 0.35 && (p.part ?? 0) >= 0.6))) return { slips: live, note: await point(c.lang, r.field, asked, gap), kind: "add", ask: "" };
  return { ...quiet, slips: live };
}

const wrongs = (field: string, lines: string[]) => judge(`Subject: ${field}.`, Object.fromEntries(lines.map((l, i) => [`x${i}`, `Is something in this factually wrong, in the fact or in the reason it gives: ${l}`]))).catch((): Record<string, number> => ({}));

/** Bun says what is really true and why, and then asks something that makes them use it. Null when he turns out not to be sure. */
async function putRight(lang: LangCode, field: string, turns: Said, slips: (Slip & { sure?: boolean })[], again?: Slip, retry = false): Promise<({ fact: string; name: string; line: string; ask: string } | null)[]> {
  const mine = turns.filter((t) => t.who === "bun").at(-1)?.text ?? "";
  const r = await structured<{ fixes: { n: number; really: string; verdict: "right" | "wrong" | "unsure"; fact: string; name: string; line: string; ask: string }[] }>(
    `You are Bun, a warm and honest friend who has checked the facts in ${field || "this subject"}. Your friend explained something, and some of it does not look right. You do not nod along. You say it kindly and plainly, with the reason, and you do not give in when they are wrong.
Look at each of these, in this order:
${slips.map((s, i) => `${i + 1}. They said "${s.said}", which means: ${s.wrong} A first check says: ${s.fact}${s === again ? ` You have told them this already and they still hold on to their version. Do not repeat this line of yours: ${mine} Answer the reason they just gave, with a new, simpler reason or an everyday comparison.${retry ? " Your last try said the same as before in almost the same words. Start from one thing they can see or try at home that goes against their version, and only then say the right fact." : ""}` : ""}`).join("\n")}
- fixes: one for each separate mistake. Leave out one that only follows from another. n: its number in the list above.
  really: what is true and why, one plain English sentence. A date, a name, a number or a rule needs no reason: give one only if you are sure of it, never make one up. verdict: is what your friend said right or wrong? "wrong" only if a textbook would clearly disagree with your friend. ${NOT_WRONG}
  line: what you say to them, one or two short sentences, at most 28 words. Name what they said, then what is really true, and why if "really" gives a reason. No greeting, no question, no "sorry", no praise.
  fact: the right fact, with the reason if "really" gives one, as one short full sentence that makes sense alone, at most 20 words, in the same language as line.
  name: the right idea in 2 to 5 words, as a short title, in the same language.
  ask: one question of at most 16 words, built on the right fact and never on their mistake, that they can only answer by using the right fact, about how or why. Never ask whether they understood, never "can you tell me", and never something "line" has already answered.
Language of fact, name, line and ask: ${friendly(lang)}`, { "The whole conversation": talk(turns) }, "right",
    obj({ fixes: many(obj({ n: { type: "integer" }, really: must(8), verdict: { type: "string", enum: ["right", "wrong", "unsure"] }, line: must(8), fact: must(6), name: must(), ask: must(8) }), 1, slips.length) }), 1800).catch(unless({ fixes: [] }));
  // With one mistake to look at, it sometimes gives it the number it had in the student's message.
  const all = slips.map((_, i) => (slips.length === 1 ? r.fixes[0] : r.fixes.find((x) => x.n === i + 1)));
  // His line repeats their wrong words, so it can't be checked like a plain fact: "you said cold water, but" looked false 0.96.
  // "You said low light gives less heat, but really low light gives less heat." If they already said the right thing, there is nothing to put right.
  const echo = Promise.all(all.map((x, i) => (x ? states(slips[i].wrong, [x.really]).then(([n]) => n >= SAID, () => false) : false)));
  const p = await judge(`Subject: ${field}.`, Object.fromEntries(all.flatMap((x, i) => (x ? [
    [`x${i}`, `Is something in this factually wrong, in the fact or in the reason it gives: ${x.fact}`],
    [`c${i}`, `A student claimed: ${slips[i].wrong} A friend corrected them: ${x.line} Is the correction right, and the student wrong?`],
    [`q${i}`, `The truth: ${x.fact} Does this question treat the opposite as true, or make no sense next to the truth: ${x.ask}`],
    // "A weak germ does not make you ill" is not put right with "antibodies bind to germs". Both are true.
    [`k${i}`, `A student said: "${slips[i].wrong}" A textbook says: "${x.really}" Does the textbook show that the student is wrong?`],
    [`g${i}`, `Bun says: ${x.line} Does Bun say two things that do not fit together, both as facts, and never say that the first one is wrong or that the friend said it?`],
  ] : [])))).catch(unless<Record<string, number>>({}));
  const same = await echo;
  // Told again in the same words, it is a script and not a friend. Then he says the fact. If that is close to it too, he looks once more, and only the very same sentence is left out.
  const says = (x: NonNullable<(typeof all)[number]>, i: number) => ((p[`g${i}`] ?? 0) >= 0.55 ? [x.fact] : [x.line, x.fact]).find((l) => !again || (retry ? !mine.includes(l.trim()) : alike(l, mine) < 0.8));
  return all.map((x, i) => (x?.verdict === "wrong" && says(x, i) && !same[i] && (p[`k${i}`] ?? 1) >= 0.75 && (p[`x${i}`] ?? 1) < 0.6 && (slips[i].sure || (p[`c${i}`] ?? 0) >= 0.5) ? { fact: x.fact.trim().slice(0, 260), name: x.name.trim().slice(0, 70), line: sentence(says(x, i)!.trim().replace(/[?？]+$/, ".")).slice(0, 360), ask: isAsk(single(x.ask)) && (p[`q${i}`] ?? 0) < 0.6 ? single(x.ask).slice(0, 260) : "" } : null));
}

/** The one point their answer was missing, said the way a friend would. "" when it does not pass the check. */
async function point(lang: LangCode, field: string, asked: string, gap: string): Promise<string> {
  const good = (x: string) => !/[?？]/.test(x) && x.split(/\s+/).length <= 36;
  const r = await structured<{ line: string }>(
    `You are Bun, a warm friend who has read about ${field || "this subject"}. Two friends are talking about it, and this question came up: ${asked}
- line: the answer to that question with its reason, one or two short sentences, at most 26 words. Write only the fact about the subject. Simple words, and no technical term that a beginner would not know. No greeting, no praise, no question, and nothing about a friend, about you, or about who knew it.
Language of line: ${friendly(lang)}`, gap ? { "The fact to say, in the language above": gap } : {}, "point", obj({ line: must(8) }), 500, undefined, (o) => good(o.line)).catch(() => ({ line: "" }));
  const line = good(r.line) ? r.line.trim().slice(0, 320) : "";
  return line && ((await wrongs(field, [line])).x0 ?? 0) < 0.6 ? line : "";
}

/** Which part of the explanation does a wrong point sit in? None, when no part is really about it, because a true part must not be marked wrong. */
export async function place(slips: Slip[], parts: Part[]): Promise<Slip[]> {
  const loose = slips.filter((s) => !parts.some((x) => x.idea === s.idea));
  if (!loose.length || !parts.length) return slips;
  const p = await judge(`Parts of an explanation: ${parts.map((x) => x.idea).join("; ")}`, Object.fromEntries(loose.flatMap((s, i) => parts.flatMap((x, k) => [[`o${i}_${k}`, OLD(x.idea, s)], ...(s.fixed ? [] : [
    [`s${i}_${k}`, `Does "${s.said}" (${s.wrong}) belong to the part "${x.idea}"?`],
    [`e${i}_${k}`, `Is the wrong idea "${s.wrong}" an answer to, or a part of, exactly this point and not another one: "${x.idea}"?`],
  ])])))).catch((): Record<string, number> => ({}));
  return slips.map((s) => {
    const i = loose.indexOf(s);
    if (i < 0) return s;
    // First the part that says the mistake itself, so a true part next to it stays clean.
    const top = (k1: string, ok: (k: number) => boolean) => parts.map((x, k) => ({ x, n: ok(k) ? p[`${k1}${i}_${k}`] ?? 0 : 0 })).sort((a, b) => b.n - a.n)[0];
    const own = top("o", () => true), near = top("s", (k) => (p[`e${i}_${k}`] ?? 0) >= 0.4), at = own.n >= 0.5 ? own : near.n >= 0.6 ? near : null;
    return at ? { ...s, idea: at.x.idea } : s;
  });
}
const OLD = (idea: string, s: { wrong: string }) => `Is "${idea}" only another way to say this wrong belief: "${s.wrong}"`;

/** Which mistake does each part only say again, in other words? -1 for none. One mistake can sit in two parts, and the model puts old ones back on the list. */
export async function repeating(slips: Slip[], ideas: string[]): Promise<number[]> {
  if (!slips.length || !ideas.length) return ideas.map(() => -1);
  const p = await judge("Parts of an explanation.", Object.fromEntries(ideas.flatMap((x, i) => slips.map((s, k) => [`o${i}_${k}`, OLD(x, s)])))).catch((): Record<string, number> => ({}));
  return ideas.map((_, i) => { const top = slips.map((_, k) => ({ k, n: p[`o${i}_${k}`] ?? 0 })).sort((a, b) => b.n - a.n)[0]; return top.n >= (slips[top.k].fixed ? 0.5 : 0.8) ? top.k : -1; });
}

/** Keep only what the second check does not call wrong. The first lines can be quotes: "I don't know this" is true, but it is nothing to praise. */
export async function onlyTrue(field: string, lines: string[], quotes = 0): Promise<boolean[]> {
  if (!lines.length) return [];
  const [p, q] = await Promise.all([wrongs(field, lines), quotes ? judge(`Subject: ${field}.`, Object.fromEntries(lines.slice(0, quotes).map((l, i) => [`q${i}`, `Is this only someone saying that they do not know, forgot or are confused, and not a fact about the subject: ${l}`]))).catch((): Record<string, number> => ({})) : {} as Record<string, number>]);
  return lines.map((_, i) => (p[`x${i}`] ?? 0) < 0.6 && (q[`q${i}`] ?? 0) < 0.6);
}
