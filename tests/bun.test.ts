import assert from "node:assert/strict";
import { test } from "node:test";
import { listen, review, tellBack } from "../lib/bun.ts";
import type { Checked } from "../lib/facts.ts";
import type { Part, Slip } from "../lib/types.ts";
import { sarvam } from "./fake.ts";

const none = (slips: Slip[] = []): Promise<Checked> => Promise.resolve({ slips, note: "", ask: "" });
const q = (part: string, ask: string) => ({ part, ask, word: "" });

/* Seasons. They said it is the distance, Bun put it right, and they agreed. */
const slip: Slip = { said: "the Earth goes far from the Sun and then it is winter", wrong: "Winter happens because the Earth is far from the Sun.", fact: "Winter happens because your half of the Earth leans away from the Sun.", name: "The leaning Earth", told: 1, fixed: true, idea: "The leaning Earth" };
const seasons = [
  { who: "you" as const, text: "Seasons change in a year. The Earth goes far from the Sun and then it is winter. In summer the days are long. Farmers plan crops with it." },
  { who: "bun" as const, text: "It is not the distance. Your half leans away. So why is winter light weak?" },
  { who: "you" as const, text: "Because it leans away, the light comes in at a low angle and spreads out." },
  { who: "bun" as const, text: "The light spreads out. How does that make it cold?" },
  { who: "you" as const, text: "The same heat covers more ground, so each place gets less." },
];
const parts: Part[] = [{ idea: "The leaning Earth", how: "clear", why: "You said why" }, { idea: "Long summer days", how: "thin", why: "No reason yet" }, { idea: "Farmers plan crops", how: "thin", why: "Only named" }];
const drafts = {
  title: "Seasons", main: "Seasons change because the Earth leans.", parts, got: "Less heat for each place.",
  gap: q("Far from the Sun", "Why does the Earth go so far away in winter?"), follow: q("Less heat", "How does less heat change the ground?"), other: q("Long summer days", "Why are the days longer in summer?"),
};
test("Bun never says to add something they already told him", async () => {
  const same = "When light spreads over more ground, each place gets less heat.", fresh = "The Earth leans by about 23 degrees.";
  const s = sarvam({ review: { parts, good: [], add: [{ idea: "new", fact: same }, { idea: "new", fact: fresh }], plan: ["The Earth leans", "Light spreads out"], start: "Seasons change because the Earth leans." } }, (x, about) => (/already say this/.test(x) ? (x.includes(same) && /covers more ground/.test(about) && !/Bun:/.test(about) ? 0.95 : 0.05) : /wrong|false/i.test(x) ? 0.05 : 0.9));
  try { assert.deepEqual((await review({ lang: "en", title: "Seasons", turns: seasons, slips: [], had: parts })).review.add!.map((a) => a.fact), [fresh]); } finally { s.stop(); }
});

const treats = (x: string) => /as true|opposite/i.test(x) && /go so far away/.test(x);

test("a mistake he has put right is never asked about as if it were true", async () => {
  // The wrong one looks like the best question to every other check.
  const s = sarvam({ bun: drafts }, (x) => (treats(x) ? 0.95 : /Would the answer/.test(x) ? (/go so far away/.test(x) ? 0.95 : 0.5) : /explain how or why/.test(x) ? 0.9 : 0.05));
  try {
    const r = await listen({ lang: "en", title: "Seasons", turns: seasons, not: [], most: 4, left: ["Far from the Sun", "Long summer days", "Farmers plan crops"], had: parts, slips: [slip], facts: none([slip]) });
    assert.equal(r.ask, "Why are the days longer in summer?");
    assert.ok(!r.left.includes("Far from the Sun"), "it is settled, so it leaves the list for good");
    assert.ok(r.left.includes("Farmers plan crops"));
  } finally { s.stop(); }
});

test("without the second check, the list alone keeps him off the old mistake", async () => {
  const s = sarvam({ bun: drafts }, (x) => { if (treats(x)) return 0; return /Would the answer/.test(x) ? (/go so far away/.test(x) ? 0.95 : 0.5) : /explain how or why/.test(x) ? 0.9 : 0.05; });
  try {
    const r = await listen({ lang: "en", title: "Seasons", turns: seasons, not: [], most: 4, left: ["Far from the Sun", "Long summer days"], had: parts, slips: [slip], facts: none([slip]) });
    assert.equal(r.ask, "Why are the days longer in summer?");
  } finally { s.stop(); }
});

