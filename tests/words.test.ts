import assert from "node:assert/strict";
import { test } from "node:test";
import { hanging, hasWord, joinNumbers, leaked, listenFor, opener, unread, without } from "../lib/words.ts";
import type { Report } from "../lib/types.ts";

test("spelled out part numbers are joined", () => {
  assert.equal(joinNumbers("Nenu ESP three two tho DHT one one kuda vaadaanu"), "Nenu ESP32 tho DHT11 kuda vaadaanu");
  assert.equal(joinNumbers("I had three two-wheelers and one IT job"), "I had three two-wheelers and one IT job");
});
test("a word from our own instructions is seen in a line of theirs", () => {
  const said = "Paint keeps the water and air away from the metal.", rules = "Their words come from speech recognition, so quietly fix a word. Keep the water.";
  assert.deepEqual(leaked("Paint keeps the water and air away from the speech.", said, rules), ["speech"]);
  assert.deepEqual(leaked("Paint protects metal from the water and air.", said, rules), []);
  assert.deepEqual(leaked("Speech is sound.", "My speech was long.", rules), []);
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
test("a word of their own language is taken out whole, and nothing else changes", () => {
  assert.equal(without("The body veganga fights, veganga.", ["veganga"]), "The body fights,.");
  assert.equal(without("The cat is in the category", ["cat"]), "The is in the category");
});
test("saying what you will talk about is not an idea, talking about yourself is", () => {
  for (const s of ["I am talking about photosynthesis.", "I will tell you how the ball swings in cricket.", "Today I'm going to explain what deadlock is.", "Let me tell you about rain."]) assert.ok(opener(s), s);
  for (const s of ["I will use a sensor to check water.", "I will tell the farmer by SMS.", "We tell the server which row to lock.", "The judge explains the law.", "I tested it in our field."]) assert.ok(!opener(s), s);
});
test("pages that could not be read are named", () => {
  assert.match(unread([4]), /on page 4\./);
  assert.match(unread([2, 5, 9]), /on pages 2, 5 and 9\./);
});
