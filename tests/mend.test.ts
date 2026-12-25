import assert from "node:assert/strict";
import { test } from "node:test";
import { mend } from "../lib/mend.ts";

const shape = { required: ["question", "basis", "page"], properties: { question: { type: "string" }, basis: { type: "string" }, page: { type: "integer" } } };
test("an answer that stopped just before its last number is still used", () => {
  const want = { question: "Why?", basis: "said", page: 0 };
  assert.deepEqual(mend('{\n "question": "Why?",\n "basis": "said"', shape), want);
  assert.deepEqual(mend('{\n "question": "Why?",\n "basis": "said",\n  \n', shape), want);
  assert.deepEqual(mend('{"question": "Why?", "basis": "said", "page":', shape), want);
});
test("a whole answer is left alone, and one with words missing is not used", () => {
  assert.deepEqual(mend('{"question":"Why?","basis":"document","page":6}', shape), { question: "Why?", basis: "document", page: 6 });
  assert.equal(mend('{"question": "Why?"', shape), null);
  assert.equal(mend('{"question": "Why do pla', shape), null);
  assert.equal(mend("", shape), null);
});
