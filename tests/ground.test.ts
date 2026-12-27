import assert from "node:assert/strict";
import { test } from "node:test";
import { alike, pageOf, trim, onWrong, reallyLost, marked, onward } from "../lib/ground.ts";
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

test("an idea he called clear is not also a place where he got lost", () => {
  const parts = [{ idea: "antibodies are special proteins", how: "lost" }, { idea: "antibodies spot shapes to destroy", how: "clear" }];
  const left = reallyLost([{ idea: "antibodies are special proteins" }, { idea: "antibodies spot shapes to destroy" }, { idea: "why fever comes" }], parts);
  assert.deepEqual(left.map((l) => l.idea), ["antibodies are special proteins", "why fever comes"]);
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
