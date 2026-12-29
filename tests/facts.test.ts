import assert from "node:assert/strict";
import { test } from "node:test";
import { check, place } from "../lib/facts.ts";
import type { Part, Slip } from "../lib/types.ts";
import { BUSY, sarvam } from "./fake.ts";

const far = { lang: "en" as const, title: "Seasons", turns: [{ who: "you" as const, text: "It is winter when the Earth is far from the Sun." }], slips: [], not: [] };
const claim = { said: "It is winter when the Earth is far from the Sun", meaning: "Winter happens because the Earth is far from the Sun.", truth: "Winter comes from the tilt.", ok: "wrong" };
const facts = { field: "science", claims: [claim], gap: "none" };

test("when Sarvam is too busy to check a fact, he says so and does not nod along", async () => {
  for (const write of [{ facts: BUSY }, { facts, right: BUSY }]) {
    const s = sarvam(write, () => 0.9);
    try { await assert.rejects(check(far), { status: 429 }); } finally { s.stop(); }
  }
});
test("a busy moment that passes is waited out", async () => {
  let n = 0;
  const s = sarvam({ facts, right: { fixes: [{ n: 1, really: "Winter comes from the tilt.", verdict: "wrong", line: "It is not the distance. It is the tilt.", fact: "Winter comes from the tilt of the Earth.", name: "The tilt", ask: "Why does the tilt make it cold?" }] } }, (x) => (/Is the correction right|Does the textbook show/.test(x) || /Is the claim/.test(x) ? 0.9 : 0.1));
  const fake = globalThis.fetch;
  globalThis.fetch = (async (u: string, i: RequestInit) => (n++ < 3 ? new Response("rate limit", { status: 429, headers: { "retry-after": "0" } }) : fake(u, i))) as typeof fetch;
  try { assert.equal((await check(far)).kind, "fix"); } finally { s.stop(); }
});
test("a right answer is not put right with the same thing in other words", async () => {
  const low = { ...far, turns: [{ who: "you" as const, text: "Low light spreads its heat over more ground and gives less heat." }] };
  const put = { fixes: [{ n: 1, really: "Low light spreads over a larger area, so each spot gets less heat.", verdict: "wrong", line: "Really, low light spreads out, so each spot gets less heat.", fact: "Low light spreads out, so each spot gets less heat.", name: "Low light", ask: "Why does low light give less heat?" }] };
  const c = { ...claim, said: "Low light spreads its heat over more ground", meaning: "Low light spreads its heat over more ground and gives less heat." };
  const run = async (echo: number) => { const s = sarvam({ facts: { ...facts, claims: [c] }, right: put }, (x) => (/state this idea/.test(x) ? echo : /Is the correction right|Is the claim|Does the textbook show/.test(x) ? 0.9 : 0.1)); try { return await check(low); } finally { s.stop(); } };
  assert.equal((await run(0.9)).kind, undefined);
  assert.equal((await run(0.1)).kind, "fix");
});
const put = { fixes: [{ n: 1, really: "Winter comes from the tilt.", verdict: "wrong", line: "It is not the distance. It is the tilt.", fact: "Winter comes from the tilt of the Earth.", name: "The tilt", ask: "Why does the tilt make it cold?" }] };
const both = (x: string) => (/Is the correction right|Is the claim|Does the textbook show/.test(x) ? 0.9 : 0.1);
const says = (student: string) => ({ checks: [{ n: 1, truth: "Winter comes from the tilt of the axis.", student }] });

