import assert from "node:assert/strict";
import { test } from "node:test";
import { sweep, tails, unread } from "../lib/agree.ts";
import { sarvam } from "./fake.ts";

/* "The moisture is staying inside only, so the plant gets water. That is why farmers do tillage." */
const said = [["the moisture is staying inside only", "Moisture stays inside."], ["so the plant gets water", "The plant gets water because the moisture stays inside."], ["That is why farmers do tillage", "Farmers do tillage for this reason."]].map(([said, meaning]) => ({ said, meaning }));
const wrong = { ok: "wrong" }, right = { ok: "right" }, doubt = { ok: "unsure", doubt: true as const };
const go = async (found: { ok: string; doubt?: true }[], tail: number, fact: number) => { const s = sarvam({}, () => fact, 0.9, tail); try { return [...(await tails(said, found))]; } finally { s.stop(); } };

test("the true end of a wrong sentence is not a second mistake", async () => {
  assert.deepEqual(await go([wrong, wrong, wrong], 0.1, 0.8), [1, 2]);
  assert.deepEqual(await go([wrong, doubt, right], 0.1, 0.8), [1]);
});
test("a second mistake stays, and so does the first one", async () => {
  assert.deepEqual(await go([wrong, wrong, wrong], 0.9, 0.05), []);
  assert.deepEqual(await go([right, wrong, right], 0.1, 0.9), []);
});
test("nothing is let go when there is no mistake, or when nobody could check", async () => {
  assert.deepEqual(await go([doubt, doubt, right], 0.1, 0.9), []);
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response("no", { status: 400 })) as typeof fetch;
  try { assert.deepEqual([...(await tails(said, [wrong, wrong, wrong]))], []); } finally { globalThis.fetch = real; }
});

const LONG = ["The farmer looks at the soil first.", "He turns it with a plough.", "Is that clear?", "The roots make all the sugar.", "Then he puts the seeds in lines."];
const odd = async (sure: (q: string) => number) => { const s = sarvam({}, sure); try { return await sweep("Farming", LONG.join(" ")); } finally { s.stop(); } };
test("every sentence of a long talk is read, and only what looks wrong comes back", async () => {
  assert.deepEqual(await odd((q) => (/sugar/.test(q) ? 0.9 : 0.05)), [LONG[3]]);
  assert.deepEqual(await odd(() => 0.05), []);
  assert.deepEqual((await odd((q) => (/plough/.test(q) ? 0.4 : 0.8))).at(-1), LONG[1], "the worst first");
  assert.ok(!(await odd(() => 0.9)).includes(LONG[2]), "a question is not a claim");
});
test("what was written down already is not added again, and never more than four", () => {
  assert.deepEqual(unread(LONG, [{ said: "He turns it with a plough" }, { said: "all the sugar" }]), [LONG[0], LONG[2], LONG[4]]);
  assert.equal(unread(Array.from({ length: 9 }, (_, i) => `Sentence number ${i} is here.`), []).length, 4);
});
