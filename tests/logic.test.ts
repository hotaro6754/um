import assert from "node:assert/strict";
import { test } from "node:test";
import { gained, joined, known, once, saidNow, splitEnglish, stuck, theirWords, told2, verdictOf } from "../lib/logic.ts";
import type { Session, Take } from "../lib/types.ts";

const day = 86_400_000, now = new Date(2026, 11, 28, 12).getTime();
const take = (kind: Take["kind"], v: string, at = now): Take => ({ kind, text: "x", at, verdicts: Object.fromEntries([...v].map((c, i) => [`p${i + 1}`, c === "y" ? "said" : c === "?" ? "unsure" : "missing"])) });
const story = (takes: Take[], topic = "talk"): Session => ({ id: "s", createdAt: now, lang: "te", topic, title: "t", question: "q", points: [1, 2, 3].map((n) => ({ id: `p${n}`, own: "", en: "e" })), takes, lines: {} });

test("a point is said only when the judge is confident", () => {
  assert.deepEqual([0.9, 0.7, 0.5, 0.3, 0].map(verdictOf), ["said", "said", "unsure", "missing", "missing"]);
});
test("own-script words are taken out of an English take", () => {
  assert.deepEqual(splitEnglish("The sensor చూస్తుంది, oxygen"), { english: "The sensor oxygen", slipped: ["చూస్తుంది"] });
});
test("everything Um heard counts, and unsure in English still counts as stuck", () => {
  assert.deepEqual(stuck(story([{ ...take("own", ""), verdicts: {} }, take("english", "y?n")])), ["p2", "p3"]);
});
test("an old subject question never calls something stuck that the student did not know", () => {
  const s = story([take("own", "yyn"), take("english", "ynn")]);
  assert.deepEqual(known(s), ["p1", "p2"]);
  assert.deepEqual(stuck(s), ["p2"]);
});
test("a retry adds to what came out, and a worse retry takes nothing away", () => {
  const retry = take("retry", "nyn"), s = story([take("own", "yyy"), take("english", "ynn"), retry]);
  assert.deepEqual(gained(s, retry), ["p2"]);
  assert.deepEqual(stuck(s), ["p3"]);
});
test("a point forgotten in the retest is stuck again, until it is said again", () => {
  const s = story([take("english", "yyy", now - day), take("retry", "yyy", now - day), take("retest", "yny")]);
  assert.deepEqual([...saidNow(s)], ["p1", "p3"]);
  assert.deepEqual(stuck(s), ["p2"]);
  assert.deepEqual(stuck({ ...s, takes: [...s.takes, take("retry", "nyn")] }), []);
});
test("a slipped word still counts when speech to text spelled it a little wrong", () => {
  const heard = "The memory cells గుర్తుంచకుంటై the virus";
  const own = (list: { own: string; en: string }[]) => theirWords(list, heard).map((w) => w.own);
  assert.deepEqual(own([{ own: "గుర్తుంచుకుంటాయి", en: "remember" }]), ["గుర్తుంచుకుంటాయి"]);
  assert.deepEqual(own([{ own: "గుర్తుంచకుంటై", en: "remember" }]), ["గుర్తుంచకుంటై"]);
  assert.deepEqual(own([{ own: "పోరాడుతుంది", en: "fights" }, { own: "శత్రువు", en: "enemy" }]), []);
  assert.deepEqual(own([{ own: "గుర్తుంచుకుంటాయి", en: "గుర్తు" }, { own: "memory", en: "memory" }]), []);
});
test("told in English once is told, and one slipped word still counts as mixed", () => {
  const s: Session = { ...story([{ ...take("own", ""), text: "Plants make food from light." }]), lang: "en" };
  assert.equal(once(s), true);
  assert.deepEqual([[...saidNow(s)], stuck(s)], [["p1", "p2", "p3"], []]);
  assert.equal(once({ ...s, lang: "te" }), false);
  assert.equal(once({ ...s, mixed: true }), false, "veganga, in English letters");
  assert.equal(once({ ...s, takes: [{ ...s.takes[0], text: "Plants make ఆహారం from light." }] }), false);
  assert.equal(once({ ...s, takes: [...s.takes, take("english", "ynn")] }), false, "an old story keeps the round it had");
});
test("telling it again adds what is new, and never changes or repeats what was there", () => {
  const p = (id: string, en: string) => ({ id, own: "", en }), had = [p("p1", "Plants make food."), p("p3", "Roots drink water.")];
  assert.deepEqual(joined(had, [p("p1", "plants make food"), p("p2", "Leaves let water out.")]), [...had, p("p4", "Leaves let water out.")]);
  assert.deepEqual(joined(had, []), had);
});
test("Bun opens after the second telling, and after the first only when it was all in English", () => {
  const mixed = story([take("own", "yyn")]), english = { ...mixed, lang: "en" as const, takes: [{ ...take("own", "yyn"), text: "Plants make food from light." }] };
  assert.equal(told2(mixed, false), false);
  assert.equal(told2({ ...mixed, takes: [...mixed.takes, take("own", "yyy")] }, false), false, "adding more is not the second telling");
  assert.equal(told2({ ...mixed, takes: [...mixed.takes, take("english", "ynn")] }, false), true);
  assert.equal(told2(english, false), true);
  assert.equal(told2(mixed, true), true, "who has been with Bun can go back");
});
