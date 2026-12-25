export type LangCode = "te" | "hi" | "ta" | "kn" | "ml" | "mr" | "bn" | "gu" | "pa" | "or";

/** One separate thing the student said: in their own words, and in plain English. */
export type Point = {
  id: string; own: string; en: string;
  /** For an uploaded report: the exact words in it, and the page they are on. */
  from?: string; page?: number;
};

/** A question whose answer is in the student's own report. Cold ones stay hidden until the rest are done. */
export type Item = { question: string; points: Point[]; cold: boolean };
export type Report = { id: string; createdAt: number; title: string; pages: number; items: Item[] };

export type Verdict = "said" | "unsure" | "missing";
export type Verdicts = Record<string, Verdict>;

export type TakeKind = "own" | "english" | "retry" | "professor" | "retest";

export type Take = {
  kind: TakeKind;
  text: string;
  at: number;
  verdicts: Verdicts;
  /** Own-language words that slipped into an English take. */
  slipped?: string[];
  /** Points where the answer said the opposite of the report. */
  /** Did it hold up when the examiner pushed? */
  held?: boolean;
  clash?: string[];
};

/** What Bun noticed about an explanation: what good ones do, and the words that lost him. */
export type Moves = { what: boolean; reason: boolean; example: boolean; matters: boolean; words: string[] };
export type Gap = "what" | "word" | "reason" | "example" | "matters";
export type Ask = { gap: Gap; word?: string; got: string; ask: string };

/** Explaining something to Bun, who only knows what he is told. */
export type Chat = {
  id: string;
  createdAt: number;
  title: string;
  /** The story this explains, if it came from one. Its points are what Bun should end up knowing. */
  from?: string;
  turns: { who: "you" | "bun"; text: string }[];
  asked: Ask[];
  /** Words speech recognition got wrong. Bun never asks about them. */
  misheard?: string[];
  first: Moves;
  now: Moves;
  back?: string[];
  /** What the student is known to know. Bun should end up knowing it too. */
  points?: Point[];
  question?: string;
  /** Points that reached Bun. */
  reached?: Verdicts;
  /** The whole thing said once, start to end. This is what the student keeps. */
  final?: { text: string; moves: Moves; at: number };
};

export type Line = { en: string; own: string };

export type Session = {
  id: string;
  createdAt: number;
  lang: LangCode;
  topic: "project" | "report" | Subject;
  questionId?: string;
  reportId?: string;
  item?: number;
  title: string;
  question: string;
  points: Point[];
  takes: Take[];
  lines: Record<string, Line>;
  professorQuestion?: string;
};

export type Subject = "os" | "dbms" | "java";
export type Level = 1 | 2 | 3;

export type Profile = { name: string; lang: LangCode; subject: Subject; createdAt: number };

export type State = {
  v: 1;
  profile: Profile | null;
  sessions: Session[];
  reports: Report[];
  chats: Chat[];
  /** No voices, sounds or buzzing. For a class or a bus. */
  quiet?: boolean;
  levels: Record<Subject, Level>;
};
