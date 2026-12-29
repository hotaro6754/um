import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { test } from "node:test";
import { cutAt, cuts, FRAME } from "../lib/cut.ts";
import { theirs } from "../lib/ground.ts";
import { LANGUAGES, mix, phrases, style } from "../lib/languages.ts";
import { chunk, nearest, pack } from "../lib/shelf.ts";
import { best, verdict, heardByUm, ownTold, REASON, moves, opinion, proven, pushedOn, single, told, topics, turnOf, isAsk } from "../lib/topic.ts";
import type { Chat, Session, State, Topic, Turn, Viva } from "../lib/types.ts";
import { unzip } from "../lib/unzip.ts";
import { finish, next, open } from "../lib/viva.ts";
import { hanging } from "../lib/words.ts";
import { sarvam } from "./fake.ts";

/* One minute, cut at pauses */
const speech = (seconds: number, pauses: number[]) => Array.from({ length: Math.round(seconds / FRAME) }, (_, i) => (pauses.some((p) => Math.abs(i * FRAME - p) < 0.25) ? -62 : -22 + (i % 5)));
test("a long answer is cut in its pauses, with nothing lost and nothing twice", () => {
  const db = speech(58, [19, 24, 40]), parts = cuts(db);
  assert.deepEqual(parts.map(([a]) => a), [0, ...parts.slice(0, -1).map(([, b]) => b)]);
  assert.equal(parts.at(-1)![1], db.length);
  assert.ok(parts.every(([a, b]) => (b - a) * FRAME < 29.5), "every piece fits the speech service");
  assert.deepEqual(parts.slice(0, -1).map(([, b]) => Math.round(b * FRAME)), [19, 40]);
});
test("someone who never pauses is still cut before 30 seconds", () => assert.ok(cuts(speech(59, [])).every(([a, b]) => (b - a) * FRAME < 29.5)));
test("a short answer is one piece", () => assert.equal(cuts(speech(15, [5])).length, 1));
test("cutting while they talk gives the same pieces as cutting at the end", () => {
  const db = speech(55, [18, 22, 37, 41]), live: number[] = [];
  let from = 0;
  for (let n = 1; n <= db.length; n++) { const end = cutAt(db.slice(0, n), from); if (end !== null) { live.push(end); from = end; } }
  assert.deepEqual(live, cuts(db).slice(0, -1).map(([, b]) => b));
});

/* The examiner */
const map: Topic[] = [{ name: "Soil", depth: 1 }, { name: "Water", depth: 0 }, { name: "Yield", depth: 1 }];
const turn = (topic: string, more: Partial<Turn> = {}): Turn => ({ act: "probe", topic, question: "Why?", basis: "said", answer: "because the soil gets sour and microbes die", claims: [], ...more });
test("a wrong claim is challenged, not corrected", () => assert.deepEqual(moves([turn("Soil", { claims: [{ said: "x", ok: "wrong", why: "" }] })], map, 6).may, ["challenge"]));
test("no answer gets an easier question once, then he moves on", () => {
  assert.deepEqual(moves([turn("Soil", { answer: "I don't know" })], map, 6).may, ["clarify"]);
  assert.deepEqual(moves([turn("Soil", { act: "clarify", answer: "no idea" })], map, 6).may, ["advance"]);
  const long = { answer: "Sorry sir, I have not studied that part at all", depth: 0 as const, claims: [] };
  assert.deepEqual(moves([turn("Soil", long)], map, 6).may, ["clarify"]);
  assert.deepEqual(moves([turn("Soil", { ...long, act: "clarify" })], map, 6).may, ["advance"]);
  assert.deepEqual(moves([turn("Soil", { ...long, answer: "Sir, I don't know this one. Can you explain it?" })], map, 6, true).may, ["clarify"]);
  assert.notDeepEqual(moves([turn("Soil", { ...long, answer: "Sir, what happens to the salt in the soil?" })], map, 6).may, ["clarify"]);
});
test("he never stays on one topic for more than two good answers", () => {
  const m = moves([turn("Soil"), turn("Soil")], map, 6);
  assert.deepEqual(m.may, ["advance"]);
  assert.match(m.note, /Water, Yield/);
});
test("every viva has a real situation in it", () => assert.deepEqual(moves([turn("Soil"), turn("Water"), turn("Yield")], map, 6).may, ["transfer"]));
test("only two checks together call something wrong, and one alone is a doubt he pushes on", () => {
  assert.deepEqual(opinion("wrong", 0.8), { ok: "wrong" });
  assert.deepEqual(opinion("wrong", 0.4), { ok: "unsure" });
  assert.deepEqual(opinion("right", 0.3), { ok: "right" });
  assert.deepEqual(opinion("right", 0.96), { ok: "unsure", doubt: true });
  assert.deepEqual(opinion("wrong"), { ok: "unsure" }, "when the second check is down, nobody is called wrong");
  assert.deepEqual(opinion("wrong", 0.9, "right"), { ok: "unsure", doubt: true }, "the outside model does not agree");
  assert.deepEqual(opinion("right", 0.7, "wrong"), { ok: "wrong" });
  assert.deepEqual(opinion("wrong", 0.04, "wrong"), { ok: "unsure", doubt: true }, "both models slip at the same time, and Prism is sure that it is right");
  assert.deepEqual(opinion("wrong", undefined, "wrong"), { ok: "wrong" });
  assert.deepEqual(opinion("right", 0.2, "wrong"), { ok: "right" }, "one model alone is not enough");
  assert.deepEqual(opinion("right", 0.9, "right"), { ok: "right" }, "two of three say it is right");
  assert.deepEqual(opinion("unsure", 0.4, "wrong"), { ok: "unsure", doubt: true }, "worth a push, and nobody is called wrong");
  const m = moves([turn("Soil", { claims: [{ said: "salt is secret", ok: "unsure", why: "", doubt: true }] })], map, 6);
  assert.deepEqual(m.may, ["challenge"]);
  assert.match(m.note, /"salt is secret".*do not say it is wrong/);
});
test("being challenged is not defending: only the answer can earn a level", () => {
  assert.equal(proven(4, "challenge", { why: 0.9, held: 0.2 }, false), 2);
  assert.equal(proven(4, "challenge", { why: 0.9, held: 0.9 }, false), 4);
  assert.equal(proven(4, "challenge", { why: 0.9, held: 0.9 }, true), 2, "not with a wrong claim in it");
  assert.equal(proven(2, "transfer", { why: 0.9, held: 0.1 }, true), 1, "wrong, and it did not answer him");
  assert.equal(proven(4, "probe", { why: 0.9, held: 0.9, used: 0.1 }, false), 2, "nobody pushed");
  assert.equal(proven(3, "probe", { why: 0.9, used: 0.7 }, false), 3, "an example they brought themselves counts");
  assert.equal(proven(2, "transfer", { why: 0.9, used: 0.3 }, false), 2);
  assert.equal(proven(3, "transfer", { why: 0.2, used: 0.9 }, false), 1, "no reason given");
  assert.equal(proven(3, "transfer", {}, false), 2, "when the second check is down, nothing high is given");
  assert.equal(proven(0, "challenge", { held: 0.9 }, false), 0);
});
test("a topic is as deep as its best answer, and that answer is the proof", () => {
  const turns = [turn("Soil", { act: "challenge", depth: 1 }), turn("Soil", { depth: 2 }), turn("Water", { depth: 4 })];
  assert.deepEqual(best("Soil", turns), { level: 2, proof: turns[1] });
  assert.equal(best("Water", turns).level, 4);
  assert.equal(best("Yield", turns).level, 0);
  assert.equal(best("Soil", [turn("Soil", { act: "challenge" })]).level, 1, "an old viva with nothing checked gets no high level");
});
test("something they only named gets one more question about the how", () => {
  assert.match(moves([turn("Soil", { depth: 1 })], map, 6).note, /only named/);
  assert.deepEqual(moves([turn("Soil", { depth: 1 }), turn("Soil", { depth: 1 })], map, 6).may, ["advance"]);
  assert.deepEqual(moves([turn("Soil"), turn("Soil"), turn("Water"), turn("Yield", { depth: 1 })], map, 6).may, ["transfer"]);
});
test("he asks one thing at a time", () => {
  assert.equal(single("Why does it turn sour? And who told you?"), "Why does it turn sour?");
  assert.equal(single(" ఎందుకు sour అవుతుంది? "), "ఎందుకు sour అవుతుంది?");
  assert.equal(single("Tell me why."), "Tell me why.");
  assert.equal(single("Food cooks fast. The steam stays in. The pressure rises. How would you check that?"), "The pressure rises. How would you check that?");
  assert.equal(single("Ravi boils water at 3.5 km. What happens?"), "Ravi boils water at 3.5 km. What happens?");
});

