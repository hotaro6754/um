import assert from "node:assert/strict";
import { test } from "node:test";
import { alike, pageOf, trim, onWrong, marked, onward, withSlips, clearedUp, noReason, gotWrong, madeUp, ownPart, distinct, capital, plain } from "../lib/ground.ts";
const pages = ["We built a phone app.\nIt takes a photo of a leaf.", "Random For-\nest was selected because the relation is not linear. It ends", "on this page with ﬁve trees."];
test("a real quote is found on its page, through line breaks and hyphens", () => {
  assert.equal(pageOf("takes a photo of a leaf", pages), 1);
  assert.equal(pageOf("Random Forest was selected because", pages), 2);
  assert.equal(pageOf("on this page with five trees", pages), 3);
});
test("a quote that runs over a page break counts for the first page", () => assert.equal(pageOf("It ends on this page", pages), 2));
test("an invented or tiny quote is thrown away", () => {
  assert.equal(pageOf("we used a deep neural network", pages), 0);
  assert.equal(pageOf("a leaf", pages), 0);
});
test("references are left out, and a long report keeps its start and end", () => {
  assert.ok(!trim(["a", "b", "c", "References\n[1] x"]).includes("[1]"));
  const t = trim(["S" + "x".repeat(900), "y".repeat(900) + "E"], 500);
  assert.ok(t.length < 530 && t.startsWith("S") && t.endsWith("E"));
});
test("two questions about the same lines are the same question", () => {
  assert.ok(alike("copied images made the model memorise the same leaves", "because copied images made the model memorise leaves") > 0.8);
  assert.ok(alike("copied images made the model memorise", "tested in only three farms in one season") < 0.2);
});

test("a part with a wrong fact in it is not clear until they have it right", () => {
  const parts = [{ idea: "strong virus", how: "clear" as const, why: "good" }, { idea: "memory cells", how: "clear" as const, why: "good" }];
  const slip = { said: "a strong virus is given", wrong: "The vaccine has a strong virus.", fact: "The virus is weakened.", told: 1, idea: "strong virus", name: "weak virus" };
  assert.deepEqual(withSlips(parts, [slip]).map((p) => `${p.how}: ${p.why}`), ["wrong: The virus is weakened.", "clear: good"]);
  assert.deepEqual(withSlips(parts, [{ ...slip, fixed: true }])[0], { idea: "weak virus", how: "clear", why: "The virus is weakened." });
  // "Clear stays clear" must not bring the green tick back while it is still wrong.
  const had = withSlips(parts, [slip]);
  assert.equal(withSlips(onward(had, parts), [slip])[0].how, "wrong");
  assert.equal(withSlips(onward(had, parts), [{ ...slip, fixed: true }])[0].how, "clear");
});

test("a line that was checked and wrong is never praised", () => {
  const wrong = [{ said: "keeping a small copy of the virus in their own cell" }];
  assert.ok(onWrong("They store the mark by keeping a small copy of the virus in their own cell.", wrong));
  assert.ok(onWrong("a small copy of the virus", wrong));
  assert.ok(!onWrong("They keep only the shape of the virus", wrong));
});

test("a question without its mark is still a question", () => {
  assert.equal(marked("ഈ cloud എങ്ങനെയാണ് മഴയായി മാറുന്നത്"), "ഈ cloud എങ്ങനെയാണ് മഴയായി മാറുന്നത്?");
  assert.equal(marked("Why must it be sorted? "), "Why must it be sorted?");
  assert.equal(marked("मुझे समझ नहीं आया।"), "मुझे समझ नहीं आया।");
});

test("explaining more never makes a clear idea unclear", () => {
  const p = (idea: string, how: "clear" | "thin" | "lost") => ({ idea, how, why: "" });
  const out = onward([p("vaccine causes fever", "clear"), p("memory cells remember", "thin")], [p("fever from vaccine", "lost"), p("memory cells remember virus", "clear"), p("new flu every year", "thin")]);
  assert.deepEqual(out.map((x) => `${x.idea}: ${x.how}`), ["vaccine causes fever: clear", "memory cells remember: clear", "new flu every year: thin"]);
  assert.equal(onward([], out).length, 3);
});

