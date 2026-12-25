import type { Chat, Level, Moves, Report, Session, State, Subject, Take, Verdict, Verdicts } from "./types.ts";

export const SAID = 0.7;
export const MISSING = 0.3;

export function verdictOf(p: number): Verdict {
  if (p >= SAID) return "said";
  if (p <= MISSING) return "missing";
  return "unsure";
}

/** Split an English take into the English part and the own-script words that slipped in. */
export function splitEnglish(text: string): { english: string; slipped: string[] } {
  const indic = /[\u0900-\u0DFF]/;
  const slipped: string[] = [];
  const kept = text.split(/\s+/).filter((w) => {
    if (!indic.test(w)) return true;
    slipped.push(w.replace(/[.,!?।]+$/u, ""));
    return false;
  });
  return { english: kept.join(" ").trim(), slipped };
}

const ENGLISH_KINDS = new Set(["english", "retry", "professor", "retest"]);

/** Point ids said in English in any take so far. */
export function saidInEnglish(s: Session): Set<string> {
  const out = new Set<string>();
  for (const t of s.takes)
    if (ENGLISH_KINDS.has(t.kind)) for (const [id, v] of Object.entries(t.verdicts)) if (v === "said") out.add(id);
  return out;
}

/** What still comes out today. A retest starts the count again, so yesterday's success can't hide what was forgotten. */
export function saidNow(s: Session): Set<string> {
  const i = s.takes.findLastIndex((t) => t.kind === "retest");
  return saidInEnglish(i < 0 ? s : { ...s, takes: s.takes.slice(i) });
}

export const takeOf = (s: Session, kind: Take["kind"]) => s.takes.findLast((t) => t.kind === kind);

/** Points the student said in their own language. For a project, that is all of them. */
export function known(s: Session): string[] {
  if (s.topic === "project") return s.points.map((p) => p.id);
  const own = takeOf(s, "own");
  return s.points.filter((p) => own?.verdicts[p.id] === "said").map((p) => p.id);
}

/** Known in their own language, not yet said in English. */
export function stuck(s: Session): string[] {
  const said = saidNow(s);
  return known(s).filter((id) => !said.has(id));
}

/** What the retry added over the first English take. */
export function gained(s: Session, take: Take): string[] {
  const first = takeOf(s, "english")?.verdicts ?? {};
  return Object.entries(take.verdicts).filter(([id, v]) => v === "said" && first[id] !== "said").map(([id]) => id);
}

/** Points from a report the student has not yet got across in English. */
export const undefended = (s: Session) => { const said = saidInEnglish(s); return s.points.filter((p) => !said.has(p.id)); };

/** Three different things, never one score: knowing it, saying it in English, and doing it cold. */
export function reportScore(r: Report, sessions: Session[]) {
  const mine = sessions.filter((s) => s.reportId === r.id);
  const of = (cold: boolean) => mine.filter((s) => !!r.items[s.item!]?.cold === cold);
  const sum = (l: Session[], f: (s: Session) => number) => l.reduce((n, s) => n + f(s), 0);
  const ideas = (cold: boolean) => r.items.filter((i) => i.cold === cold).reduce((n, i) => n + i.points.length, 0);
  return {
    know: sum(of(false), (s) => new Set([...known(s), ...saidInEnglish(s)]).size), say: sum(of(false), (s) => saidInEnglish(s).size), ideas: ideas(false),
    cold: sum(of(true), (s) => saidInEnglish(s).size), coldIdeas: ideas(true), coldDone: of(true).length > 0,
  };
}

export const count = (v: Verdicts, want: Verdict) => Object.values(v).filter((x) => x === want).length;

export type Step = "retry" | "professor" | "friend" | "retest" | "done";

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function retestDue(s: Session, now = Date.now()): boolean {
  const first = takeOf(s, "english");
  return !!first && !takeOf(s, "retest") && startOfDay(now) > startOfDay(first.at);
}

/** The next rung. Each one asks for a little more courage than the last. */
export function nextStep(s: Session, now = Date.now(), chats: Chat[] = []): Step {
  if (retestDue(s, now)) return "retest";
  const again = s.takes.findLastIndex((t) => t.kind === "retry") > s.takes.findLastIndex((t) => t.kind === "retest");
  if (stuck(s).length && !again) return "retry";
  if (!chats.some((c) => c.from === s.id && c.final)) return "friend";
  if (!takeOf(s, "professor")) return "professor";
  if (!takeOf(s, "retest")) return "done";
  return "done";
}

export type Quadrant = "harder" | "say-it" | "learn-it" | "explain-why";

/** What to do after a subject question, from how much they know and how much they can say. */
export function quadrant(s: Session): Quadrant {
  const n = s.points.length || 1;
  const knows = known(s).length / n >= 0.5;
  const eng = takeOf(s, "english")?.verdicts ?? {};
  const says = count(eng, "said") / n >= 0.5;
  if (knows && says) return "harder";
  if (knows) return "say-it";
  if (says) return "explain-why";
  return "learn-it";
}

export function nextLevel(level: Level, q: Quadrant): Level {
  if (q === "harder") return Math.min(3, level + 1) as Level;
  if (q === "learn-it") return Math.max(1, level - 1) as Level;
  return level;
}

/** How much of a subject they know, and how much of that they can say. */
export function subjectScore(state: State, subject: Subject) {
  const list = state.sessions.filter((s) => s.topic === subject && takeOf(s, "english"));
  const total = list.reduce((n, s) => n + s.points.length, 0);
  const know = list.reduce((n, s) => n + known(s).length, 0);
  const say = list.reduce((n, s) => n + saidInEnglish(s).size, 0);
  return { questions: list.length, total, know, say };
}

/** One thing to do now, picked from everything in the app. */
export function today(state: State, now = Date.now()): { session: Session; step: Step } | null {
  const done = state.sessions.filter((s) => s.topic !== "report" && takeOf(s, "english"));
  const due = done.find((s) => retestDue(s, now));
  if (due) return { session: due, step: "retest" };
  for (const s of [...done].sort((a, b) => b.createdAt - a.createdAt)) {
    const step = nextStep(s, now, state.chats);
    if (step !== "done") return { session: s, step };
  }
  return null;
}

/** How well Bun is following, 0 to 1. His ears show it. */
export const following = (m: Moves) => (+m.what + +m.reason + +m.example + +m.matters + +!m.words.length) / 5;

/** The answer that cleared up something he was lost on, in the student's own words. */
export function click(c: Chat): string | null {
  const open = (m: Moves, a: Chat["asked"][number]) => (a.gap === "word" ? m.words.some((w) => w.toLowerCase() === a.word?.toLowerCase()) : !m[a.gap]);
  const answers = c.turns.filter((t) => t.who === "you").slice(1);
  const i = c.asked.findLastIndex((a, n) => answers[n] && !open(c.now, a));
  return i < 0 ? null : answers[i].text;
}