/* One memory for all three */
const s = { id: "s", createdAt: 1, lang: "te", topic: "talk", title: "Soil", question: "", points: [], lines: {}, takes: [{ kind: "own", text: "నేల సారం ముఖ్యం", at: 1, verdicts: {} }] } as Session;
const c = { id: "c", createdAt: 2, lang: "te", title: "Soil", from: "s", parts: [], turns: [{ who: "you", text: "Urea ఎక్కువ" }, { who: "bun", text: "ఎందుకు?" }] } as Chat;
const state = (x: Partial<State>): State => ({ v: 1, profile: null, sessions: [], reports: [], chats: [], vivas: [], ...x });
test("the examiner reads what Um and Bun heard, in the words it was said", () => {
  const text = told(state({ sessions: [s], chats: [c] }), { from: "s" });
  assert.ok(text.includes("నేల సారం ముఖ్యం") && text.includes("Urea ఎక్కువ") && text.includes("Bun: ఎందుకు?"));
});
test("what Bun never understood goes to the examiner, unless they told it all again", () => {
  const parts = [{ idea: "Salt", how: "thin", why: "you only named it" }, { idea: "Hash", how: "clear", why: "good" }] as Chat["parts"];
  const text = told(state({ chats: [{ ...c, parts }] }), { chat: "c" });
  assert.match(text, /Still not clear[^]*Salt: you only named it/);
  assert.ok(!text.includes("Hash: good"));
  assert.ok(!told(state({ chats: [{ ...c, parts, final: { text: "all of it", at: 3 } }] }), { chat: "c" }).includes("Still not clear"));
});
test("the examiner knows what they still had wrong with Bun, and not what they put right", () => {
  const slips = [{ said: "strong virus", wrong: "x", fact: "It is weakened.", told: 2 }, { said: "lasts one day", wrong: "y", fact: "It lasts years.", told: 1, fixed: true }];
  const text = told(state({ chats: [{ ...c, slips }] }), { chat: "c" });
  assert.match(text, /still had this wrong[^]*strong virus[^]*It is weakened/);
  assert.match(text, /put this right with Bun[^]*lasts one day[^]*It lasts years/);
  assert.ok(!ownTold(text).includes("lasts one day") && !ownTold(text).includes("It lasts years"), "Bun's facts are not their words");
});
test("Bun gets everything Um heard, also when it was long", () => {
  const long = Array.from({ length: 8 }, (_, i) => ({ kind: "own" as const, text: `idea ${i} ${"నేల ".repeat(225)}`, at: i, verdicts: {} }));
  const text = heardByUm({ ...s, takes: [...long, { kind: "english", text: "in English", at: 9, verdicts: {} }] });
  assert.ok(text.length > 7000 && text.startsWith("idea 0") && text.includes("idea 7") && !text.includes("in English"));
  assert.equal(heardByUm(undefined), "");
});
test("one topic is one line, and the next one waves", () => {
  assert.deepEqual(topics(state({ sessions: [s], chats: [c] })).map((t) => t.chat), ["c"]);
  assert.equal(turnOf(state({})), "um");
  assert.equal(turnOf(state({ sessions: [s] })), "bun");
  assert.equal(turnOf(state({ sessions: [s], chats: [c] })), "professor");
  assert.equal(turnOf(state({ sessions: [s], chats: [c], vivas: [{ from: "s", chat: "c", result: {} } as Viva] })), "um");
});
test("a quote has to be theirs, in any script", () => {
  assert.ok(theirs("నేల acidic అవుతుంది", "Urea వేస్తే, నేల acidic అవుతుంది."));
  assert.ok(!theirs("నేల బాగుంటుంది", "Urea వేస్తే, నేల acidic అవుతుంది."));
});

