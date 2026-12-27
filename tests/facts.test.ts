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