test("what got cleared up is only what was not clear at first", () => {
  const p = (idea: string, how: "clear" | "thin" | "lost" | "wrong") => ({ idea, how, why: "" });
  const start = [p("strong virus", "wrong"), p("memory cells", "clear"), p("antibodies", "thin"), p("fever", "lost")];
  const now = [p("weak germ", "clear"), p("memory cells", "clear"), p("antibodies", "clear"), p("fever", "thin"), p("booster dose", "clear")];
  assert.deepEqual(clearedUp(start, now).map((x) => x.idea), ["weak germ", "antibodies"]);
  assert.deepEqual(clearedUp(start, [p("antibodies", "clear"), p("memory cells", "clear")], true).map((x) => x.idea), ["antibodies"]);
});

test("a line Bun got wrong is never taken as something they said", () => {
  const text = gotWrong(["The virus is strong (very strong).", "It lasts a day."], "No, I said it is weak (inactivated).");
  assert.ok(text.includes("The virus is strong"));
  assert.equal(ownPart(text), "No, I said it is weak (inactivated).");
  assert.equal(gotWrong([], "It is weak."), "It is weak.");
  assert.equal(ownPart("(It is weak) I think."), "(It is weak) I think.");
});

test("a price that is not in what they brought is made up", () => {
  const asked = "What would it cost in a real village?";
  assert.equal(madeUp(asked, "A village might spend about five thousand rupees.", "The camera is cheap."), true);
  assert.equal(madeUp(asked, "It is about 5,000.", "The camera is cheap."), true);
  for (const x of ["কয়েক হাজার টাকা লাগে।", "થોડા હજાર રૂપિયા થાય.", "ਕੁਝ ਹਜ਼ਾਰ ਰੁਪਏ ਲੱਗਦੇ ਹਨ।"]) assert.equal(madeUp(asked, x, "The camera is cheap."), true, x);
  assert.equal(madeUp(asked, "Your report says 5,000 rupees.", "Total cost: Rs 5000"), false);
  assert.equal(madeUp(asked, "It depends on the camera and the internet.", ""), false);
  assert.equal(madeUp("How long does urea take?", "About 2 to 3 weeks.", ""), false);
});
test("two parts put right by the same fact are one part", () => assert.deepEqual(distinct([{ idea: "Moon gravity", how: "clear", why: "a" }, { idea: "Moon gravity", how: "clear", why: "a" }, { idea: "Tides", how: "thin", why: "" }]).map((p) => p.idea), ["Moon gravity", "Tides"]));
test("a capital letter only where a sentence needs one", () => assert.deepEqual(["the moon pulls", "mRNA is copied", "pH drops", "you", "తెలుగు"].map(capital), ["The moon pulls", "mRNA is copied", "pH drops", "You", "తెలుగు"]));
test("a reading that adds a reason is not what they said", () => {
  assert.equal(plain("The Moon has no light of its own.", "The Moon has no light of its own because it generates its own light."), false);
  assert.equal(plain("Grass also gives salt to the soil which plants need for growing", "Grass gives salt to the soil which plants need for growing."), true);
});
test("a reason they never gave is not put in their mouth", () => {
  const said = "The grass is just kept on top of the soil.";
  assert.equal(noReason(said, "The grass is kept on top of the soil because that is all that happens."), "The grass is kept on top of the soil.");
  assert.equal(noReason(said, "The grass is kept on top of the soil."), "The grass is kept on top of the soil.");
  for (const x of ["It is kept there because of the sun.", "The grass covers it, so it stays wet.", "గడ్డి పైన ఉంటుంది."]) assert.equal(noReason(x, "It stays wet because of the grass."), "It stays wet because of the grass.");
});
test("the same part is never on the list twice", () => {
  const p = (idea: string, how: "clear" | "thin" | "lost") => ({ idea, how, why: "" });
  const l = onward([p("Tillage keeps soil wet", "thin"), p("Tillage uses tools on soil", "clear")], [p("Tillage uses tools on soil", "lost"), p("Tillage keeps soil wet", "clear"), p("Tillage uses tools on soil", "thin")]);
  assert.deepEqual(l.map((x) => `${x.idea} ${x.how}`), ["Tillage keeps soil wet clear", "Tillage uses tools on soil clear"]);
});