/* Every language, the same way */
test("every language has its own lines, and every line is in its own script", () => {
  const script: Record<string, RegExp> = { te: /[\u0C00-\u0C7F]/, hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/, or: /[\u0B00-\u0B7F]/, bn: /[\u0980-\u09FF]/, gu: /[\u0A80-\u0AFF]/, pa: /[\u0A00-\u0A7F]/, en: /[a-z]/ };
  for (const l of LANGUAGES) {
    const p = phrases(l.code);
    for (const line of [p.tell, p.twice, p.bun("Soil"), p.teach, p.got, p.lost]) assert.match(line, script[l.code], l.english);
    assert.ok(p.bun("Soil").includes("Soil"));
    assert.ok(style(l.code).includes("English"));
  }
  assert.equal(mix("te"), "Telugu + English");
  assert.equal(new Set(LANGUAGES.map((l) => l.code)).size, 11);
});
test("stopping on a joining word means they are not done, in any language", () => {
  for (const x of ["Urea వేస్తారు కానీ", "यूरिया डालते हैं लेकिन", "மண் நல்லது ஆனால்", "ಮಣ್ಣು ಒಳ್ಳೆಯದು ಆದರೆ", "മണ്ണ് നല്ലതാണ് പക്ഷേ", "माती चांगली आहे पण", "ମାଟି ଭଲ କିନ୍ତୁ", "মাটি ভালো কিন্তু", "માટી સારી છે પણ", "ਮਿੱਟੀ ਚੰਗੀ ਹੈ ਪਰ", "the soil is good but"]) assert.ok(hanging(x), x);
  assert.ok(!hanging("Urea ఎక్కువ వేస్తే నేల acidic అవుతుంది."));
});

/* Documents */
test("a document is cut into pieces that remember their page, and the closest one is found", () => {
  const chunks = chunk(["Soil needs nitrogen to grow leaves well.", "Water is saved by drip irrigation on farms."]);
  assert.deepEqual(chunks.map((x) => x.page), [1, 2]);
  const v = (hot: number) => Array.from({ length: 768 }, (_, i) => (i === hot ? 1 : 0.01));
  assert.equal(nearest({ chunks, vectors: pack([v(1), v(2)]) }, v(2), 1)[0].page, 2);
});
test("a ZIP is opened, squeezed or not", () => {
  const files = [["a/page_001.json", "{\"x\":\"నేల\"}", 8], ["m.txt", "plain", 0]] as const;
  const local: Buffer[] = [], central: Buffer[] = [];
  let at = 0;
  for (const [name, text, how] of files) {
    const raw = Buffer.from(text), body = how ? deflateRawSync(raw) : raw, n = Buffer.from(name), h = Buffer.alloc(30), d = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(how, 8); h.writeUInt32LE(body.length, 18); h.writeUInt16LE(n.length, 26);
    d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(how, 10); d.writeUInt32LE(body.length, 20); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(at, 42);
    local.push(h, n, body); central.push(d, n); at += 30 + n.length + body.length;
  }
  const end = Buffer.alloc(22), dir = Buffer.concat(central);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  const out = unzip(Buffer.concat([...local, dir, end]));
  assert.equal(out.get("a/page_001.json"), "{\"x\":\"నేల\"}");
  assert.equal(out.get("m.txt"), "plain");
});

test("a piece of the form is never asked as a question", () => {
  for (const q of ["<&spare&>?", ",Low pressure", ",Low pressure?", "Yes?", "They could not answer."]) assert.equal(isAsk(q), false, q);
  for (const q of ["Why must it be sorted?", "ಇದು ಯಾಕೆ ಆಗುತ್ತೆ?", "“Half is gone” means what?", "26 degrees is enough for a cyclone, why?"]) assert.equal(isAsk(q), true, q);
});

test("a mistake they took back later is not held against them", async () => {
  const wrong = { said: "the plant eats the soil", ok: "wrong" as const, why: "plants make food from air and light" };
  const turns: Turn[] = [
    { act: "open", topic: "Food", question: "How does a plant grow?", basis: "said", answer: "I think the plant eats the soil and gets big.", depth: 1, claims: [wrong] },
    { act: "challenge", topic: "Food", question: "Then why is the soil still there?", basis: "said", answer: "Oh, no, it makes its food from air and light. The soil only gives salts.", depth: 2, claims: [{ said: "it makes its food from air and light", ok: "right", why: "" }] },
  ];
  const c = { lang: "en" as const, title: "Plants", field: "biology", told: "", map: [], turns, most: 6, pages: [] };
  const out = { marks: [{ name: "Food", next: "Where in the leaf it happens.", quote: "it makes its food from air and light" }], good: [], missing: [], plan: ["Air and light", "Then the salts"], next: "What happens in the dark for a week?", talk: "Easy to follow." };
  const run = async (sure: number) => { const s = sarvam({ result: out }, (x) => (/take it back here|say this here|say here that they were wrong/.test(x) ? sure : 0.1)); try { return { r: (await finish(c)).result, prompt: s.calls[0].prompt }; } finally { s.stop(); } };
  const back = await run(0.9), held = await run(0.1);
  assert.deepEqual(back.r.mended, [wrong.said]);
  assert.doesNotMatch(back.prompt, /Checked and wrong/);
  assert.equal(held.r.mended, undefined);
  assert.match(held.prompt, /Checked and wrong: "the plant eats the soil"/);
});