test("nobody is told they are wrong when the outside model says they are right", async () => {
  for (const [student, kind] of [["wrong", "fix"], ["right", undefined], ["unsure", undefined]] as const) {
    const s = sarvam({ facts, right: put, second: says(student) }, both);
    try { assert.equal((await check(far)).kind, kind, student); } finally { s.stop(); }
  }
});
test("one check that says wrong is not enough to blame anyone, and not a yes either", async () => {
  const go = async (ok: string, prism: number, student: string) => { const s = sarvam({ facts: { ...facts, claims: [{ ...claim, ok }] }, right: put, second: says(student) }, (x) => (/Is the claim/.test(x) ? prism : 0.1)); try { const r = await check(far); return [r.kind, r.unsure?.map((d) => d.said)]; } finally { s.stop(); } };
  for (const [ok, prism, student] of [["right", 0.4, "wrong"], ["wrong", 0.5, "right"], ["right", 0.65, "right"], ["wrong", 0.1, "unsure"]] as const) assert.deepEqual(await go(ok, prism, student), [undefined, [claim.said]], `${ok} ${prism} ${student}`);
  assert.deepEqual(await go("right", 0.4, "right"), [undefined, []], "all three say it is right");
});
test("when nobody can check it, he does not nod along", async () => {
  const s = sarvam({ facts: { ...facts, claims: [{ ...claim, ok: "right" }] } }, () => { throw new Error("down"); });
  try { assert.deepEqual((await check(far)).unsure?.map((d) => d.said), [claim.said]); } finally { s.stop(); }
  const t = sarvam({}, () => 0.1);
  try { assert.equal((await check(far)).blind, true); } finally { t.stop(); }
});
test("a claim that was copied with one word changed is still checked", async () => {
  const s = sarvam({ facts: { ...facts, claims: [{ ...claim, said: "It is winter when the student's Earth is far from the Sun" }] }, right: put, second: says("wrong") }, both);
  try { assert.equal((await check(far)).slips[0].said, "It is winter when the Earth is far from the Sun."); } finally { s.stop(); }
});
test("a doubt is settled when the outside model says it is right and the sentence holds on its own", async () => {
  const d = { said: claim.said, means: claim.meaning, ok: "wrong" as const, asked: true as const }, turns = [...far.turns, { who: "bun" as const, text: `I’m not sure about this: “${claim.said}”. Why is that so?` }, { who: "you" as const, text: "Because my teacher told me that." }];
  for (const [student, alone, left] of [["right", 0.1, 0], ["right", 0.6, 1], ["unsure", 0.1, 1]] as const) { const s = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says(student) }, (x, about) => (/Is the claim/.test(x) && about === "Subject: science." ? alone : 0.1)); try { const r = await check({ ...far, turns, doubts: [d] }); assert.equal(r.unsure?.length, left, student); } finally { s.stop(); } }
});
test("without the outside model he works as before", async () => {
  for (const second of [BUSY, undefined, {}, { checks: "?" }]) {
    const s = sarvam({ facts, right: put, ...(second && { second }) }, both);
    try { assert.equal((await check(far)).kind, "fix"); } finally { s.stop(); }
  }
});
test("he corrects with the truth the outside model wrote", async () => {
  const s = sarvam({ facts, right: put, second: says("wrong") }, both);
  try { await check(far); assert.match(s.calls.find((c) => c.name === "right")!.prompt, /A first check says: Winter comes from the tilt of the axis\./); } finally { s.stop(); }
});
test("a correction with the wrong number on it still arrives when there is only one", async () => {
  const s = sarvam({ facts, right: { fixes: [{ ...put.fixes[0], n: 2 }] } }, both);
  try { assert.equal((await check(far)).kind, "fix"); } finally { s.stop(); }
});
test("a quote copied in the letters of another language is asked for again, and the mistake is not lost", async () => {
  const said = "Veins രക്തത്തെ ഹൃദയത്തിൽ നിന്ന് ശരീരത്തിലേക്ക് കൊണ്ടുപോകുന്നു.", one = { said, meaning: "Veins carry blood away from the heart.", truth: "Veins carry blood to the heart.", ok: "wrong" };
  let n = 0; // Malayalam is always written freely, so the form has no name
  const free = (prompt: string) => (/You check facts/.test(prompt) ? { ...facts, claims: [n++ ? one : { ...one, said: "Veins இரத்தத்தை இதயத்தில் இருந்து உடலுக்கு கொண்டு செல்கின்றன" }] } : put);
  const s = sarvam({ free }, both);
  try { assert.equal((await check({ ...far, lang: "ml", turns: [{ who: "you", text: said }] })).kind, "fix"); assert.equal(n, 2); } finally { s.stop(); }
});

