import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "../lib/facts.ts";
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
  const s = sarvam({ facts, right: { fixes: [{ n: 1, really: "Winter comes from the tilt.", verdict: "wrong", line: "It is not the distance. It is the tilt.", fact: "Winter comes from the tilt of the Earth.", name: "The tilt", ask: "Why does the tilt make it cold?" }] } }, (x) => (/Is the correction right/.test(x) || /Is the claim/.test(x) ? 0.9 : 0.1));
  const fake = globalThis.fetch;
  globalThis.fetch = (async (u: string, i: RequestInit) => (n++ < 3 ? new Response("rate limit", { status: 429, headers: { "retry-after": "0" } }) : fake(u, i))) as typeof fetch;
  try { assert.equal((await check(far)).kind, "fix"); } finally { s.stop(); }
});
test("a right answer is not put right with the same thing in other words", async () => {
  const low = { ...far, turns: [{ who: "you" as const, text: "Low light spreads its heat over more ground and gives less heat." }] };
  const put = { fixes: [{ n: 1, really: "Low light spreads over a larger area, so each spot gets less heat.", verdict: "wrong", line: "Really, low light spreads out, so each spot gets less heat.", fact: "Low light spreads out, so each spot gets less heat.", name: "Low light", ask: "Why does low light give less heat?" }] };
  const c = { ...claim, said: "Low light spreads its heat over more ground", meaning: "Low light spreads its heat over more ground and gives less heat." };
  const run = async (echo: number) => { const s = sarvam({ facts: { ...facts, claims: [c] }, right: put }, (x) => (/state this idea/.test(x) ? echo : /Is the correction right|Is the claim/.test(x) ? 0.9 : 0.1)); try { return await check(low); } finally { s.stop(); } };
  assert.equal((await run(0.9)).kind, undefined);
  assert.equal((await run(0.1)).kind, "fix");
});
const put = { fixes: [{ n: 1, really: "Winter comes from the tilt.", verdict: "wrong", line: "It is not the distance. It is the tilt.", fact: "Winter comes from the tilt of the Earth.", name: "The tilt", ask: "Why does the tilt make it cold?" }] };
const both = (x: string) => (/Is the correction right|Is the claim/.test(x) ? 0.9 : 0.1);
const says = (student: string) => ({ checks: [{ n: 1, truth: "Winter comes from the tilt of the axis.", student }] });

test("nobody is told they are wrong when the outside model says they are right", async () => {
  for (const [student, kind] of [["wrong", "fix"], ["right", undefined], ["unsure", undefined]] as const) {
    const s = sarvam({ facts, right: put, second: says(student) }, both);
    try { assert.equal((await check(far)).kind, kind, student); } finally { s.stop(); }
  }
});
test("the outside model is only asked when something looks wrong, and it can't call anyone wrong alone", async () => {
  const s = sarvam({ facts: { ...facts, claims: [{ ...claim, ok: "right" }] }, right: put, second: says("wrong") }, () => 0.1);
  try { assert.equal((await check(far)).kind, undefined); assert.ok(!s.calls.some((c) => c.name === "second")); } finally { s.stop(); }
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