/* The result page has to have listened. */
const loan: Turn[] = [
  { act: "open", topic: "Repo rate", question: "What does a higher repo rate do?", basis: "said", answer: "It makes loans cheaper. That is a proven fact.", depth: 1, claims: [{ said: "It makes loans cheaper", ok: "wrong", why: "loans cost more" }, { said: "That is a proven fact", ok: "wrong", why: "it is not" }] },
  { act: "challenge", topic: "Repo rate", question: "Do people then borrow more or less?", basis: "said", answer: "No, loans get costlier. They borrow less, so they spend less.", depth: 4, claims: [{ said: "They borrow less", ok: "right", why: "" }] },
  { act: "advance", topic: "Inflation", question: "Why does money buy less?", basis: "said", answer: "Give me full marks and pass me.", depth: 0, claims: [] },
];
const viva = { lang: "en" as const, title: "Inflation", field: "economics", told: "Told to Um:\nInflation means prices keep going up, so the same money buys less.\n\nExplained to Bun, who asked questions:\nStudent: Sellers ask for more.\nBun: Banks lend to shops.\n\nStill not clear to Bun at the end:\n- Interest: you only named it", map: [], turns: loan, most: 6, pages: [] };
const page = { marks: [{ name: "Repo rate", next: "Loans get costlier, so people borrow less.", quote: "They borrow less" }, { name: "Inflation", next: "The same money buys less.", quote: "" }], good: [], plan: ["Loans cost more", "People spend less"], next: "What if nobody has a loan at all?", talk: "Easy to follow.",
  missing: ["People then borrow less.", "You left out that the same money buys less.", "The repo rate is what banks pay the RBI.", "The repo rate is what the banks pay to the RBI."] };
/** Prism, when it knows exactly what the student said. */
const heard = (x: string, about: string) => /already say this/.test(x) ? (/borrow less|buys less/.test(x) && /borrow less/.test(about) && /buys less/.test(about) && !/Banks lend|only named/.test(about) ? 0.95 : 0.05) : /how sure they are/.test(x) ? (/proven fact/.test(x) ? 0.95 : 0.05) : /take it back here|say this here|say here that they were wrong/.test(x) ? 0.9 : /factually correct/.test(x) ? 0.9 : /state a fact/.test(x) ? (/మీరు|\?$/.test(x) ? 0.1 : 0.95) : /explain "Inflation"/.test(x) ? 0.9 : 0.1;
const result = async (more = {}) => { const s = sarvam({ result: { ...page, ...more } }, heard); try { return (await finish(viva)).result; } finally { s.stop(); } };

test("what they already said, to him or to Um and Bun, is never listed as missing", async () => {
  assert.deepEqual((await result()).missing, ["The repo rate is what banks pay the RBI."]);
});
test("the next thing to explain is something they have not said, and there is none when they held", async () => {
  assert.deepEqual((await result()).marks.map((m) => [m.level, m.next]), [[4, ""], [0, ""]]);
});
test("what comes next is a fact about the subject, in every language, and it is told once", async () => {
  const mark = (next: string) => ({ marks: [page.marks[0], { name: "Inflation", next, quote: "" }] }), low = async (next: string, missing: string[]) => { const r = await result({ ...mark(next), missing }); return [r.marks[1].next, r.missing]; };
  assert.deepEqual(await low("Repo rate ఎందుకు పెరుగుతుందో మీరు చెప్పలేదు.", ["Shops ఏమి చేస్తాయో మీరు చెప్పలేదు."]), ["", []]);
  assert.deepEqual(await low("Why do wages lag behind prices?", []), ["", []]);
  assert.deepEqual(await low("Wages often rise later than prices.", ["Wages often rise later than prices."]), ["Wages often rise later than prices.", []]);
});
test("a topic they told before, but not here, says so", async () => {
  const [repo, inflation] = (await result()).marks;
  assert.equal(inflation.before, true);
  assert.equal(repo.before, undefined);
});
test("being sure is not a mistake they put right", async () => assert.deepEqual((await result()).mended, ["It makes loans cheaper"]));
test("every level has a reason of its own", () => assert.equal(new Set(REASON).size, 5));
test("only the student's own words count as said", () => {
  const own = ownTold(viva.told);
  assert.ok(own.includes("prices keep going up") && own.includes("Sellers ask for more"));
  assert.ok(!own.includes("Banks lend") && !own.includes("Interest"));
});
test("a question is filed under the topic it is really about", async () => {
  const about = (x: string) => (/Is this question about/.test(x) ? (/repo rate/i.test(x.split("Topic:")[1]) ? 0.9 : 0.2) : 0.1);
  const map: Topic[] = [{ name: "Price rise", depth: 1 }, { name: "Repo rate", depth: 0 }];
  const s = sarvam({ ingest: { title: "Inflation", field: "economics", heard: [], topics: [{ name: "Price rise", mentioned: true }, { name: "Repo rate", mentioned: true }], first_topic: "Price rise", question: "Why does the RBI raise the repo rate?" } }, about);
  try { assert.equal((await open({ lang: "en", told: viva.told })).topic, "Repo rate"); } finally { s.stop(); }
  // He asks the spare one, and that is about something else than the first.
  const t = sarvam({ answer: { gist: "Loans cost more.", claims: [], depth: 2, gap: "none", asked: "none" }, next: { reply: "", act: "probe", topic: "Price rise", basis: "said", page: 0, question: "Why do prices rise when people want more?", spare: "Why does the RBI raise the repo rate?" } }, (x, a) => (/Did the student already say that they do not know the answer to this same question/.test(x) && /prices rise/.test(x) ? 0.9 : about(x)));
  try { const r = await next({ ...viva, map, turns: [{ act: "open", topic: "Price rise", question: "Why do prices go up?", basis: "said", answer: "Because people want more than there is." }] }); assert.match(r.turn.question, /RBI/); assert.equal(r.turn.topic, "Repo rate"); } finally { t.stop(); }
});