test("a question that only makes sense if the old mistake were true is dropped, wherever it came from", async () => {
  const two = { ...drafts, gap: q("Winter in the north", drafts.gap.ask), other: q("Farmers plan crops", "How do farmers use this?") };
  const s = sarvam({ bun: two }, (x, about) => (/asker of this question believes that winter happens/.test(x) ? (/go so far away/.test(about) ? 0.5 : 0.1) : /Would the answer/.test(x) ? (/go so far away/.test(x) ? 0.95 : 0.5) : /explain how or why/.test(x) ? 0.9 : 0.05));
  try {
    const r = await listen({ lang: "en", title: "Seasons", turns: seasons, not: [], most: 4, left: ["Winter in the north", "Farmers plan crops"], had: parts, slips: [slip], facts: none([slip]) });
    assert.equal(r.ask, "How do farmers use this?");
  } finally { s.stop(); }
});

/* They went back from English to their own language. */
test("a question in the language they just left is not asked, and what he got is not told in it", async () => {
  const mixed = { ...drafts, got: "Less heat for each place.", gap: q("Long summer days", "Why are the days longer in summer?"), other: q("Farmers plan crops", "চাষিরা এটা দিয়ে কীভাবে crop plan করে?") };
  const s = sarvam({ bun: mixed }, (x) => (/Is this supported|explain how or why/.test(x) ? 0.9 : /Would the answer/.test(x) ? (/days longer/.test(x) ? 0.95 : 0.5) : 0.05));
  const go = (lang: "bn" | "en") => listen({ lang, title: "Seasons", turns: seasons, not: [], most: 4, left: ["Long summer days", "Farmers plan crops"], had: parts, slips: [], facts: none() });
  try {
    const bn = await go("bn"), en = await go("en");
    assert.equal(bn.ask, "চাষিরা এটা দিয়ে কীভাবে crop plan করে?");
    assert.equal(bn.got, "");
    assert.equal(en.ask, "Why are the days longer in summer?");
    assert.equal(en.got, "Less heat for each place.");
  } finally { s.stop(); }
});

/* They could not answer his first question. */
const tea = [
  { who: "you" as const, text: "Tea is made from leaves. The leaves are rolled and dried. Then it is packed and sold." },
  { who: "bun" as const, text: "Leaves become tea. Why are the leaves rolled?" },
  { who: "you" as const, text: "I don't know." },
];
const teaParts: Part[] = [{ idea: "Rolling the leaves", how: "thin", why: "No reason" }, { idea: "Drying the leaves", how: "thin", why: "No reason" }, { idea: "Packing the tea", how: "thin", why: "Only named" }];
const stuck = { title: "Tea", main: "How leaves become tea.", parts: teaParts, got: "", gap: q("Rolling the leaves", "What does rolling do to a leaf?"), follow: q("Rolling the leaves", "Why must a leaf be rolled?"), other: q("Rolling the leaves", "What if nobody rolls the leaf?") };
const ask = (more: unknown) => {
  const s = sarvam({ bun: stuck, more }, (x) => (/do not know this/.test(x) ? 0.9 : /already asked about this same thing/.test(x) ? 0.9 : /explain how or why/.test(x) ? 0.1 : 0.6));
  return listen({ lang: "en", title: "Tea", turns: tea, not: [], most: 4, left: ["Drying the leaves", "Packing the tea"], had: teaParts, slips: [], facts: none() }).finally(s.stop);
};

test("one \"I don't know\" does not end the conversation", async () => {
  const r = await ask({ questions: [{ part: "Drying the leaves", ask: "How does drying keep tea fresh?" }] });
  assert.equal(r.ask, "How does drying keep tea fresh?");
  assert.deepEqual(r.left, ["Packing the tea"]);
});

test("he still asks something when the model has no new question at all", async () => {
  const r = await ask({ questions: [{ part: "Rolling the leaves", ask: "Why are the leaves rolled?" }] });
  // Not "Drying the leaves": that is closer to the one they could not answer.
  assert.match(r.ask, /Packing the tea/);
  assert.deepEqual(r.left, ["Drying the leaves"]);
});

