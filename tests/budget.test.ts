import assert from "node:assert/strict";
import { test } from "node:test";
import { budget, type Board, type Tally } from "../lib/budget.ts";

const board = () => { const m = new Map<string, Tally>(); const b: Board = { get: async (k) => m.get(k), set: async (k, v) => m.set(k, v) }; return { b, m }; };
const day = Date.UTC(2026, 11, 26, 9);

test("two copies of the server share one daily limit", async () => {
  const { b } = board(), a = budget(b, () => 40), c = budget(b, () => 40);
  let ok = 0;
  for (let i = 0; i < 200; i++) if (await (i % 2 ? a : c)(`net${i % 5}`) === "ok") ok++;
  assert.ok(ok >= 40 && ok <= 44, `${ok}`); // the last few before a copy looks at the board again
});
test("one network can use half of the day, the others go on", async () => {
  const { b } = board(), a = budget(b, () => 20);
  const got = [];
  for (let i = 0; i < 12; i++) got.push(await a("one"));
  assert.equal(got.filter((x) => x === "ok").length, 10);
  assert.equal(got.at(-1), "network");
  assert.equal(await a("two"), "ok");
});
test("calls made at the same moment are all counted", async () => {
  const { b } = board(), a = budget(b, () => 30);
  const got = await Promise.all(Array.from({ length: 80 }, (_, i) => a(`n${i % 4}`)));
  assert.equal(got.filter((x) => x === "ok").length, 30);
});
test("a new day starts from zero, and a broken board still leaves a limit", async () => {
  let t = day;
  const { b } = board(), a = budget(b, () => 4, { now: () => t });
  for (const who of ["a", "b", "c", "d"]) assert.equal(await a(who), "ok");
  assert.equal(await a("e"), "day");
  t += 86_400_000;
  assert.equal(await a("e"), "ok");
  const down: Board = { get: async () => { throw new Error("down"); }, set: async () => {} }, d = budget(down, () => 6);
  const got = [];
  for (let i = 0; i < 9; i++) got.push(await d(`n${i % 3}`));
  assert.equal(got.filter((x) => x === "ok").length, 6);
});