/* What he says has to be about what they said. */
test("a claim that is not what they said is never corrected", async () => {
  for (const [fair, kind] of [[0.05, undefined], [0.9, "fix"]] as const) {
    const s = sarvam({ facts, right: put, second: says("wrong") }, both, fair);
    try { assert.equal((await check(far)).kind, kind); } finally { s.stop(); }
  }
});
test("a correction that first says the mistake as a fact is not said. He says the right fact", async () => {
  const line = "Winter comes from the distance, but it really comes from the tilt.";
  for (const [odd, note] of [[0.9, put.fixes[0].fact], [0.1, line]] as const) {
    const s = sarvam({ facts, right: { fixes: [{ ...put.fixes[0], line }] }, second: says("wrong") }, (x) => (/do not fit together/.test(x) ? odd : both(x)));
    try { assert.equal((await check(far)).note, note); } finally { s.stop(); }
  }
});

/* Which part of the list does a mistake sit in? */
const row = (idea: string, how: Part["how"] = "clear"): Part => ({ idea, how, why: "" });
const oxygen: Slip = { said: "Plants only breathe in oxygen", wrong: "Plants only breathe in oxygen.", fact: "Plants take in carbon dioxide too.", name: "What plants take in", told: 1 };
test("a part that only shares the subject with a mistake is not marked wrong", async () => {
  const s = sarvam({}, (x) => (/belong to the part "Sugar in the leaves"/.test(x) ? 0.4 : 0.1));
  try { assert.equal((await place([oxygen], [row("Sugar in the leaves"), row("Sunlight")]))[0].idea, undefined); } finally { s.stop(); }
  const t = sarvam({}, (x) => (/What plants breathe/.test(x) && !/only another way/.test(x) ? 0.8 : 0.1));
  try { assert.equal((await place([oxygen], [row("Sugar in the leaves"), row("What plants breathe")]))[0].idea, "What plants breathe"); } finally { t.stop(); }
});

