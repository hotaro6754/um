import assert from "node:assert/strict";
import { test } from "node:test";
import { free, mend, junk } from "../lib/mend.ts";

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

const FORM = { type: "object", required: ["title", "parts", "depth"], properties: { title: { type: "string", minLength: 3, maxLength: 10 }, depth: { type: "integer" }, parts: { type: "array", minItems: 1, maxItems: 2, items: { type: "object", required: ["how"], properties: { how: { type: "string", enum: ["clear", "thin"] } } } } } };
test("an answer written freely is checked here", () => {
  assert.deepEqual(free('Here it is:\n```json\n{"title":"Rain formation","depth":"2","extra":1,"parts":[{"how":"clear"},{"how":"maybe"},{"how":"thin"}]}\n```', FORM), { title: "Rain forma", depth: 2, parts: [{ how: "clear" }] });
  for (const bad of ["", "no idea", '{"title":"Rain"}', '{"title":"Rain","depth":1,"parts":[]}', '{"title":"R","depth":1,"parts":[{"how":"clear"}]}', '{"title":"Rain","depth":1,"parts":[{"how":']) assert.equal(free(bad, FORM), null, bad);
});

test("a last page with one slip at the end is not thrown away", () => {
  const page = { type: "object", required: ["plan", "next", "talk"], properties: { plan: { type: "array", items: { type: "string", minLength: 1 } }, next: { type: "string", minLength: 5 }, talk: { type: "string", maxLength: 400 } } };
  const want = { plan: ["One."], next: "Why is that?", talk: "Clear." };
  for (const x of ['{"plan":["One."],"next":"Why is that?","talk":"Clear."]}', '{"plan":["One."],"next":"Why is that?"\n  "talk": "Clear."\n}', '{"plan":["One."]\n"next":"Why is that?"\n"talk":"Clear."]}']) assert.deepEqual(free(x, page), want, x);
  assert.deepEqual(mend('{"plan":["One."],"next":"Why is that?"\n', page), { ...want, talk: "" });
  assert.deepEqual(free('{"plan":["One."],"next":"Why is that?"}', page), { ...want, talk: "" });
  assert.equal(free('{"plan":["One."],"talk":"Clear."}', page), null, "his question may not be missing");
});
test("the model's own markup is not an answer", () => {
  assert.equal(junk({ reply: "<reply></arg_key>", question: "Why?" }), true);
  assert.equal(junk({ questions: [{ ask: "<&spare&>?" }] }), true);
  assert.equal(junk({ points: [{ en: "The Earth moves farther from the Sun.','field':'Earth science','ask':'How do farmers decide?'}],", own: "x" }] }), true, "the rest of the form inside one idea");
  assert.equal(junk({ en: "He said 'yes', 'no', and then: 'maybe'." }), false);
  assert.equal(junk({ ask: "What does <div> do when a < b?", n: 1, l: [] }), false);
});

test("an answer whose bracket closed too early is still read whole", () => {
  const shape = { type: "object", required: ["parts", "got"], properties: { parts: { type: "array", items: { type: "object", required: ["idea"], properties: { idea: { type: "string" } } } }, got: { type: "string" } } };
  assert.deepEqual(free('{"parts":[{"idea":"heat"},{"idea":"wire"}]}\n"got":"It gets hot."}', shape), { parts: [{ idea: "heat" }, { idea: "wire" }], got: "It gets hot." });
  assert.equal(free('{"parts":[{"idea":"heat"}]}', shape), null);
});
