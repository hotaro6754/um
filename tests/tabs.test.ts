import assert from "node:assert/strict";
import { test } from "node:test";
import type { State } from "../lib/types.ts";

const box = new Map<string, string>();
const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
const tab = async (name: string) => (await import(`../lib/store.ts?${name}`)) as typeof import("../lib/store.ts");
const chat = (id: string) => ({ id, createdAt: 1, lang: "en", title: id, parts: [], turns: [] }) as unknown as State["chats"][number];

test("a change in one tab keeps what was said in another", async () => {
  Object.assign(globalThis, { localStorage: store });
  const [one, two] = [await tab("one"), await tab("two")];
  let a = one.load(), b = two.load();
  a = { ...one.latest(a), chats: [chat("rain")] }; one.save(a);
  b = { ...two.latest(b), quiet: true }; two.save(b);
  assert.deepEqual([b.chats.map((c) => c.id), b.quiet], [["rain"], true]);
  a = one.latest(a);
  assert.equal(a.quiet, true);
  assert.equal(one.latest(a), a, "nothing new, so its own copy is used");
});
test("with no storage at all, the tab goes on with its own copy", async () => {
  const no = () => { throw new Error("denied"); };
  Object.assign(globalThis, { localStorage: { getItem: no, setItem: no } });
  const one = await tab("three"), held = { ...one.EMPTY, chats: [chat("rain")] };
  one.save(held);
  assert.equal(one.latest(held), held);
  const full = await tab("four"); // reading works, and there is no room to write
  Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: no } });
  full.save(held);
  assert.equal(full.latest(held), held);
});
