import assert from "node:assert/strict";
import { test } from "node:test";
import { intime, LATE, LIMIT, SERVER, SPARE, twice } from "../lib/intime.ts";
import { route } from "../lib/route.ts";
import { judge } from "../lib/sarvam.ts";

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
test("nobody waits longer than the limit, and what hangs is let go", async () => {
  let gone = 0;
  const never = (signal: AbortSignal) => new Promise<string>((_, no) => signal.addEventListener("abort", () => { gone++; no(new Error("aborted")); }));
  const t0 = Date.now();
  await assert.rejects(intime(never, 40, 15), { message: LATE });
  assert.ok(Date.now() - t0 < 200);
  assert.equal(gone, 2, "both tries are stopped");
  assert.equal(await intime((signal, spare) => (spare ? after(5, "second") : never(signal)), 200, 15), "second", "a lost reply is asked for again on its own");
  assert.equal(await intime(async () => "first", 200, 15), "first");
  await assert.rejects(intime(async () => { throw new Error("offline"); }, 200, 15), /offline/);
  assert.ok(SPARE < SERVER && SERVER < LIMIT, "the server stops before the phone does");
});
test("the server gives up in time, and says so in plain words", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = ((_: string, init: RequestInit) => new Promise((_, no) => init.signal!.addEventListener("abort", () => no(init.signal!.reason)))) as typeof fetch;
  try {
    const go = route(async () => Response.json(await judge("x", { a: "b" })), 120, 400);
    const r = await go(new Request("http://um.test/api", { method: "POST", headers: { origin: "http://um.test", host: "um.test" } }));
    assert.deepEqual([r.status, await r.json()], [504, { error: LATE }]);
  } finally { globalThis.fetch = real; }
});
