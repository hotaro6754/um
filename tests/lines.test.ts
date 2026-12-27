import assert from "node:assert/strict";
import { test } from "node:test";
import { fits, ideas } from "../lib/lines.ts";
import { sarvam } from "./fake.ts";

const repo = { id: "p1", own: "RBI banks కి loan ఇచ్చే rate repo rate", en: "Repo rate is the interest rate at which the RBI lends to banks." };
const line = (en: string) => ({ p1: { en, own: "అదే", words: [] } });

test("a line that says something else gives way to their own idea", async () => {
  const s = sarvam({}, (_, about) => (/gives repo rate to banks/.test(about) ? 0.5 : 0.9));
  try {
    assert.equal((await fits([repo], line("RBI gives repo rate to banks."))).p1.en, repo.en);
    assert.equal((await fits([repo], line("RBI gives repo rate to banks."))).p1.own, repo.own);
    assert.equal((await fits([repo], line("Repo rate is what banks pay the RBI."))).p1.en, "Repo rate is what banks pay the RBI.");
  } finally { s.stop(); }
});
test("a line in their own script is not an English line, even when the check is down", async () => {
  const s = sarvam({}, () => { throw new Error("down"); });
  try { assert.equal((await fits([repo], line("RBI banks को पैसा देता है"))).p1.en, repo.en); } finally { s.stop(); }
});

const mic = { id: "p1", own: "", en: "I am just testing the system right now." }, leaf = { id: "p2", own: "", en: "Leaves make food from light." };
test("testing the microphone is not an idea", async () => {
  const s = sarvam({}, (x) => (/Does the student's answer state/.test(x) ? 0.95 : /testing the system/.test(x) ? 0.95 : 0.05));
  try {
    assert.deepEqual((await ideas("Hello, hello, testing.", [mic], "")).points, []);
    const r = await ideas("Testing. Leaves make food from light.", [mic, leaf], "How do leaves do it?");
    assert.deepEqual(r.points.map((p) => [p.id, p.en]), [["p1", leaf.en]]);
    assert.equal(r.ask, "How do leaves do it?");
  } finally { s.stop(); }
});
test("Um does not ask a question that rests on something untrue", async () => {
  const s = sarvam({}, (x) => (/Does the student's answer state/.test(x) ? 0.95 : /distance change/.test(x) ? 0.9 : 0.05));
  try { assert.equal((await ideas("Seasons come from distance.", [leaf], "Why does the Earth's distance change so much?")).ask, ""); } finally { s.stop(); }
});
