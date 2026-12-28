import type { Part, Slip } from "./types.ts";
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

/** Does this quote share a piece of the answer with something wrong in it? "Boils at a higher temperature, so food" holds half of the mistake. */
export const touches = (quote: string, said: string, wrong: { said: string }[]) => {
  const all = bare(said), at = (x: string) => { const b = bare(x), i = b ? all.indexOf(b) : -1; return i < 0 ? null : [i, i + b.length]; }, q = at(quote);
  return !!q && wrong.some((w) => { const x = at(w.said); return !!x && x[0] < q[1] && q[0] < x[1]; });
};

const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu) ?? []);

/** Do two texts talk about the same thing? Share of the shorter one's words found in the other. */
export function alike(a: string, b: string): number {
  const x = words(a), y = words(b);
  const small = x.size < y.size ? x : y, big = small === x ? y : x;
  return small.size ? [...small].filter((w) => big.has(w)).length / small.size : 0;
}

/**
 * Their own words for a quote that was copied almost right. Sarvam 105B sometimes changes one word, like "the demanding soil" for "the soil",
 * and then the claim used to vanish without a word, also a wrong one. undefined: they never said it.
 */
export const pin = (quote: string, said: string): string | undefined => theirs(quote, said) ? quote
  : said.split(/(?<=[.!?।])\s+/).map((l) => ({ l, n: alike(l, quote) })).sort((a, b) => b.n - a.n).find((y) => y.n >= 0.7)?.l;

/**
 * A reason they never gave is taken out of our reading. "The grass is just kept on top of the soil" was read as "because that is all that happens",
 * and then a true line was corrected. Only when all of it was English and has no word for a reason in it.
 */
export const noReason = (said: string, meaning: string): string => /[\u0900-\u0D7F]/.test(said) || /\b(because|cause|cuz|since|so|as|due|thus|hence|therefore|reason|why|that way|to|for|by)\b/i.test(said) ? meaning : meaning.replace(/,?\s+(?:because|since|due to)\b.*$/i, ".");

/** Does the reading add nothing to what they said? "No light of its own because it makes its own light" adds a reason they never gave. */
export const plain = (said: string, meaning: string): boolean => { const x = words(said), y = [...words(meaning)]; return y.length > 1 && y.every((w) => x.has(w)); };

/** A part that rests on something untrue is not clear, however well it was told. Once they have it right, it can be clear again. */
export const withSlips = (parts: Part[], slips: Slip[]): Part[] => parts.map((p) => {
  const s = slips.find((x) => !x.fixed && x.idea === p.idea), done = slips.find((x) => x.fixed && x.idea === p.idea);
  // They said the right thing themselves, so the part is clear and stops carrying the name of the mistake, also when he never spoke about it.
  return s ? { ...p, how: "wrong", why: s.fact } : done ? { idea: done.name || p.idea, how: "clear", why: done.fact } : p;
});

/** One fact can put two parts right, and then both have its name. They are shown and counted once. */
export const distinct = (parts: Part[]) => parts.filter((p, i) => !parts.slice(0, i).some((x) => x.idea === p.idea));

/** Is this idea only the mistake he already spoke about? It is settled, so asking about it again would treat it as true. */
export const settled = (idea: string, slips: Slip[]) => slips.some((s) => (s.told > 0 || s.fixed) && (alike(idea, s.said) >= 0.6 || alike(idea, s.wrong) >= 0.6));

/** "the light bends" becomes "The light bends." mRNA and pH stay as they are. */
export const capital = (x: string) => x.trim().replace(/^[a-z](?=[a-z]*(?:[\s,.’'?!-]|$))/, (l) => l.toUpperCase());
export const sentence = (x: string) => capital(x).replace(/([\p{L}\p{M}\p{N}"”’)])$/u, "$1.");

/** The model sometimes leaves the mark off a question, most often in Malayalam. A line that ends like a statement stays one. */
export const marked = (ask: string) => /[\p{L}\p{M}\p{N}"”’)]$/u.test(ask.trim()) ? `${ask.trim()}?` : ask.trim();

/** What the conversation cleared up: parts he gets now and did not get at first. Parts keep their place, but not in a last telling, which is split again. */
export const clearedUp = (start: Part[], now: Part[], again = false): Part[] => now.filter((p, i) => p.how === "clear" && (again ? start.some((x) => x.how !== "clear" && alike(x.idea, p.idea) >= 0.5) : !!start[i] && start[i].how !== "clear"));

const RANK = { lost: 0, wrong: 0, thin: 1, clear: 2 };
/** Explaining more never takes away what was already clear. Ideas keep their place and can only get clearer, and new ones go to the end. */
export function onward(had: Part[], now: Part[]): Part[] {
  // The same name comes first, or an idea that only shares a word takes its place, and it is on the list twice.
  const used = new Set<number>(), exact = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const kept = had.map((h) => {
    const best = now.map((n, i) => ({ i, n: used.has(i) ? 0 : exact(h.idea, n.idea) ? 2 : had.some((o) => exact(o.idea, n.idea)) ? 0 : alike(h.idea, n.idea) })).sort((a, b) => b.n - a.n)[0];
    if (!best || best.n < 0.5) return h;
    used.add(best.i);
    const n = now[best.i];
    return RANK[n.how] >= RANK[h.how] ? { ...n, idea: h.idea } : h;
  });
  return [...kept, ...now.filter((n, i) => !used.has(i) && !had.some((h) => exact(h.idea, n.idea)))].slice(0, Math.max(6, had.length));
}

/** When they tap a line Bun got wrong, his line is put in front of what they say. That part is his, not theirs. */
export const gotWrong = (lines: string[], said: string) => (lines.length ? `(Bun got this wrong: ${lines.join(" ")}) ${said}` : said);
export const ownPart = (said: string) => said.replace(/^\(Bun got this wrong: [^]*?\) (?=\S)/, "");

const COST = /\b(costs?|costly|prices?|priced|pricing|expens\w*|budget|cheap\w*|afford\w*|fees?|rupees?|money|spend)\b/i;
const MONEY = /₹|\$|\brs\b|rupee|dollar|lakh|crore|रुप|రూపా|ரூபா|ರೂಪಾ|രൂപ|ଟଙ୍କା|টাকা|রুপি|રૂપિ|ਰੁਪ/i;
/** Asked for a price, did he name an amount that is nowhere in what they brought? */
export function madeUp(asked: string, reply: string, own: string): boolean {
  if (!COST.test(asked)) return false;
  const digits = (reply.match(/\p{Nd}[\p{Nd},.]*/gu) ?? []).map((x) => x.replace(/[,.]/g, ""));
  return digits.length ? !digits.every((d) => own.replace(/(?<=\p{Nd}),(?=\p{Nd})/gu, "").includes(d)) : MONEY.test(reply) && !MONEY.test(own);
}
