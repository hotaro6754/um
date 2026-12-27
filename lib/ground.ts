import type { Part } from "./types.ts";
const bare = (s: string) => s.toLowerCase().replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl").replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** The page a quote is really on, or 0. This is how invented quotes are thrown away. */
export function pageOf(quote: string, pages: string[]): number {
  const q = bare(quote);
  if (q.length < 12) return 0;
  const all = pages.map(bare);
  const i = all.findIndex((p) => p.includes(q));
  if (i >= 0) return i + 1;
  return all.findIndex((p, n) => n + 1 < all.length && (p.slice(-q.length) + all[n + 1].slice(0, q.length)).includes(q)) + 1;
}

/** Leave out the reference list, and fit a long report by keeping its start and its end. */
export function trim(pages: string[], max = 60_000): string {
  let end = pages.length;
  for (let i = pages.length - 1; i >= pages.length * 0.6; i--) if (/^\s*(\d+\.?\s*)?(references|bibliography)\b/i.test(pages[i])) end = i;
  const text = pages.slice(0, end).join("\n\n");
  return text.length <= max ? text : `${text.slice(0, max * 0.65)}\n\n[...]\n\n${text.slice(-max * 0.35)}`;
}

/** Is this really something they said? Looser than a page of print, because the model tidies commas and spaces. */
export const theirs = (quote: string, said: string) => { const q = bare(quote); return q.length >= 6 && bare(said).includes(q); };

/** Does this quote rest on something that was checked and wrong? Then it can't be praised. */
export const onWrong = (quote: string, wrong: { said: string }[]) => wrong.some((x) => theirs(x.said, quote) || theirs(quote, x.said));

const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu) ?? []);

/** Do two texts talk about the same thing? Share of the shorter one's words found in the other. */
export function alike(a: string, b: string): number {
  const x = words(a), y = words(b);
  const small = x.size < y.size ? x : y, big = small === x ? y : x;
  return small.size ? [...small].filter((w) => big.has(w)).length / small.size : 0;
}

/** An idea he called clear can't also be a place where he got lost. */
export function reallyLost<T extends { idea: string }>(lost: T[], parts: { idea: string; how: string }[]): T[] {
  const best = (l: T, clear: boolean) => Math.max(0, ...parts.filter((p) => (p.how === "clear") === clear).map((p) => alike(l.idea, p.idea)));
  return lost.filter((l) => best(l, true) < 0.6 || best(l, false) >= best(l, true));
}

/** The model sometimes leaves the mark off a question, most often in Malayalam. A line that ends like a statement stays one. */
export const marked = (ask: string) => /[\p{L}\p{M}\p{N}"”’)]$/u.test(ask.trim()) ? `${ask.trim()}?` : ask.trim();

const RANK = { lost: 0, thin: 1, clear: 2 };
/** Explaining more never takes away what was already clear. Ideas keep their place and can only get clearer, and new ones go to the end. */
export function onward(had: Part[], now: Part[]): Part[] {
  const used = new Set<number>();
  const kept = had.map((h) => {
    const best = now.map((n, i) => ({ i, n: used.has(i) ? 0 : alike(h.idea, n.idea) })).sort((a, b) => b.n - a.n)[0];
    if (!best || best.n < 0.5) return h;
    used.add(best.i);
    const n = now[best.i];
    return RANK[n.how] >= RANK[h.how] ? { ...n, idea: h.idea } : h;
  });
  return [...kept, ...now.filter((_, i) => !used.has(i))].slice(0, Math.max(6, had.length));
}
