import { saidInEnglish } from "./logic.ts";
import { alike } from "./ground.ts";
import type { Act, Chat, Claim, Depth, Report, Result, Session, State, Topic, Turn, Viva } from "./types.ts";

export const LEVEL = ["Not reached", "Mentioned", "Explained", "Applied", "Defended"] as const;
/** Why this level, in words that belong to the level. Code picks them, so the reason and the bar can't disagree. */
export const REASON = ["This answer did not get to it.", "You named it. The how or why is still missing.", "You said how or why.", "You used it on a real case.", "It held when he pushed."] as const;
export const QUESTIONS = 6;
/** Prism, with the talk around it: under this it is sure that nothing is wrong. */
export const SURE = 0.1;

/** Everything they said about one thing, wherever they said it. This is what the examiner reads before he opens his mouth. */
export function told(state: State, from: { from?: string; chat?: string; report?: string }): string {
  const chat = state.chats.find((c) => c.id === from.chat) ?? (from.from ? state.chats.find((c) => c.from === from.from) : undefined);
  const story = state.sessions.find((s) => s.id === (from.from ?? chat?.from));
  const report = from.report ? state.reports.find((r) => r.id === from.report) : undefined;
  return [
    // Bun hears what Um was told, so it is only written once.
    story && [["own", "Told to Um"], ["english", "The same, said in English"]].map(([kind, head]) => {
      const texts = story.takes.filter((t) => (kind === "own" ? t.kind === "own" : t.kind !== "own") && t.text && !chat?.turns[0]?.text.includes(t.text)).map((t) => t.text);
      return texts.length ? `${head}:\n${texts.join("\n")}` : "";
    }).filter(Boolean).join("\n\n"),
    chat && `Explained to Bun, who asked questions:\n${chat.turns.map((t) => `${t.who === "you" ? "Student" : "Bun"}: ${t.text}`).join("\n")}${chat.final ? `\nStudent, all of it once more: ${chat.final.text}` : ""}`,
    chat?.slips?.some((s) => !s.fixed) && `They still had this wrong with Bun:\n${chat.slips.filter((s) => !s.fixed).map((s) => `- They said "${s.said}". Really: ${s.fact}`).join("\n")}`,
    chat?.slips?.some((s) => s.fixed) && `They put this right with Bun, and do not think it any more:\n${chat.slips.filter((s) => s.fixed).map((s) => `- First: "${s.said}" (${s.wrong}) Now: ${s.fact}`).join("\n")}`,
    chat && !chat.final && chat.parts.some((p) => p.how === "thin" || p.how === "lost") && `Still not clear to Bun at the end:\n${chat.parts.filter((p) => p.how === "thin" || p.how === "lost").map((p) => `- ${p.idea}: ${p.why}`).join("\n")}`,
    report && `Ideas in the document they brought ("${report.title}"):\n${report.ideas.map((i) => `- ${i.name}: ${i.note} (page ${i.page})`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

/** Only the student's own words out of all that: not Bun's lines, not what was unclear or wrong, and not their document. */
export const ownTold = (told: string) => told.split("\n\n").filter((x) => !/^(They still had this wrong|They put this right|Still not clear|Ideas in the document)/.test(x)).flatMap((x) => x.split("\n")).filter((x) => !/^Bun: /.test(x)).join("\n");

/** Things they can take to the examiner, newest first. One line for each topic, not one for Um and one for Bun. */
export function topics(state: State): { title: string; from?: string; chat?: string; said: string }[] {
  const chats = state.chats.filter((c) => c.turns.length > 0);
  const of = (s: Session) => chats.find((c) => c.from === s.id);
  return [
    ...state.sessions.filter((s) => s.topic !== "report").map((s) => ({ at: s.createdAt, title: s.title, from: s.id, chat: of(s)?.id, said: of(s) ? "Um and Bun heard this" : "Um heard this" })),
    ...chats.filter((c) => !state.sessions.some((s) => s.id === c.from)).map((c) => ({ at: c.createdAt, title: c.title, chat: c.id, said: "Bun heard this" })),
  ].sort((a, b) => b.at - a.at).map(({ at, ...t }) => (void at, t));
}

/** Who should wave at you: the next one who has not heard your last topic. */
export function turnOf(state: State): "um" | "bun" | "professor" {
  const last = topics(state)[0];
  if (!last) return "um";
  if (!last.chat) return "bun";
  return state.vivas.some((v) => v.result && (v.chat === last.chat || (last.from && v.from === last.from))) ? "um" : "professor";
}

/**
 * What the examiner may do now. The model writes the question, but this decides the kind,
 * so he cannot sit on one topic, repeat himself, or go easy for the whole viva.
 */
export function moves(turns: Turn[], map: Topic[], most: number, lost = false, /** Older mistakes he has not spoken about yet. */ open: Claim[] = []): { may: Act[]; note: string; /** The claim his next question has to be about. */ push?: Claim } {
  const last = turns.at(-1);
  if (!last) return { may: ["open"], note: "" };
  const left = most - turns.length, same = turns.filter((t) => t.topic === last.topic).length;
  const did = (a: Act) => turns.some((t) => t.act === a);
  const fresh = map.filter((t) => !turns.some((q) => q.topic === t.name)).map((t) => t.name);
  const weak = map.filter((t) => t.depth > 0 && t.depth < 2 && t.name !== last.topic).map((t) => t.name);
  // "Sorry sir, I have not studied that part" is long, and still no answer. A question to him is something else.
  const empty = (last.answer ?? "").trim().split(/\s+/).length < 5 || lost || (last.depth === 0 && last.claims?.length === 0 && !/[?？]/.test(last.answer ?? ""));
  // He told them it was wrong and they had their second try. Now he has said the right fact, so he goes on.
  const over = !!last.again && !last.righted;
  // A mistake is told straight away, wherever in the viva it comes, and they get one more try. What nobody is sure about, he only pushes on, twice at most.
  const before = turns.slice(0, -1).flatMap((t) => t.claims ?? []), told = (c: Claim) => turns.some((t) => t.again && alike(t.again.said, c.said) >= 0.6);
  const push = over ? undefined : last.claims?.find((c) => c.ok === "wrong" && !told(c)) ?? open.find((c) => !told(c)) ?? last.claims?.find((c) => c.doubt && !last.righted && before.filter((b) => (b.ok === "wrong" || b.doubt) && alike(b.said, c.said) >= 0.6).length < 2);
  if (push) return { may: ["challenge"], push, note: `They said "${push.said}". ${push.ok === "wrong" ? "That is wrong, and they have just been told so. question and spare both ask once more about the very thing in that line and nothing else, so that a right answer to them puts it right, like \"So what does the lid really do to the steam?\" Do not write the right fact in them, and do not say again that it was wrong." : "It may not be right, but you are not sure. Push on exactly that, and do not say it is wrong."}` };
  if (empty && !over && last.act !== "clarify") return { may: ["clarify"], note: `They could not answer "${last.question}", so leave that question and the exact point it asks about. Ask a much easier one about something they did say on this topic, that brings them one small step closer.` };
  if (over || empty || same >= 2) {
    if (left === 1 && weak.length) return { may: ["revisit"], note: `Go back to one of these, asked in a new way: ${weak.join(", ")}.` };
    if (fresh.length) return { may: ["advance"], note: `Leave "${last.topic}" now. Move to one of these: ${fresh.join(", ")}.` };
    return { may: ["transfer", "revisit"], note: `Leave "${last.topic}" now.` };
  }
  // A topic that was only named gets one more chance, but not at the cost of the real situation later.
  if (last.depth !== undefined && last.depth < 2 && (did("transfer") || turns.length < most - 2)) return { may: ["probe"], note: "They only named it. Ask for the how or why that is missing." };
  if (!did("transfer") && turns.length >= Math.min(3, most - 2)) return { may: ["transfer"], note: "Give one small real situation and ask what would happen or what they would do." };
  if (!did("challenge") && turns.length >= 2) return { may: ["challenge"], note: "Take one thing they claimed and push on it: a limit, an exception, or an opposite case." };
  return { may: ["probe", "challenge", "transfer"], note: "" };
}

/**
 * Is a claim wrong? Only when both checks say so. If the second one says it alone, that is a doubt:
 * he pushes on it, but nobody is told they are wrong. The second check reads the question too.
 * Without it, "the interest is becoming less" looked wrong. With it, 14 test claims split at 0.29 and 0.40.
 * third is the outside model. When it answered, it has to agree too: 105B sometimes turns what they said around, and Prism only sees that version.
 */
export function opinion(first: Claim["ok"], given?: number, third?: Claim["ok"]): Pick<Claim, "ok" | "doubt"> {
  const wrong = given ?? 0;
  // When Prism is this sure that it is right, both models can slip together: once they called "rice takes longer on a mountain" wrong. On 294 talks with a mistake this kept one from being named, and he asks about that one.
  if (third === "wrong" && first === "wrong" && given !== undefined && given < SURE) return { ok: "unsure", doubt: true };
  if (third === "wrong" && (first === "wrong" || wrong >= 0.6)) return { ok: "wrong" };
  if (third === "right" && first === "right") return { ok: "right" }; // two of three
  if (third) return wrong >= 0.75 || (third === "wrong" && first === "unsure") ? { ok: "unsure", doubt: true } : { ok: first === "wrong" ? "unsure" : first };
  if (first === "wrong") return { ok: wrong >= 0.6 ? "wrong" : "unsure" };
  return wrong >= 0.75 ? { ok: "unsure", doubt: true } : { ok: first };
}

/** How sure the second check is that the answer says why, uses the idea on a real case, and holds up when pushed. */
export type Proof = { why?: number; used?: number; held?: number };

/** How deep one answer really went. Being asked a hard question proves nothing. The answer has to show it. */
export function proven(read: number, act: Act, p: Proof, wrong: boolean): Depth {
  if (read < 2 || (p.why ?? 1) < 0.5) return Math.max(0, Math.min(1, read)) as Depth;
  // With something wrong in it, it still counts as explained if the answer to his question was right.
  if (wrong) return (p.held ?? 0) >= 0.5 ? 2 : 1;
  if (act === "challenge" && (p.held ?? 0) >= (read === 4 ? 0.6 : 0.8)) return 4;
  return (p.used ?? 0) >= (read >= 3 ? 0.6 : 0.8) ? 3 : 2;
}

/** Did he push on this? A challenge counts, and so does coming back to it with a second question. */
export const pushedOn = (turns: Turn[], topic: string) => {
  const on = turns.filter((t) => t.topic === topic && t.answer);
  return on.length > 1 || on.some((t) => t.act === "challenge" || t.act === "transfer");
};

/** The level for a topic is the best answer they gave on it, and that answer is the proof. */
export function best(topic: string, turns: Turn[]): { level: Depth; proof?: Turn } {
  const of = (t: Turn) => t.depth ?? (t.answer ? 1 : 0);
  const proof = turns.filter((t) => t.topic === topic && t.answer).sort((a, b) => of(b) - of(a))[0];
  return { level: proof ? of(proof) : 0, proof };
}

/** The headline of the last page. He never says he believes them while something is wrong and not put right. */
export function verdict(turns: Turn[], r: Result): { title: string; proud: boolean; wrong: Claim[] } {
  const claims = turns.flatMap((t) => t.claims ?? []).filter((c) => !r.mended?.includes(c.said)), wrong = claims.filter((c) => c.ok === "wrong");
  const of = r.marks.length, held = r.marks.filter((m) => m.level > 1).length;
  const title = !held ? "Not yet. But now you know where." : held < of ? `${held} of ${of} parts held up.` : wrong.length ? (wrong.length === 1 ? "One thing isn’t right yet." : `${wrong.length} things aren’t right yet.`) : turns.some((t) => t.claims?.some((c) => c.doubt) && !t.claims.some((c) => r.mended?.includes(c.said))) ? `${held} of ${of} parts held up.` : "I believe you.";
  return { title, proud: held > 0 && held >= of / 2 && !wrong.length, wrong };
}

/** The same in one line, for the lists. */
export const scoreLine = (v: Viva): string => { const r = v.result!, n = verdict(v.turns, r).wrong.length; return `${r.marks.filter((m) => m.level > 1).length} of ${r.marks.length} parts held up${n ? `, ${n} to put right` : ""}`; };

/** A real question and not a piece of the form, like "<&spare&>?" or ",Low pressure", which the model writes now and then. */
export const isAsk = (q: string) => /[?？]$/.test(q) && /^["“‘']?[\p{L}\p{N}]/u.test(q) && !/[<>{}&]/.test(q) && q.split(/\s+/).length > 2;

/** One question at a time. If he wrote two in one go, only the first is asked. */
export const single = (q: string) => { const s = q.trim(), i = s.search(/[?？]/); return brief(i > 8 ? s.slice(0, i + 1) : s); };
/** Once he read the whole story back before asking. The question and the one sentence before it are enough. */
const brief = (q: string) => q.split(/(?<=[.!।])\s+/).slice(-2).join(" ");

/** Everything they told Um in their own words. It has room for more than ten minutes of talking, and drops the oldest after that. */
export const heardByUm = (s?: Session) => s?.takes.filter((t) => t.kind === "own").map((t) => t.text).join("\n").slice(-HEARD) ?? "";
export const HEARD = 12_000;

/** Ideas they have got out of their head so far. */
export const ideasOut = (state: State) =>
  state.sessions.reduce((n, s) => n + s.points.length, 0) + state.chats.filter((c) => !c.from).reduce((n, c) => n + c.parts.filter((p) => p.how === "clear").length, 0);

/** The ideas they got out in English. This is what Um is for. */
export const saidOut = (state: State) => state.sessions.reduce((n, s) => n + s.points.filter((p) => saidInEnglish(s).has(p.id)).length, 0);

export const vivaOf = (state: State, r: Report) => state.vivas.filter((v) => v.report === r.id);
export const chatOf = (state: State, s: Session): Chat | undefined => state.chats.find((c) => c.from === s.id);
export const isDone = (v: Viva) => !!v.result;

/** What they thought first and put right with Bun, out of the text the examiner reads. */
export const putRight = (told: string): { wrong: string; fact: string }[] => told.split("\n\n").filter((x) => x.startsWith("They put this right")).flatMap((x) => [...x.matchAll(/^- First: ".*" \((.*?)\) Now: (.*)$/gm)].map((m) => ({ wrong: m[1], fact: m[2] })));

/** Nothing is called missing before this has been asked about it. */
export const SAID_IT = "Did the student already say this, in any language or in other words";
