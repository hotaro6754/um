import assert from "node:assert/strict";
import { test } from "node:test";
import { homeOf, spoken, startIn } from "../lib/spoken.ts";

test("someone who picked Hindi and speaks only English is answered in English", () => {
  for (const s of ["Photosynthesis is how plants make their own food. The leaves take in sunlight.", "I do not know.", "Because the light spreads out.", "My grandmother in Vijayawada grows brinjal."]) assert.equal(spoken(s, "hi", "hi"), "en", s);
});
test("English words inside their own language change nothing", () => {
  for (const s of ["Basically, database index एक B-tree structure है जो query performance को improve करता है।", "Photosynthesis में plants sunlight use करते हैं।", "मुझे नहीं पता।"]) assert.equal(spoken(s, "hi", "hi"), "hi", s);
  assert.equal(spoken("Index లేకపోతే database ప్రతి row-ని check చేస్తుంది. దాన్ని full table scan అంటారు.", "te", "te"), "te");
});
test("a bare term is not a language, so he stays in the one they were in", () => {
  for (const s of ["Full table scan.", "B-tree", "Photosynthesis", "Yes.", "", "42"]) for (const was of ["hi", "en"] as const) assert.equal(spoken(s, "hi", was), was, s);
});
test("going back to Hindi, or mixing again, goes back at once", () => {
  assert.equal(spoken("मुझे नहीं पता।", "hi", "en"), "hi");
  assert.equal(spoken("हाँ।", "hi", "en"), "hi");
  assert.equal(spoken("Light कम होती है so it is cold", "hi", "en"), "hi");
});
test("one stray word in a long English answer does not turn him around", () => {
  const s = "The light comes in at a low angle and spreads over more ground so मतलब each place gets less heat.";
  assert.equal(spoken(s, "hi", "en"), "en");
  assert.equal(spoken(s, "hi", "hi"), "hi");
});
test("who picked English stays in English", () => assert.equal(spoken("मुझे नहीं पता।", "en", "en"), "en"));
test("the language they picked is still the one to listen for", () => {
  assert.equal(homeOf("en", { lang: "hi" }), "hi");
  assert.equal(homeOf("te", { lang: "hi" }), "te");
  assert.equal(startIn({ lang: "hi" }), "hi");
  assert.equal(startIn({ lang: "hi", spoke: "en" }), "en");
  assert.equal(startIn({ lang: "te", spoke: "hi" }), "te", "they picked another one since");
});
test("Bengali, Gujarati and Punjabi switch the same way", () => {
  for (const [code, own, term] of [
    ["bn", "আমি জানি না।", "Index না থাকলে database প্রতিটা row check করে।"],
    ["gu", "મને ખબર નથી.", "Index ના હોય તો database દરેક row check કરે છે."],
    ["pa", "ਮੈਨੂੰ ਨਹੀਂ ਪਤਾ।", "Index ਨਾ ਹੋਵੇ ਤਾਂ database ਹਰ row check ਕਰਦਾ ਹੈ।"],
  ] as const) {
    assert.equal(spoken("The index keeps the values in sorted order.", code, code), "en", code);
    assert.equal(spoken(own, code, "en"), code);
    assert.equal(spoken(term, code, code), code);
    assert.equal(spoken("Full table scan", code, code), code);
  }
});
