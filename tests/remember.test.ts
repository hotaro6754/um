import assert from "node:assert/strict";
import { test } from "node:test";
import { saidNow, stuck } from "../lib/logic.ts";
import { ago, umsOf, waiting } from "../lib/remember.ts";
import type { Recall, Session, State, Take } from "../lib/types.ts";

const day = 86_400_000, now = new Date(2026, 11, 26, 12).getTime();
const take = (kind: Take["kind"], v: string, at = now): Take => ({ kind, text: "x", at, verdicts: Object.fromEntries([...v].map((c, i) => [`p${i + 1}`, c === "y" ? "said" : c === "?" ? "unsure" : "missing"])) });
const recall = (id: string, said: boolean, at: number): Recall => ({ id, said, at, text: said ? "x" : "" });
const story = (takes: Take[], recalls: Recall[] = [], id = "s"): Session => ({ id, createdAt: now, lang: "te", topic: "talk", title: "t", question: "q", points: [1, 2, 3].map((n) => ({ id: `p${n}`, own: "virus ని గుర్తుంచుకుంటాయి", en: "e" })), takes, lines: {}, recalls });
const state = (...sessions: Session[]): State => ({ v: 1, profile: null, sessions, reports: [], chats: [], vivas: [] });
const ids = (s: Session, at: number) => waiting(state(s), at).map((x) => x.point.id);

test("what did not come out waits for the next day, even if it was practised after", () => {
  const s = story([take("english", "ynn"), take("retry", "nyn", now + 1000)]);
  assert.deepEqual(ids(s, now + 2000), []);
  assert.deepEqual(ids(s, now + day), ["p3", "p2"]); // the one that never came out is asked first
});
test("twenty minutes past midnight is not the next day, but the next morning is", () => {
  const late = new Date(2026, 11, 26, 23, 50).getTime(), s = story([take("english", "yyn", late)]);
  assert.deepEqual(ids(s, late + 20 * 60_000), []);
  assert.deepEqual(ids(s, late + 9 * 3_600_000), ["p3"]);
  assert.equal(umsOf({ ...s, recalls: [recall("p3", true, late + 20 * 60_000)] })[0].gone, false);
  assert.equal(umsOf({ ...s, recalls: [recall("p3", true, late + 9 * 3_600_000)] })[0].gone, true);
});
test("saying it with no help on a later day clears it for good", () => {
  const s = story([take("english", "yyn")], [recall("p3", true, now + day)]);
  assert.equal(umsOf(s)[0].gone, true);
  assert.deepEqual(ids(s, now + 5 * day), []);
});
test("saying it again the same day is practice, so it still comes back", () => {
  const s = story([take("english", "yyn")], [recall("p3", true, now + 1000)]);
  assert.equal(umsOf(s)[0].gone, false);
  assert.deepEqual(ids(s, now + day), ["p3"]);
});
test("one that did not come out again waits one more day, and can then be cleared", () => {
  const helped = take("retry", "nny", now + day + 1000), s = story([take("english", "yyn"), helped], [recall("p3", false, now + day)]);
  assert.deepEqual(ids(s, now + day + 2000), []);
  assert.deepEqual(ids(s, now + 2 * day), ["p3"]);
  assert.equal(umsOf({ ...s, recalls: [...s.recalls!, recall("p3", true, now + day + 3000)] })[0].gone, false); // right after help
  assert.equal(umsOf({ ...s, recalls: [...s.recalls!, recall("p3", true, now + 2 * day)] })[0].gone, true);
});
test("something forgotten is an um again in the story, until it is said again", () => {
  const s = story([take("english", "yyn"), take("retry", "nny", now + 1)], [recall("p3", false, now + day)]);
  assert.deepEqual(stuck(s), ["p3"]);
  assert.ok(saidNow({ ...s, takes: [...s.takes, take("retry", "nny", now + day + 1)] }).has("p3"));
  assert.ok(saidNow({ ...s, recalls: [...s.recalls!, recall("p3", true, now + 2 * day)] }).has("p3"));
});
test("nothing waits before the English round, or when the cue would give the answer away", () => {
  assert.deepEqual(ids(story([{ ...take("own", ""), verdicts: {} }]), now + day), []);
  const s = story([take("english", "nyy")]);
  s.points[0].own = "Memory cells remember the virus";
  assert.deepEqual(ids(s, now + day), []);
  s.lines.p1 = { en: "e", own: "Memory cells virus ని గుర్తుంచుకుంటాయి" };
  assert.deepEqual(waiting(state(s), now + day).map((x) => x.cue), ["Memory cells virus ని గుర్తుంచుకుంటాయి"]);
});
test("it says when it was in plain words", () => {
  assert.deepEqual([now, now - day, now - 3 * day].map((t) => ago(t, now)), ["Today", "Yesterday", "3 days ago"]);
});