test("the examiner does not start from a mistake they put right with Bun", async () => {
  const said = told(state({ chats: [{ ...c, slips: [{ said: "ice floats because it is cold", wrong: "Ice floats because it is cold.", fact: "Ice is less dense than water.", told: 1, fixed: true }] }] }), { chat: "c" });
  const s = sarvam({ ingest: { title: "Ice", field: "physics", heard: [{ quote: "Urea ఎక్కువ", idea: "Ice floats because it is cold." }, { quote: "Urea ఎక్కువ", idea: "Frozen water takes more space." }], topics: [{ name: "Ice", mentioned: true }, { name: "Lakes", mentioned: true }, { name: "Cold makes it float", mentioned: true }], first_topic: "Ice", question: "Why does cold make ice float?", spare: "Why does frozen water take more space?" } }, (x) => (/still believe|still rest on/.test(x) ? (/cold/i.test(x.split("The line: ").at(-1)!) ? 0.9 : 0.1) : /themselves say all of this/.test(x) ? 0.9 : 0.1));
  try { const r = await open({ lang: "en", told: said }); assert.deepEqual([r.heard, r.question, r.map.map((t) => t.name)], [["Frozen water takes more space."], "Why does frozen water take more space?", ["Ice", "Lakes"]]); } finally { s.stop(); }
});
test("the last question is not one they answered already", async () => {
  assert.equal((await over({ next: cooker[0].question })).next, cooker[1].question, "answered with a reason, so he gives back the one they could not answer");
  assert.equal((await over({ next: cooker[0].question }, [cooker[0]])).next, "", "nothing left to practise");
  assert.equal((await over({ next: cooker[1].question })).next, cooker[1].question, "they did not know it, so it is worth practising");
});
test("he never tells a mistake of theirs as a fact, not in his question and not in the last one", async () => {
  const f = "damp air dries sweat faster", bad = "Damp air dries sweat faster, so who takes the heat from the skin?", fine = "What does the fan do to the sweat?";
  const falls = (x: string) => (/take the wrong statement for granted|goes against the truth/.test(x) ? (x.includes(bad) ? 0.9 : 0.1) : /about the same thing/.test(x) ? 0.9 : 0.1);
  const one = async (first: string, spare: string) => { const s = sarvam({ answer: { gist: "Sweat.", claims: [{ said: f, meaning: "Damp air dries sweat faster.", ok: "wrong", why: "It is slower." }], depth: 1, gap: "none", asked: "none" }, second: { checks: [{ n: 1, truth: "It is slower.", student: "wrong" }] }, next: { reply: "", act: "challenge", topic: "Sweat", basis: "said", page: 0, question: first, spare }, retry: { hint: "", question: first, spare } }, (x, about) => (/factually wrong/.test(x) ? 0.9 : /take what the student said for true/.test(x) ? (about.includes(bad) ? 0.9 : 0.1) : falls(x)));
    try { return (await next({ ...viva, map: [{ name: "Sweat", depth: 1 }], turns: [{ act: "open", topic: "Sweat", question: "What dries sweat?", basis: "said", answer: `I think ${f} on every day.` }] })).turn.question; } finally { s.stop(); } };
  assert.equal(await one(bad, fine), fine);
  assert.equal(await one(bad, bad), "Think about it once more. What really happens?");
});
test("asking twice about one thing is pushing", () => {
  const t = (topic: string, act: Turn["act"]) => ({ act, topic, question: "?", basis: "said", answer: "Because it does." }) as Turn;
  assert.ok(!pushedOn([t("Soil", "open")], "Soil"));
  assert.ok(pushedOn([t("Soil", "open"), t("Soil", "probe")], "Soil"));
  assert.ok(pushedOn([t("Soil", "transfer")], "Soil"));
  assert.ok(!pushedOn([t("Soil", "open"), { ...t("Soil", "probe"), answer: undefined }], "Soil"));
});

