import assert from "node:assert/strict";
import { test } from "node:test";
import { tails } from "../lib/agree.ts";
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
