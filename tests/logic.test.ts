import assert from "node:assert/strict";
import { test } from "node:test";
import { gained, known, nextStep, quadrant, saidNow, reportScore, retestDue, splitEnglish, stuck, today, verdictOf } from "../lib/logic.ts";
import { QUESTIONS } from "../lib/questions.ts";
import type { Session, Take } from "../lib/types.ts";

const day = 86_400_000, now = new Date(2026, 11, 28, 12).getTime();
const take = (kind: Take["kind"], v: string, at = now): Take => ({ kind, text: "x", at, verdicts: Object.fromEntries([...v].map((c, i) => [`p${i + 1}`, c === "y" ? "said" : c === "?" ? "unsure" : "missing"])) });
const story = (takes: Take[], topic: Session["topic"] = "project"): Session => ({ id: "s", createdAt: now, lang: "te", topic, title: "t", question: "q", points: [1, 2, 3].map((n) => ({ id: `p${n}`, own: "", en: "e" })), takes, lines: {} });

test("a point is said only when the judge is confident", () => {
  assert.deepEqual([0.9, 0.7, 0.5, 0.3, 0].map(verdictOf), ["said", "said", "unsure", "missing", "missing"]);
});
test("own-script words are taken out of an English take", () => {
  assert.deepEqual(splitEnglish("The sensor చూస్తుంది, oxygen"), { english: "The sensor oxygen", slipped: ["చూస్తుంది"] });
});
test("project: every point is known, and unsure still counts as stuck", () => {
  assert.deepEqual(stuck(story([take("own", "yyy"), take("english", "y?n")])), ["p2", "p3"]);
});
test("subject: never call something stuck that the student did not know", () => {
  const s = story([take("own", "yyn"), take("english", "ynn")], "os");
  assert.deepEqual(known(s), ["p1", "p2"]);
  assert.deepEqual(stuck(s), ["p2"]);
});
test("a retry adds to what came out, and a worse retry takes nothing away", () => {
  const retry = take("retry", "nyn"), s = story([take("own", "yyy"), take("english", "ynn"), retry]);
  assert.deepEqual(gained(s, retry), ["p2"]);
  assert.deepEqual(stuck(s), ["p3"]);
});
test("the no-help test opens the next day, once, and comes first", () => {
  const s = story([take("english", "yyy")]);
  assert.equal(retestDue(s, now), false);
  assert.equal(retestDue(s, now + day), true);
  assert.equal(nextStep(s, now + day), "retest");
  assert.equal(retestDue({ ...s, takes: [...s.takes, take("retest", "yyy", now + day)] }, now + 2 * day), false);
  assert.equal(today({ v: 1, profile: null, sessions: [s], reports: [], chats: [], levels: { os: 2, dbms: 2, java: 2 } }, now + day)?.step, "retest");
});
test("knows and says", () => {
  const q = (own: string, en: string) => quadrant(story([take("own", own), take("english", en)], "os"));
  assert.deepEqual([q("yyy", "yyy"), q("yyy", "nnn"), q("nnn", "yyn"), q("nnn", "nnn")], ["harder", "say-it", "explain-why", "learn-it"]);
});
test("every question has three ideas and its own id", () => {
  assert.ok(QUESTIONS.every((q) => q.ideas.length === 3 && q.ideas.every(Boolean)));
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length);
});
test("a report keeps knowing, saying and the surprise round apart", () => {
  const points = story([]).points, item = (cold: boolean) => ({ question: "q", points, cold });
  const r = { id: "r", createdAt: 0, title: "t", pages: 1, items: [item(false), item(true)] };
  const s = (n: number, takes: Take[]) => ({ ...story(takes, "report"), reportId: "r", item: n });
  assert.deepEqual(reportScore(r, [s(0, [take("english", "ynn"), take("own", "nyn")]), s(1, [take("english", "nnn")])]), { know: 2, say: 1, ideas: 3, cold: 0, coldIdeas: 3, coldDone: true });
});
test("a point forgotten in the retest is stuck again, until it is said again", () => {
  const s = story([take("english", "yyy", now - day), take("retry", "yyy", now - day), take("retest", "yny")]);
  assert.deepEqual([...saidNow(s)], ["p1", "p3"]);
  assert.deepEqual(stuck(s), ["p2"]);
  assert.equal(nextStep(s, now), "retry");
  assert.deepEqual(stuck({ ...s, takes: [...s.takes, take("retry", "nyn")] }), []);
});