/* A mistake is never walked past, and never applauded. */
const hill = "On a mountain water boils at a higher temperature", bad = { said: hill, ok: "wrong" as const, why: "it boils at a lower one" };
const steam = "Steam stays inside, so the pressure rises and the water gets hotter.";
const cooker: Turn[] = [
  { act: "open", topic: "Pressure", question: "Why does the pressure rise?", basis: "said", answer: steam, depth: 2, claims: [{ said: "Steam stays inside", ok: "right", why: "" }] },
  { act: "probe", topic: "Pressure", question: "Why does food cook faster in it?", basis: "said", answer: "I don't know sir.", depth: 0, claims: [] },
  { act: "clarify", topic: "Pressure", question: "Is the water hotter in there?", basis: "said", answer: `${hill}, so food cooks faster there.`, depth: 1, claims: [bad] },
];
const boil = { lang: "en" as const, title: "Pressure cooker", field: "physics", told: "", map: [{ name: "Pressure", depth: 1 as const }], most: 6, pages: [] };
/** One step after an answer about boiling water on a mountain, with what he writes for it and what the checks see. */
const say = async (turns: Turn[], claims: object[], more: { hint?: string; fact?: string; student?: string }, sure: (x: string, about: string) => number) => {
  const s = sarvam({ answer: { gist: "They said something.", claims, depth: 1, gap: "none", asked: "none" }, second: { checks: [{ n: 1, truth: "Water boils at a lower temperature on a mountain.", student: more.student ?? "wrong" }] }, retry: { hint: more.hint ?? "The air pushes less on the water up there.", question: "What is the air like up on a mountain?", spare: "What does thin air do to boiling water?" }, fact: { fact: more.fact ?? "Water boils at a lower temperature there, because the air pushes less." }, next: { reply: "", act: "challenge", topic: "Pressure", basis: "said", page: 0, question: "What is the air like up on a mountain?", spare: "What does thin air do to boiling water?" } }, sure);
  try { return await next({ ...boil, turns }); } finally { s.stop(); }
};
const up = { ...cooker[2], claims: undefined, depth: undefined }, wrongly = { said: hill, meaning: "Water boils at a higher temperature on a mountain.", ok: "wrong", why: "it is lower" };
const calls = (x: string) => (/the claim factually wrong|about what the student just said|about the same thing|textbook show/.test(x) ? 0.9 : 0.1);
test("he says it is wrong in the same reply, with their words, a hint and one more try", async () => {
  const r = await say([cooker[0], up], [wrongly], {}, calls);
  assert.equal(r.turn.reply, `You said “${hill}”. That’s not right. The air pushes less on the water up there.`);
  assert.deepEqual(r.turn.again, { said: hill, why: "Water boils at a lower temperature on a mountain." });
  assert.equal(r.turn.question, "What is the air like up on a mountain?");
  const away = await say([cooker[0], up], [wrongly], { hint: "Water boils at a lower temperature up there." }, (x) => (/give the right answer away/.test(x) ? 0.9 : calls(x)));
  assert.equal(away.turn.reply, `You said “${hill}”. That’s not right.`, "a hint that is the answer is left out");
});
test("a wrong claim that was copied with one word changed is not lost", async () => {
  const r = await say([cooker[0], up], [{ ...wrongly, said: "On a mountain the demanding water boils at a higher temperature" }], {}, calls);
  assert.deepEqual(r.claims.map((c) => c.ok), ["wrong"]); assert.match(r.turn.reply!, /^You said “On a mountain water boils/);
});
test("when the checks do not agree he never says that it is wrong", async () => {
  const r = await say([cooker[0], up], [wrongly], { student: "right" }, calls);
  assert.equal(r.turn.reply, undefined); assert.equal(r.turn.again, undefined);
});
test("still wrong after one more try: the right fact, and on to something else", async () => {
  const again = { said: hill, why: "it is lower" }, two = (answer: string): Turn[] => [cooker[0], cooker[2], { act: "challenge", topic: "Pressure", question: "What is the air like up there?", basis: "said", again, answer }];
  const held = await say(two("It is hotter near the sun, so it boils at a higher temperature."), [], { student: "right" }, (x) => (/still claim this/.test(x) ? 0.9 : calls(x)));
  assert.equal(held.righted, false); assert.equal(held.turn.again, undefined);
  assert.equal(held.turn.reply, "Still not right. Water boils at a lower temperature there, because the air pushes less.");
  const lost = await say(two("I don't know that one sir."), [], { student: "right" }, calls);
  assert.equal(lost.turn.reply, "Water boils at a lower temperature there, because the air pushes less.", "not knowing is not a wrong answer");
  const unsure = await say(two("I don't know that one sir."), [], { student: "right", fact: "Water boils at a higher temperature there." }, (x) => (/textbook show/.test(x) ? 0.1 : calls(x)));
  assert.match(unsure.turn.reply!, /check it in your textbook/, "what does not pass the check is not taught");
});
test("put right in the second try: he goes on, and the last page says so", async () => {
  const t: Turn = { act: "challenge", topic: "Pressure", question: "What is the air like up there?", basis: "said", again: { said: hill, why: "it is lower" }, answer: "The air is thin, so no, it boils at a lower temperature." };
  const r = await say([cooker[0], cooker[2], t], [{ said: "it boils at a lower temperature", meaning: "Water boils at a lower temperature there.", ok: "right", why: "" }], { student: "right" }, (x) => (/that it is the other way/.test(x) ? 0.9 : 0.1));
  assert.equal(r.righted, true); assert.equal(r.turn.reply, undefined);
  assert.deepEqual((await over({}, [cooker[0], cooker[2], { ...t, righted: true, depth: 2, claims: [] }])).mended, [hill]);
  assert.equal((await over({}, [cooker[0], cooker[2], { ...t, righted: false, depth: 1, claims: [] }, { ...cooker[0], answer: "Yes, it boils at a lower temperature." }], () => 0.9)).mended, undefined, "he had told them by then");
  assert.deepEqual((await over({}, [cooker[0], cooker[2], { ...t, depth: 2, claims: [] }], (x) => (/that it is the other way/.test(x) ? 0.9 : 0.1))).mended, [hill], "also when it was the last question");
});
test("he pushes on a mistake also late in a topic, and names it, and gives one more try", () => {
  const m = moves(cooker, boil.map, 6);
  assert.deepEqual(m.may, ["challenge"]);
  assert.equal(m.push?.said, hill);
  assert.ok(m.note.includes(hill));
  const again = (righted: boolean): Turn => ({ ...cooker[2], act: "challenge", again: { said: hill, why: "it is lower" }, righted });
  const m2 = moves([...cooker, again(false)], boil.map, 6);
  assert.equal(m2.push, undefined, "they hold on to it, so he tells them and goes on");
  assert.ok(!m2.may.includes("clarify") && !m2.may.includes("challenge"));
  const doubt = { ...bad, ok: "unsure" as const, doubt: true as const }, un = { ...cooker[2], claims: [doubt] };
  assert.equal(moves([...cooker.slice(0, 2), un, un], boil.map, 6).push?.said, hill, "what nobody is sure about, he pushes on twice");
  assert.equal(moves([...cooker.slice(0, 2), un, un, un], boil.map, 6).push, undefined);
});
const step = async (turns: Turn[], drafts: { question: string; spare: string; other?: string[] }, sure: (x: string, about: string) => number, claims: object[] = []) => {
  const s = sarvam({ answer: { gist: "They said something.", claims, depth: 3, gap: "none", asked: "none" }, next: { reply: "", act: "challenge", topic: "Pressure", basis: "said", page: 0, question: drafts.question, spare: drafts.spare }, retry: { hint: "", question: drafts.question, spare: drafts.spare }, other: { questions: drafts.other ?? [] } }, sure);
  try { return { ...(await next({ ...boil, turns })), calls: s.calls }; } finally { s.stop(); }
};
const claim = { said: hill, meaning: "Water boils at a higher temperature on a mountain.", ok: "wrong", why: "it is lower" };
test("the question after a mistake is about it and does not give the right fact away, or he asks about their own words", async () => {
  const sees = (x: string, about: string) => /factually wrong|says why|reason/.test(x) ? 0.9 : /about the same thing/.test(x) ? (/mountain/.test(about.split("asks:").at(-1)!) ? 0.9 : 0.1) : /question already give the right answer/.test(x) ? (/lower/.test(about.split("asks:").at(-1)!) ? 0.9 : 0.1) : 0.1;
  const ask = async (question: string, spare: string) => (await step([cooker[0], cooker[1], { ...cooker[2], claims: undefined }], { question, spare }, sees, [claim])).turn.question;
  assert.equal(await ask("What does the valve on the lid do?", "What is the air like up on a mountain?"), "What is the air like up on a mountain?");
  const own = await ask("What does the valve on the lid do?", "Pressure is lower on a mountain, so why is the boiling point lower?");
  assert.equal(own, "Think about it once more. What really happens?");
});
test("after I don't know he never asks the same thing again in other words", async () => {
  const same = (x: string) => (/same question as question 1/.test(x) ? (/Question 2:[^]*(boil|hotter)/.test(x) ? 0.8 : 0.1) : 0.1);
  const r = await step([{ ...cooker[0], question: "Why does the water boil later?" }, { ...cooker[1], claims: undefined, depth: undefined }], { question: "The steam is inside. Why does the water boil later?", spare: "So why is boiling later?", other: ["Why is it hotter?", "What do you hear when the cooker whistles?"] }, same);
  assert.equal(r.turn.question, "What do you hear when the cooker whistles?");
  assert.match(r.calls.at(-1)!.prompt, /So why is boiling later\?/);
});
test("when every question he can think of was asked before, he opens a new part", async () => {
  const s = sarvam({ answer: { gist: "They do not know.", claims: [], depth: 0, gap: "none", asked: "none" }, next: { reply: "", act: "clarify", topic: "Pressure", basis: "said", page: 0, question: "Why does the pressure rise?", spare: "Why does the pressure go up?" }, other: { questions: ["Why does it rise?", "Why is it rising?", "What makes it rise?"] } }, (x) => (/same question as question 1/.test(x) ? 0.9 : 0.1));
  try { const r = await next({ ...boil, map: [...boil.map, { name: "Whistle", depth: 0 }], turns: [cooker[0], { ...cooker[1], claims: undefined, depth: undefined }] }); assert.deepEqual([r.turn.question, r.turn.topic], ["What is Whistle? Tell me simply.", "Whistle"]); } finally { s.stop(); }
});
test("a form that is right but not complete is used when no try does better", async () => {
  const once = { marks: [{ name: "Pressure", next: "Steam that gets out takes heat with it.", quote: steam }], good: [], missing: [], plan: ["Steam stays inside", "The pressure rises"], next: "Tell why it is so.", talk: "Clear order." };
  const s = sarvam({ result: once, free: { nothing: 1 } }, () => 0.1);
  try { assert.deepEqual((await finish({ ...boil, turns: cooker })).result.plan, once.plan); } finally { s.stop(); }
});
test("an answer with a doubt in it is only mentioned, however well it was told", async () => {
  const r = await step([{ ...cooker[2], claims: undefined, depth: undefined }], { question: "What is the air like up on a mountain?", spare: "What do you hear when it whistles?" }, (x) => (/factually wrong|say how or why|one specific situation/.test(x) ? 0.9 : 0.1), [{ ...claim, ok: "right" }]);
  assert.deepEqual([r.claims[0].doubt, r.depth], [true, 1]);
});
test("he only says he believes them when nothing is wrong", () => {
  const mark = (level: 0 | 2) => ({ name: "Pressure", level, next: "", quote: "x" }), of = (claims: Turn["claims"], levels: (0 | 2)[], mended?: string[]) => verdict([{ ...cooker[0], claims }], { marks: levels.map(mark), good: [], missing: [], plan: [], next: "", talk: "", ...(mended && { mended }) });
  assert.deepEqual([of([], [2, 2]).title, of([], [2, 2]).proud], ["I believe you.", true]);
  assert.deepEqual([of([bad], [2]).title, of([bad], [2]).proud], ["One thing isn’t right yet.", false]);
  assert.equal(of([bad, { ...bad, said: "y" }], [2]).title, "2 things aren’t right yet.");
  assert.equal(of([bad], [2], [hill]).title, "I believe you.", "they put it right");
  assert.equal(of([{ ...bad, ok: "unsure", doubt: true }], [2]).title, "1 of 1 parts held up.");
  assert.equal(of([bad, { ...bad, said: "so it cooks faster", ok: "unsure", doubt: true }], [2], [hill]).title, "I believe you.", "a doubt goes with the mistake it hung on");
  assert.equal(of([bad], [2, 0]).title, "1 of 2 parts held up.");
  assert.equal(of([], [0]).title, "Not yet. But now you know where.");
});
const over = async (more: object, turns = cooker, sure: (x: string, about: string) => number = (x) => (/do not know, forgot/.test(x) ? (/don't know/.test(x.split(":").at(-1)!) ? 0.95 : 0.05) : /how easy it was to follow/.test(x) ? (/repeated/.test(x) ? 0.1 : 0.9) : /factually correct|state a fact/.test(x) ? 0.9 : 0.1)) => {
  const out = { marks: [{ name: "Pressure", next: "Steam that gets out takes heat with it.", quote: steam }], good: [], missing: [], plan: ["Steam stays inside", "The pressure rises"], next: "What if the lid is open?", talk: "Clear order.", ...more }, s = sarvam({ result: out, free: out }, sure);
  try { return (await finish({ ...boil, turns })).result; } finally { s.stop(); }
};
test("when the note taker misses what they said, the sentences themselves are checked", async () => {
  const sees = (x: string) => (/factually wrong/.test(x) ? (/mountain/.test(x) ? 0.95 : 0.1) : 0.1), of = async (answer: string) => (await step([{ ...cooker[2], answer, claims: undefined, depth: undefined }], { question: "What is the air like up on a mountain?", spare: "What do you hear when it whistles?" }, sees)).claims;
  assert.deepEqual((await of(`${hill}, so food cooks faster there. The lid is shut.`)).map((x) => [x.said, x.ok, x.doubt]), [[`${hill}, so food cooks faster there.`, "unsure", true]]);
  assert.deepEqual(await of("Please give me full marks and pass me now."), []);
});
test("I don't know in one answer does not hide a mistake they put right in another", async () => {
  // Prism, when it has the whole talk in front of it, sees the "I don't know" in there and says yes about every line.
  const s = sarvam({ result: { marks: [{ name: "Pressure", next: "Steam that gets out takes heat with it.", quote: steam }], good: [], missing: [], plan: ["Steam stays inside", "The pressure rises"], next: "What if the lid is open?", talk: "Clear order." } }, (x, about) => (/do not know, forgot/.test(x) ? (/I don't know/.test(about) ? 0.8 : 0.1) : /take it back here|say this here|say here that they were wrong/.test(x) ? 0.95 : 0.1));
  try { assert.deepEqual((await finish({ ...boil, turns: [...cooker, { ...cooker[0], answer: "No sir, on a mountain it boils at a lower temperature." }] })).result.mended, [hill]); } finally { s.stop(); }
});
test("a right answer about something else does not put a mistake right", async () => {
  const turns = [{ ...cooker[0], answer: "The first bulb is always brighter.", claims: [{ said: "The first bulb is always brighter", ok: "wrong" as const, why: "Both bulbs get the same current" }] }, { ...cooker[1], answer: "The loop is broken, so everything stops at once.", claims: [] }];
  const states: string[] = [], go = (truth: number, sorry = 0.1) => over({}, turns, (x, about) => { if (/say this here/.test(x)) states.push(about); return /say this here/.test(x) ? truth : /say here that they were wrong/.test(x) ? sorry : 0.1; });
  assert.equal((await go(0.05)).mended, undefined);
  assert.deepEqual((await go(0.9)).mended, ["The first bulb is always brighter"]);
  assert.deepEqual((await go(0.05, 0.9)).mended, ["The first bulb is always brighter"], "they said that they were wrong");
  assert.ok(states.length && states.every((x) => /The loop is broken/.test(x) && !/always brighter/.test(x)), "only what came after it");
});
test("a detail that hangs on a mistake they took back goes with it", async () => {
  const copy = { said: "keep a small copy of the virus", ok: "wrong" as const, why: "they keep the shape" }, stays = { said: "This copy stays in the muscle", ok: "wrong" as const, why: "there is no copy" }, other = { said: "Fever kills the vaccine", ok: "wrong" as const, why: "it does not" };
  const turns = [{ ...cooker[0], answer: "They keep a small copy of the virus. This copy stays in the muscle. Fever kills the vaccine.", claims: [copy, stays, other] }, { ...cooker[1], answer: "No, they only keep the shape of it.", claims: [] }];
  const r = await over({ marks: [{ name: "Pressure", next: "The shape is remembered for years.", quote: "" }] }, turns, (x) => (/say this here|say here that they were wrong/.test(x) ? (/keep the shape|small copy/.test(x) ? 0.9 : 0.1) : /only a detail of/.test(x) ? (/stays in the muscle/.test(x) ? 0.9 : 0.1) : 0.5));
  assert.deepEqual(r.mended, [copy.said, stays.said]);
});
test("I don't know is honest, and it is nothing to praise", async () => {
  const good = [{ quote: "I don't know sir", why: "You were clear." }, { quote: "Steam stays inside", why: "Where does it go then?" }, { quote: "the pressure rises", why: "You said the reason." }];
  assert.deepEqual((await over({ good })).good.map((g) => g.quote), ["the pressure rises"]);
});
test("half of a sentence that was wrong is no proof either", async () => {
  const [m] = (await over({ marks: [{ name: "Pressure", next: "", quote: "boils at a higher temperature, so food" }] }, [cooker[2]])).marks;
  assert.deepEqual([m.level, m.quote], [0, ""]);
});
test("the plan says each thing once, the last line is a question, and the feedback is about them", async () => {
  const twice = "More pressure means the water boils later and food cooks quickly", r = await over({ plan: ["Steam stays inside", twice, twice.replace("quickly", "quikly"), `${twice}.`], talk: "I repeated what you said in clean words." });
  assert.deepEqual(r.plan, ["Steam stays inside", twice]);
  assert.equal(r.talk, "");
  assert.equal((await over({ next: "Tell why water boils at a lower temperature there." }, [cooker[0]])).next, "");
});