test("he has a question even when every idea shares a word with the last one", async () => {
  const s = sarvam({ bun: { ...stuck, parts: teaParts.slice(0, 2) } }, (x) => (/do not know this/.test(x) ? 0.9 : 0.1));
  try {
    const r = await listen({ lang: "en", title: "Tea", turns: tea, not: [], most: 4, left: ["Drying the leaves"], had: teaParts.slice(0, 2), slips: [], facts: none() });
    assert.match(r.ask, /Drying the leaves/);
  } finally { s.stop(); }
});

test("a wrong point is put right even when there is no question to go with it", async () => {
  const wrong: Slip = { said: "tea leaves are painted black", wrong: "Tea leaves are painted black.", fact: "Air turns the leaves dark.", told: 1 };
  const s = sarvam({ bun: stuck }, (x) => (/do not know this/.test(x) ? 0.9 : 0.1));
  try {
    const r = await listen({ lang: "en", title: "Tea", turns: tea, not: [], most: 4, left: ["Packing the tea"], had: teaParts, slips: [], facts: Promise.resolve({ slips: [wrong], note: "Nobody paints them. Air turns them dark.", kind: "fix", ask: "" }) });
    assert.equal("kind" in r && r.kind, "fix");
    assert.equal(r.got, "Nobody paints them. Air turns them dark.");
    assert.ok(r.ask);
  } finally { s.stop(); }
});

test("he still stops when he has asked enough", async () => {
  const s = sarvam({ bun: { ...stuck, parts: teaParts.map((x) => ({ ...x, how: "clear" })) } }, (x) => (/explain how or why/.test(x) ? 0.95 : 0.6));
  try {
    const more = [...tea, ...["How is it dried?", "How is it packed?"].flatMap((x) => [{ who: "bun" as const, text: x }, { who: "you" as const, text: "Hot air takes the water out, so it keeps." }])];
    const r = await listen({ lang: "en", title: "Tea", turns: more, not: [], most: 4, left: [], had: teaParts, slips: [], facts: none() });
    assert.equal(r.ask, "");
  } finally { s.stop(); }
});

/* Two mistakes at once. Bun spoke about one of them, and they took both back. */
test("a mistake they took back leaves the list, also one Bun never spoke about, and it does not come back", async () => {
  const oxygen: Slip = { said: "Plants only breathe in oxygen", wrong: "Plants only breathe in oxygen.", fact: "Plants take in carbon dioxide too.", name: "What plants take in", told: 1, fixed: true, idea: "Plants only breathe in oxygen" };
  const carbon: Slip = { said: "Plants never use carbon dioxide", wrong: "Plants never use carbon dioxide.", fact: "Plants use carbon dioxide to make sugar.", name: "Carbon dioxide becomes sugar", told: 0, fixed: true, idea: "Plants never use carbon dioxide" };
  const had: Part[] = [{ idea: "Sunlight makes sugar", how: "clear", why: "" }, { idea: oxygen.idea!, how: "wrong", why: "" }, { idea: carbon.idea!, how: "wrong", why: "" }];
  const turns = [{ who: "you" as const, text: "Plants use sunlight to make sugar. Plants only breathe in oxygen. Plants never use carbon dioxide." }, { who: "bun" as const, text: "Plants take in carbon dioxide too. Why do they need it?" }, { who: "you" as const, text: "Oh right, they take in carbon dioxide and make the sugar from it." }];
  const lost = (idea: string): Part => ({ idea, how: "lost", why: "You said this and then the opposite" });
  const model = { title: "Plants", main: "How plants make their food from light.", got: "They make sugar from carbon dioxide.", gap: q("Sunlight makes sugar", "How does sunlight make sugar?"), follow: q("x", "What happens to the sugar?"), other: q("x", "Why do leaves need light?") };
  const same = (x: string) => (/only another way to say this wrong belief/.test(x) ? (/^Is "(Plants|They) never use/.test(x) && /belief: "Plants never/.test(x) ? 0.9 : 0.05) : /explain how or why|Would the answer/.test(x) ? 0.9 : 0.05);
  const go = async (had: Part[], slips: Slip[], now: Part[]) => { const s = sarvam({ bun: { ...model, parts: now } }, same); try { return await listen({ lang: "en", title: "Plants", turns, not: [], most: 4, left: ["Sunlight makes sugar", carbon.idea!], had, slips, facts: none(slips) }); } finally { s.stop(); } };
  const one = await go(had, [oxygen, carbon], [had[0], lost(oxygen.idea!), lost(carbon.idea!)]);
  assert.deepEqual(one.parts.map((p) => [p.idea, p.how]), [["Sunlight makes sugar", "clear"], ["What plants take in", "clear"], ["Carbon dioxide becomes sugar", "clear"]]);
  assert.ok(!one.left.includes(carbon.idea!));
  // The model reads the whole talk again and puts the old mistake back at the end.
  const two = await go(one.parts, one.slips, [...one.parts, lost("They never use carbon dioxide")]);
  assert.deepEqual(two.parts.map((p) => p.idea), one.parts.map((p) => p.idea));
  // And when it only turns up on the list after they took it back, it gets the name of the right idea.
  const late = await go([had[0]], [{ ...carbon, idea: undefined }], [had[0], lost("They never use carbon dioxide")]);
  assert.deepEqual(late.parts.map((p) => [p.idea, p.how]), [["Sunlight makes sugar", "clear"], ["Carbon dioxide becomes sugar", "clear"]]);
});

