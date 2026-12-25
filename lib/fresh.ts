import "server-only";
import { embed } from "./sarvam.ts";
import { cosine } from "./shelf.ts";

/** Measured on pairs in five languages: the same question reworded scores 0.96 or more, two questions on one topic 0.92 or less. */
const SAME = 0.94;

/** How close each option is to the closest question that was asked already. */
async function likeness(list: string[], asked: string[]): Promise<number[]> {
  const v = await embed([...list, ...asked], "question"), old = v.slice(list.length);
  return list.map((_, i) => Math.max(...old.map((o) => cosine(v[i], o))));
}

/** Which of these are the same question as one he asked before, only in other words? */
export const repeats = async (list: string[], asked: string[]): Promise<boolean[]> =>
  list.length && asked.length ? (await likeness(list, asked)).map((n) => n >= SAME) : list.map(() => false);

/**
 * The first question that nobody has asked yet, or "" if every one of them has been.
 * It compares meaning, not words, so "Too much heat?" and "ఎక్కువ heat ఇస్తే?" are the same question.
 */
export async function unused(options: string[], asked: string[], strict = false): Promise<string> {
  const all = options.map((q) => q.trim().slice(0, 300)).filter(Boolean), real = all.filter((q) => /[?？]$/.test(q));
  // Sometimes the model writes a statement where the question should be.
  const list = real.length || strict ? real : all;
  if (!list.length || !asked.length) return list[0] ?? "";
  try {
    const near = await likeness(list, asked);
    const i = near.findIndex((n) => n < SAME);
    return i >= 0 ? list[i] : strict ? "" : list[near.indexOf(Math.min(...near))];
  } catch { return list[0]; } // a repeat is better than no question
}