test("the mistake is pinned on the sentence that has it, not on a true one next to it", async () => {
  const day = { said: "The sky looks blue in the day", meaning: "The sky looks blue because it reflects the sea.", truth: "Air scatters blue light.", ok: "wrong" }, sea = { ...day, said: "It is blue because it reflects the sea" };
  const sky = { ...far, title: "Sky", turns: [{ who: "you" as const, text: "The sky looks blue in the day. It is blue because it reflects the sea." }] };
  const two = { checks: [1, 2].map((n) => ({ n, truth: "Air scatters blue light.", student: "wrong" })) }, line = { ...put.fixes[0], line: "It is not the sea. Air scatters blue light.", fact: "Air scatters blue light.", name: "Scattered light", ask: "Why is blue scattered more?" };
  const run = async (claims: object[], finds = 0) => { const s = sarvam({ facts: { ...facts, claims }, right: { fixes: claims.map((_, i) => ({ ...line, n: i + 1 })) }, second: two }, (x) => (/true on its own/.test(x) ? (/looks blue/.test(x) ? 0.96 : 0.04) : /^Is "It is blue because/.test(x) ? finds : both(x))); try { return (await check(sky)).slips.map((x) => x.said); } finally { s.stop(); } };
  assert.deepEqual(await run([day, sea]), [sea.said]);
  assert.deepEqual(await run([day], 0.9), [`${sea.said}.`], "the model only quoted the true one, so the right one is looked up");
  assert.deepEqual(await run([day]), [day.said], "with nothing else to pin it on, the mistake is not lost");
});
test("a fact that does not go against what they said is no correction", async () => {
  for (const [against, kind] of [[0.2, undefined], [0.96, "fix"]] as const) {
    const s = sarvam({ facts, right: put, second: says("wrong") }, (x) => (/Does the textbook show/.test(x) ? against : both(x)));
    try { assert.equal((await check(far)).kind, kind); } finally { s.stop(); }
  }
});
test("a mistake sits in the part that says it, and the true part next to it stays clean", async () => {
  const sea: Slip = { ...oxygen, said: "It is blue because it reflects the sea", wrong: "The sky is blue because it reflects the sea.", fact: "Air scatters blue light." };
  const s = sarvam({}, (x) => (/only another way to say/.test(x) ? (/^Is "Blue comes from the sea"/.test(x) ? 0.9 : 0.05) : /Blue comes from the sea"/.test(x) ? 0.7 : 0.9));
  try { assert.equal((await place([sea], [row("Sky is blue in the day"), row("Blue comes from the sea")]))[0].idea, "Blue comes from the sea"); } finally { s.stop(); }
});
test("one mistake in two sentences is on the list once", async () => {
  const twice = [claim, { ...claim, said: "far from the Sun it gets cold" }], s = sarvam({ facts: { ...facts, claims: twice }, right: { fixes: [put.fixes[0], { ...put.fixes[0], n: 2 }] }, second: { checks: [1, 2].map((n) => ({ n, truth: "Winter comes from the tilt.", student: "wrong" })) } }, both);
  try { assert.equal((await check({ ...far, turns: [{ who: "you", text: "It is winter when the Earth is far from the Sun. So far from the Sun it gets cold." }] })).slips.length, 1); } finally { s.stop(); }
});
test("all the mistakes in one telling are kept, not only the first three", async () => {
  const said = ["Alpha rays come from the moon", "Bread grows on tall trees", "Copper is a kind of wood", "Dogs lay eggs in spring"], claims = said.map((x) => ({ said: x, meaning: `${x}.`, truth: "It is not so.", ok: "wrong" }));
  const s = sarvam({ facts: { ...facts, claims }, right: { fixes: said.map((x, i) => ({ ...put.fixes[0], n: i + 1, fact: `The truth about number ${i + 1}.`, name: `Truth ${i + 1}` })) }, second: { checks: said.map((_, i) => ({ n: i + 1, truth: "It is not so at all.", student: "wrong" })) } }, both);
  try { assert.deepEqual((await check({ ...far, turns: [{ who: "you", text: said.join(". ") + "." }] })).slips.map((x) => x.said), said); } finally { s.stop(); }
});
test("a correction is not said twice in the same words", async () => {
  const line = "It is not the distance. It is the tilt.", turns = [far.turns[0], { who: "bun" as const, text: `${line} Why does the tilt make it cold?` }, { who: "you" as const, text: "No, it is winter when the Earth is far from the Sun." }], slip: Slip = { said: claim.said, wrong: claim.meaning, fact: put.fixes[0].fact, told: 1 };
  const run = async (fix: object) => { const s = sarvam({ facts, right: { fixes: [{ ...put.fixes[0], ...fix }] }, second: says("wrong") }, (x) => (/still claim this/.test(x) ? 0.9 : both(x))); try { return await check({ ...far, turns, slips: [slip] }); } finally { s.stop(); } };
  assert.equal((await run({ line: "In January the Earth is closest to the Sun, and Delhi is still cold." })).kind, "fix");
  assert.equal((await run({ line, fact: line })).kind, undefined);
  assert.equal((await run({ line, fact: "It is the tilt, not the distance." })).note, "It is the tilt, not the distance.", "better than letting it go");
  // The first try says the same again, so he looks once more and does not let it go.
  let n = 0;
  const s = sarvam({ facts, right: () => ({ fixes: [n++ ? { ...put.fixes[0], line: "In January the Earth is closest to the Sun, and Delhi is still cold." } : { ...put.fixes[0], line, fact: "It is the tilt, not the distance." }] }), second: says("wrong") }, (x) => (/still claim this/.test(x) ? 0.9 : both(x)));
  try { const r = await check({ ...far, turns, slips: [slip] }); assert.equal(n, 2); assert.match(r.note, /Delhi/); } finally { s.stop(); }
});
test("a part that looked false is checked at the next turn, in the student's own words", async () => {
  const turns = [{ who: "you" as const, text: "Stones fall. The force of your hand stays in the ball." }, { who: "bun" as const, text: "Why do stones fall?" }, { who: "you" as const, text: "Because gravity pulls them down." }], ball = { said: "Hand force stays in ball", means: "Hand force stays in ball", ok: "wrong" as const };
  const s = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says("wrong") }, (x) => (/^Is "The force of your hand stays in the ball\."/.test(x) ? 0.9 : both(x)));
  try { const r = await check({ ...far, turns, doubts: [ball] }); assert.equal(r.kind, "fix"); assert.equal(r.slips[0].said, "The force of your hand stays in the ball."); } finally { s.stop(); }
  const t = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says("wrong") }, (x) => (/say later that exactly this is not so/.test(x) ? 0.9 : both(x)));
  try { assert.equal((await check({ ...far, turns, doubts: [ball] })).kind, undefined, "they took it back themselves"); } finally { t.stop(); }
});
test("a doubt stays open when the check that should settle it does not answer", async () => {
  const d = { said: claim.said, means: claim.meaning, ok: "right" as const, asked: true as const }, turns = [...far.turns, { who: "bun" as const, text: `I’m not sure about this: “${claim.said}”. Why is that so?` }, { who: "you" as const, text: "Because my teacher told me that." }];
  for (const down of [true, false]) { const s = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says("right") }, (x) => { if (down && /Is the claim/.test(x)) throw new Error("down"); return 0.1; }); try { assert.equal((await check({ ...far, turns, doubts: [d] })).unsure?.length, down ? 1 : 0); } finally { s.stop(); } }
});
test("saying the same thing again does not settle a doubt, a real reason does", async () => {
  const d = { said: claim.said, means: claim.meaning, ok: "right" as const, asked: true as const }, turns = [...far.turns, { who: "bun" as const, text: `I’m not sure about this: “${claim.said}”. Why is that so?` }, { who: "you" as const, text: "Because then it is winter only." }];
  for (const [why, left] of [[0.4, 1], [0.9, 0]] as const) { const s = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says("right") }, (x, about) => (/not only repeat|really explain why/.test(x) ? why : /Is the claim/.test(x) && about === "Subject: science." ? 0.45 : 0.1)); try { assert.equal((await check({ ...far, turns, doubts: [d] })).unsure?.length, left); } finally { s.stop(); } }
});
test("a doubt is not dropped when they talk about something else", async () => {
  const d = { said: claim.said, means: claim.meaning, ok: "right" as const, asked: true as const }, turns = [...far.turns, { who: "bun" as const, text: "What is a season?" }, { who: "you" as const, text: "A season is a part of the year." }];
  for (const [doubt, left] of [[d, 1], [{ ...d, asked: undefined }, 1], [{ ...d, part: true as const }, 0]] as const) { const s = sarvam({ facts: { ...facts, claims: [] }, right: put, second: says("right") }, () => 0.1); try { assert.equal((await check({ ...far, turns, doubts: [doubt] })).unsure?.length, left); } finally { s.stop(); } }
});
test("when his own sentence has the mistake in it, he writes it once more", async () => {
  let n = 0;
  const right = () => ({ fixes: [{ ...put.fixes[0], fact: n++ ? put.fixes[0].fact : "The swapped fact." }] });
  const s = sarvam({ facts, right, second: { checks: [{ n: 1, truth: "Winter comes from the tilt.", student: "wrong" }] } }, (x) => (/factually wrong, in the fact.*swapped/.test(x) ? 0.95 : both(x)));
  try { const r = await check(far); assert.equal(r.kind, "fix"); assert.equal(n, 2); assert.equal(r.slips[0].fact, put.fixes[0].fact); } finally { s.stop(); }
});
test("a mistake that nobody wrote down is still found and told", async () => {
  const talk = "The sky is full of air. Farmers wake up early. It is winter when the Earth is far from the Sun.";
  const s = sarvam({ facts: { ...facts, claims: [{ said: "The sky is full of air", meaning: "The sky is full of air.", truth: "It is.", ok: "right" }] }, right: { fixes: [{ ...put.fixes[0], n: 1 }] }, second: { checks: [{ n: 1, truth: "It is.", student: "right" }, { n: 2, truth: "Winter comes from the tilt.", student: "wrong" }] } }, (x) => (/far from the Sun/.test(x) && /factually wrong\?|Is the claim/.test(x) ? 0.95 : /Is the correction right|Does the textbook show/.test(x) ? 0.95 : 0.05));
  try { const r = await check({ ...far, turns: [{ who: "you", text: talk }] }); assert.equal(r.kind, "fix"); assert.equal(r.slips[0].said, "It is winter when the Earth is far from the Sun."); } finally { s.stop(); }
});