/* Someone who is wrong, sure of it, and argues. */
const heavy: Slip = { said: "Heavy things fall faster than light things", wrong: "Heavy things fall faster than light things.", fact: "Without air, all things fall at the same speed.", name: "Same speed without air", told: 1, idea: "Gravity pulls heavy things more" };
const argue = [{ who: "you" as const, text: "Heavy things fall faster than light things, because gravity pulls them more. The force of your hand stays in the ball." }, { who: "bun" as const, text: "Without air, all things fall at the same speed. Why does a feather fall slower than a stone in air?" }, { who: "you" as const, text: "No. The feather is slower because it is light. Weight decides the speed." }];
const falls = (more: object = {}) => ({ title: "Falling", main: "Why things fall the way they fall.", got: "weight decides the speed", parts: [{ idea: "Heavy things fall faster", how: "clear", why: "You gave a reason" }, { idea: "Gravity pulls heavy things more", how: "clear", why: "" }, { idea: "Hand force stays in ball", how: "clear", why: "You gave an example" }], gap: q("Hand force stays in ball", "How does the stored force run out at the top?"), follow: q("x", "How does air slow a feather down?"), other: q("x", "Why do astronauts float on the moon?"), ...more });
const known = (x: string) => (/only another way to say this wrong belief/.test(x) ? (/^Is "Heavy things fall faster"/i.test(x) ? 0.9 : 0.05) : /factually wrong as a school textbook/.test(x) ? (/force stays/i.test(x) ? 0.9 : 0.05) : /take for granted|false belief inside/.test(x) ? (/stored force|astronauts float/.test(x) ? 0.95 : 0.1) : /explain how or why|Would the answer/.test(x) ? 0.9 : 0.05);
/** He has asked about two doubts already, so he does not ask about a third. */
const enough = ["The moon is cheese", "Iron floats"].map((x) => ({ said: x, means: x, ok: "wrong" as const, asked: true as const }));
const argued = async (facts: Checked, more = {}, turns = argue, left = ["Hand force stays in ball"], agree = "wrong") => { const s = sarvam({ bun: falls(more), more: { questions: [] }, second: { checks: [{ n: 1, truth: "A force is not stored.", student: agree }] } }, known); try { return await listen({ lang: "en", title: "Falling", turns, not: [], most: 4, left, had: [], slips: facts.slips, facts: Promise.resolve(facts) }); } finally { s.stop(); } };

