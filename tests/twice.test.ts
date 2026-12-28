import assert from "node:assert/strict";
import { test } from "node:test";
import { twice } from "../lib/sarvam.ts";

const after = <T>(ms: number, x: T | Error) => new Promise<T>((ok, no) => setTimeout(() => (x instanceof Error ? no(x) : ok(x)), ms));
test("a call that hangs gets a second one next to it, and the first answer counts", async () => {
  let n = 0;
  assert.equal(await twice(() => after(++n === 1 ? 500 : 5, n), 20), 2);
  n = 0;
  assert.equal(await twice(() => after(5, ++n), 40), 1);
  await after(60, 0);
  assert.equal(n, 1, "a quick call is made once");
});
test("a mistake is told at once, and one bad try of two is not the end", async () => {
  let n = 0;
  await assert.rejects(twice(() => (n++, after(1, new Error("over the limit"))), 30), /limit/);
  await after(40, 0);
  assert.equal(n, 1, "no second try after a clear no");
  n = 0;
  assert.equal(await twice(() => (++n === 1 ? after(60, "slow") : after<string>(5, new Error("busy"))), 15), "slow");
  n = 0;
  await assert.rejects(twice(() => after(++n === 1 ? 40 : 30, new Error(`no ${n}`)), 10));
});
