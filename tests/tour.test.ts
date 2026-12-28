import assert from "node:assert/strict";
import { test } from "node:test";
import { finished, free, stepOf, touring, where } from "../lib/tour.ts";
import type { Chat, Session, State, Viva } from "../lib/types.ts";

const session = { id: "s", createdAt: 1, topic: "talk", title: "Rain", lang: "en", question: "", points: [], takes: [], lines: {} } as Session;
const chat = { id: "c", createdAt: 2, lang: "en", title: "Rain", from: "s", parts: [], turns: [{ who: "you", text: "Rain falls." }] } as unknown as Chat;
const viva = { id: "v", createdAt: 3, turns: [{}] } as unknown as Viva;
const at = (more: Partial<State> = {}, tour = true): State => ({ v: 1, profile: { name: "Asha", lang: "te", createdAt: 1, ...(tour && { tour: true as const }) }, sessions: [], reports: [], chats: [], vivas: [], ...more });

test("the first round goes Um, Bun, examiner, and a refresh finds the step again", () => {
  const steps = [at(), at({ sessions: [session] }), at({ sessions: [session], chats: [chat] }), at({ sessions: [session], chats: [chat], vivas: [viva] })].map(where);
  assert.deepEqual(steps, [{ name: "tell" }, { name: "know", id: "s" }, { name: "bun", id: "c" }, { name: "viva", id: "v" }]);
  assert.deepEqual(steps.map(stepOf), [1, 1, 2, 3]);
  assert.equal(stepOf({ name: "setup" }), 0);
});

test("a chat that has only just been opened does not lose what Um heard", () => {
  assert.deepEqual(where(at({ sessions: [session], chats: [{ ...chat, turns: [] }] })), { name: "know", id: "s" });
});

test("it ends with the first last page, or a skip, and never comes back", () => {
  const done = finished(at({ vivas: [{ ...viva, result: {} } as unknown as Viva] }));
  assert.equal(touring(done), false);
  assert.equal(touring(finished(at({ vivas: [viva] }))), true);
  assert.equal(touring({ ...done, vivas: [viva] }), false, "answering one more question after the last page does not start it again");
  assert.equal(touring(free(at())), false);
  assert.equal(touring(at({ sessions: [session] }, false)), false, "somebody who was here before never sees it");
});