test("arguing does not make a wrong idea clear, and a false part he has not checked yet is not clear either", async () => {
  const r = await argued({ slips: [heavy], note: "Drop a stone and a coin. They land together.", kind: "fix", ask: "How does air slow a feather down?" });
  assert.deepEqual(r.parts.map((p) => p.how), ["wrong", "wrong", "thin"]);
  assert.deepEqual(r.parts.map((p) => !!p.off), [false, false, true]);
  // The outside model says that it is true after all, so nothing is held against them.
  assert.equal((await argued({ slips: [], note: "", ask: "" }, {}, argue, [], "right")).parts[2].how, "clear");
});
test("a correction never comes with a question he already asked, and no question rests on something false", async () => {
  const again = await argued({ slips: [heavy], note: "Drop a stone and a coin. They land together.", kind: "fix", ask: "Why does a feather fall slower than a stone in air?" });
  assert.equal(again.ask, "How does air slow a feather down?");
  assert.equal("kind" in again && again.kind, "fix");
  assert.equal((await argued({ slips: [], note: "", ask: "", unsure: enough })).ask, "How does air slow a feather down?");
});
test("what they made clear at the start is not asked about again, and he stops sooner", async () => {
  const clear = teaParts.map((x) => ({ ...x, how: "clear" as const })), draft = { ...stuck, parts: clear, gap: q("Drying the leaves", "How does drying keep tea fresh?"), follow: q("x", "What would happen to wet leaves in a box?"), other: q("Packing the tea", "Why is tea packed so tight?") };
  const s = sarvam({ bun: draft }, (x) => (/explain how or why|Would the answer/.test(x) ? 0.9 : /already give the answer/.test(x) ? (/wet leaves/.test(x) ? 0.05 : 0.9) : 0.05));
  const go = (n: number) => listen({ lang: "en", title: "Tea", turns: [{ who: "you", text: "Leaves are rolled, dried and packed, so they keep. Hot air takes the water out." }, ...["What does the hot air do?", "What if nobody rolls the leaf?"].slice(0, n).flatMap((x) => [{ who: "bun" as const, text: x }, { who: "you" as const, text: "It takes the water out, so nothing grows in it." }])], not: [], most: 4, left: ["Drying the leaves", "Packing the tea"], had: [], slips: [], facts: none() });
  try { const one = await go(0); assert.equal(one.ask, "What would happen to wet leaves in a box?"); assert.deepEqual(one.left, []); assert.equal((await go(2)).ask, ""); } finally { s.stop(); }
});
test("his lines start with a capital letter and end like a sentence", async () => {
  const r = await argued({ slips: [], note: "", ask: "" }, { follow: q("x", "how does air slow a feather down?"), parts: [{ idea: "air slows things", how: "thin", why: "you only named it" }] });
  assert.deepEqual([r.got || "Weight decides the speed.", r.ask, r.parts[0].idea, r.parts[0].why], ["Weight decides the speed.", "How does air slow a feather down?", "Air slows things", "You only named it"]);
});
test("he does not ask about an idea he doubts, as if it were true", async () => {
  const r = await argued({ slips: [], note: "", ask: "", unsure: enough }, { gap: q("Hand force stays in ball", "How long does the force of the hand stay in the ball?"), other: q("Hand force stays in ball", "Where does the force stay when the ball falls?") });
  assert.equal(r.ask, "How does air slow a feather down?");
});
test("he asks why about a thing the checks did not agree on, and does not call it clear", async () => {
  const doubt = { said: "Weight decides the speed.", means: "Weight decides the speed", ok: "wrong" as const };
  const r = await argued({ slips: [], note: "", ask: "", unsure: [doubt] });
  assert.equal(r.ask, "I’m not sure about this: “Weight decides the speed”. Why is that so?");
  assert.equal(r.got, "");
  assert.deepEqual(r.unsure.filter((d) => d.asked).map((d) => d.said), [doubt.said], "one at a time");
  assert.ok(!r.parts.some((p) => p.how === "clear" && p.off));
  const blind = await argued({ slips: [], note: "", ask: "", blind: true }, {}, argue, [], "right");
  assert.ok(blind.parts.every((p) => p.how !== "clear"), "nothing was checked, so nothing is clear");
});
test("what he tells back was checked too, and what may be wrong is told apart", async () => {
  const lines = ["The top is covered with dry grass.", "Moving the soil keeps the water in."], said = "We cover the top with dry grass. Moving the soil keeps the water in.";
  const go = async (second: unknown, down = false) => { const s = sarvam({ back: { lines }, ...(second ? { second } : {}) }, (x) => { if (/Is something in this factually wrong/.test(x) && down) throw new Error("down"); return /supported by what was said/.test(x) ? 0.9 : 0.1; }); try { return await tellBack({ lang: "en", title: "Farming", turns: [{ who: "you", text: said }], not: [], slips: [] }); } finally { s.stop(); } };
  const say = (b: string) => ({ checks: [{ n: 1, truth: "Mulch covers the soil.", student: "right" }, { n: 2, truth: "Tillage dries the soil.", student: b }] });
  assert.deepEqual(await go(say("wrong")), { lines: [lines[0]], open: [lines[1]] });
  assert.deepEqual(await go(say("right")), { lines, open: [] });
  assert.deepEqual(await go(null, true), { lines: [], open: lines }, "nobody could check it");
});
