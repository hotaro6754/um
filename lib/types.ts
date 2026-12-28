export type LangCode = "en" | "te" | "hi" | "ta" | "kn" | "ml" | "mr" | "or" | "bn" | "gu" | "pa";

/** One separate thing the student said: in their own words, and in plain English. */
export type Point = {
  id: string; own: string; en: string;
};

/** One idea in a document, with the exact words that prove it is there. */
export type Idea = { name: string; note: string; quote: string; page: number };
/** Anything the student brought: a report, a chapter, a photo of notes. Its text is kept apart, see lib/client.ts. */
export type Report = { id: string; createdAt: number; title: string; field: string; pages: number; ideas: Idea[]; /** Pages of a scan that gave no words. */ missed?: number[] };
/** A document cut into pieces, with the meaning of each piece as numbers, so an answer in Telugu finds a page in English. */
export type Shelf = { chunks: { page: number; text: string }[]; vectors: string };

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
};

/** One idea as Bun heard it. "thin": named but not explained. "lost": he could not follow. "wrong": he followed, but it is not true. */
export type Part = { idea: string; how: "clear" | "thin" | "lost" | "wrong"; why: string; /** It looks false and nobody has checked it yet. Bun does that at the next turn. */ off?: true };
/** Something they said that is not true. said: their words. wrong: the same in plain English. told: how often Bun has said so. fixed: they have it right now. name: the right idea in a few words, which takes the place of the wrong one. */
export type Slip = { said: string; wrong: string; fact: string; name?: string; told: number; fixed?: boolean; idea?: string };
/** Something they said that may not be true: the checks did not agree, or could not answer. Bun asks why, and until it is settled it is never called clear. */
export type Doubt = { said: string; means: string; /** What the first check thought. */ ok: "right" | "wrong" | "unsure"; /** Bun asked about it. */ asked?: true; /** The name of a part, and not a sentence of theirs. It is checked, but he does not ask about it. */ part?: true };
export type Score = { clear: number; of: number };
/** What Bun says about the explanation at the end. Every quote is really the student's. */
export type Review = { good: { quote: string; why: string }[]; /** True points to add. idea: the part it belongs to, or "" for something they never mentioned. */ add?: { idea: string; fact: string }[]; plan: string[]; start: string };

/** Explaining something to Bun, who only knows what he is told. */
export type Chat = {
  id: string;
  createdAt: number;
  lang: LangCode;
  title: string;
  /** The story this explains, if it came from one. */
  from?: string;
  turns: { who: "you" | "bun"; text: string; /** His first lines put something right, or add a point they left out. */ kind?: "fix" | "add" }[];
  slips?: Slip[];
  unsure?: Doubt[];
  /** The answer to his last question, when they did not know it and there was no question left to say it with. */
  tip?: string;
  /** A word in his last question that speech recognition may have got wrong. */
  word?: string;
  /** Ideas from the start that he has not asked about yet. */
  left?: string[];
  /** Words they told him were not theirs. */
  misheard?: string[];
  parts: Part[];
  /** The parts as he heard them the first time, so the end can show what got cleared up. */
  start?: Part[];
  /** How many parts were clear after the first telling, and after the last. The difference is theirs. */
  first?: Score; now?: Score;
  back?: string[];
  /** Next to what he got: what he is not sure about, in their words. */
  open?: string[];
  review?: Review;
  /** The whole thing said once more, if they wanted to. */
  final?: { text: string; at: number };
};

/** How deep they went on a topic. Naming it is not explaining it. */
export type Depth = 0 | 1 | 2 | 3 | 4;
export type Topic = { name: string; depth: Depth };
export type Act = "open" | "probe" | "challenge" | "transfer" | "clarify" | "advance" | "revisit";
export type Claim = { said: string; ok: "right" | "wrong" | "unsure"; why: string;
  /** Only one of the two checks thinks it is wrong. He pushes on it and never calls it wrong. */
  doubt?: true };
export type Turn = {
  act: Act; topic: string; question: string;
  /** What the question rests on: their own words, a page of their document, or the wider subject. */
  basis: "said" | "document" | "subject"; page?: number;
  /** His short answer, when the student asked him something. */
  reply?: string;
  answer?: string; claims?: Claim[];
  /** This question is one more try at something they had wrong. His reply before it said so. */
  again?: { said: string; why: string };
  /** Their answer to that: did they put it right? If not, he told them the right fact next. */
  righted?: boolean;
  /** How deep that one answer went, checked twice. The level at the end rests on this. */
  depth?: Depth;
};
export type Mark = { name: string; level: Depth; /** The next thing to explain, or "". Results saved before 28 December 2026 have none. */ next?: string; quote: string; /** They had explained it to Um or Bun, but not in the answer here. */ before?: true };
export type Result = {
  marks: Mark[]; good: { quote: string; why: string }[]; missing: string[]; plan: string[]; next: string; talk: string;
  /** Wrong things they said and then took back themselves, in a later answer. */
  mended?: string[];
};
export type Viva = {
  id: string; createdAt: number; lang: LangCode; title: string; field: string;
  /** Where he got it from. */
  from?: string; chat?: string; report?: string; told?: string;
  /** What he understood before he asked anything. */
  heard: string[]; begun?: boolean;
  map: Topic[]; turns: Turn[]; most: number; result?: Result;
};

/** A word they needed, and the English for it. */
export type Word = { own: string; en: string };
export type Line = { en: string; own: string; words?: Word[] };

export type Session = {
  id: string;
  createdAt: number;
  lang: LangCode;
  topic: string;
  field?: string;
  /** One thing Um wants to hear more about. */
  ask?: string;
  questionId?: string;
  title: string;
  question: string;
  points: Point[];
  takes: Take[];
  lines: Record<string, Line>;
  recalls?: Recall[];
  /** Told in English, but with a word of their own language in it, written in English letters. */
  mixed?: true;
};

/** One time Um asked for an old um again, with no help. An empty text means they asked for the words instead. */
export type Recall = { id: string; at: number; said: boolean; text: string };

/** `exam`: the language the examiner speaks. English, unless they choose their own. */
export type Profile = { name: string; lang: LangCode; createdAt: number; exam?: LangCode;
  /** What they really spoke last, if that was only English. */
  spoke?: LangCode;
  /** Their first round is still going: Um, then Bun, then the examiner. */
  tour?: true };

export type State = {
  v: 1;
  profile: Profile | null;
  sessions: Session[];
  reports: Report[];
  chats: Chat[];
  vivas: Viva[];
  /** No voices, sounds or buzzing. For a class or a bus. */
  quiet?: boolean;
};
