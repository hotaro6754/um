import { saidInEnglish } from "./logic.ts";
import type { Act, Chat, Depth, Report, Session, State, Topic, Turn, Viva } from "./types.ts";

export const LEVEL = ["Not reached", "Mentioned", "Explained", "Applied", "Defended"] as const;
export const QUESTIONS = 6;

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
    report && `Ideas in the document they brought ("${report.title}"):\n${report.ideas.map((i) => `- ${i.name}: ${i.note} (page ${i.page})`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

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
export function moves(turns: Turn[], map: Topic[], most: number): { may: Act[]; note: string } {
  const last = turns.at(-1);
  if (!last) return { may: ["open"], note: "" };
  const left = most - turns.length, same = turns.filter((t) => t.topic === last.topic).length;
  const did = (a: Act) => turns.some((t) => t.act === a);
  const fresh = map.filter((t) => !turns.some((q) => q.topic === t.name)).map((t) => t.name);
  const weak = map.filter((t) => t.depth > 0 && t.depth < 2 && t.name !== last.topic).map((t) => t.name);
  const wrong = last.claims?.some((c) => c.ok === "wrong");
  const empty = (last.answer ?? "").trim().split(/\s+/).length < 5;
  if (wrong && same < 3) return { may: ["challenge"], note: "Part of the last answer is wrong. Do not say so. Ask something that lets them find it." };
  if (empty && last.act !== "clarify") return { may: ["clarify"], note: "They could not answer. Ask the same idea in a much simpler, everyday way." };
  if (empty || same >= 2) {
    if (left === 1 && weak.length) return { may: ["revisit"], note: `Go back to one of these, asked in a new way: ${weak.join(", ")}.` };
    if (fresh.length) return { may: ["advance"], note: `Leave "${last.topic}" now. Move to one of these: ${fresh.join(", ")}.` };
    return { may: ["transfer", "revisit"], note: `Leave "${last.topic}" now.` };
  }
  if (!did("transfer") && turns.length >= Math.min(3, most - 2)) return { may: ["transfer"], note: "Give one small real situation and ask what would happen or what they would do." };
  if (!did("challenge") && turns.length >= 2) return { may: ["challenge"], note: "Take one thing they claimed and push on it: a limit, an exception, or an opposite case." };
  return { may: ["probe", "challenge", "transfer"], note: "" };
}

/** A level is only as high as what happened. Nobody has defended an idea that was never challenged. */
export function cap(level: number, topic: string, turns: Turn[], quote: string): Depth {
  const mine = turns.filter((t) => t.topic === topic && t.answer);
  const best = !quote ? 0 : mine.some((t) => t.act === "challenge") ? 4 : mine.some((t) => t.act === "transfer" || t.act === "probe") ? 3 : 2;
  return Math.max(0, Math.min(level, best)) as Depth;
}

/** Ideas they have got out of their head so far. */
export const ideasOut = (state: State) =>
  state.sessions.reduce((n, s) => n + s.points.length, 0) + state.chats.filter((c) => !c.from).reduce((n, c) => n + c.parts.filter((p) => p.how === "clear").length, 0);

/** The ideas they got out in English. This is what Um is for. */
export const saidOut = (state: State) => state.sessions.reduce((n, s) => n + s.points.filter((p) => saidInEnglish(s).has(p.id)).length, 0);

export const vivaOf = (state: State, r: Report) => state.vivas.filter((v) => v.report === r.id);
export const chatOf = (state: State, s: Session): Chat | undefined => state.chats.find((c) => c.from === s.id);
export const isDone = (v: Viva) => !!v.result;
