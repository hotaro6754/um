import assert from "node:assert/strict";
import { test } from "node:test";
import { hanging, hasWord, joinNumbers, listenFor } from "../lib/words.ts";
import type { Report } from "../lib/types.ts";

test("spelled out part numbers are joined", () => {
  assert.equal(joinNumbers("Nenu ESP three two tho DHT one one kuda vaadaanu"), "Nenu ESP32 tho DHT11 kuda vaadaanu");
  assert.equal(joinNumbers("I had three two-wheelers and one IT job"), "I had three two-wheelers and one IT job");
});
test("a sentence that needs more is not finished", () => {
  for (const s of ["It is free and", "I used it because.", "So,", "Kyunki"]) assert.ok(hanging(s), s);
  for (const s of ["It is free.", "The fish die in one night.", "I don't know"]) assert.ok(!hanging(s), s);
});
test("report names come first, plain words never, and at most 50", () => {
  const r = { ideas: [{ name: "NodeMCU", note: "", quote: "We used the NodeMCU board with a MQ135 sensor and HiveMQ for the farmer.", page: 1 }] } as unknown as Report;
  const w = listenFor(r);
  assert.deepEqual(w.slice(0, 3), ["NodeMCU", "MQ135", "HiveMQ"]);
  assert.ok(w.length <= 50 && !w.includes("farmer"));
});
test("a hard word must be a whole word", () => {
  assert.ok(!hasWord("raitu phone ki alert", "pH"));
  assert.ok(hasWord("We checked the pH.", "pH") && hasWord("made in Node.js, fast", "Node.js") && hasWord("Mutual exclusion, hold", "mutual exclusion"));
});
