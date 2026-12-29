import type { Point, Session, Take, Verdict, Word } from "./types.ts";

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

/** The same word, or the same word spelled right: speech to text can write గుర్తుంచకుంటై and the model answers గుర్తుంచుకుంటాయి. */
function sameWord(a: string, b: string): boolean {
  const pairs = (w: string) => { const c = [...w.normalize("NFC")]; return new Set(c.slice(1).map((x, i) => c[i] + x)); };
  const x = pairs(a), y = pairs(b), both = [...x].filter((p) => y.has(p)).length;
  return a === b || (2 * both) / (x.size + y.size || 1) >= 0.6;
}

/** Keep only words the student really said in their own language, each once, with a plain English word next to it. */
export function theirWords(list: Word[], from: string): Word[] {
  const native = /[\u0900-\u0D7F]/, said = splitEnglish(from).slipped;
  return list.map((w) => ({ own: w.own.trim().slice(0, 40), en: w.en.trim().slice(0, 40) }))
    .filter((w, i, all) => w.en && !native.test(w.en) && native.test(w.own) && !/[a-z]/i.test(w.own)
      && (from.includes(w.own) || w.own.split(/\s+/).every((o) => said.some((x) => sameWord(o, x))))
      && all.findIndex((x) => x.own === w.own) === i);
}

const ENGLISH_KINDS = new Set(["english", "retry", "professor", "retest"]); // "professor" is only in things saved before the viva

/**
 * Told in English from the start, so nothing has to be said a second time. One slipped word of their own language still counts as mixed.
 * Stories from before this, that had their English round already, keep it.
 */
export const once = (s: Session): boolean => s.lang === "en" && !s.mixed && !s.takes.some((t) => ENGLISH_KINDS.has(t.kind) || /[\u0900-\u0D7F]/.test(t.text));

/** The next listener waits for the second telling, because that is where Um finds the ums. All in English already, or with Bun before: it is open. */
export const told2 = (s: Session, chat: boolean): boolean => chat || once(s) || !!takeOf(s, "english");

/** One list for a story, however often it is told: what was there stays as it is, and only new ideas join it. */
export function joined(had: Point[], more: Point[]): Point[] {
  const top = Math.max(0, ...had.map((p) => Number(p.id.slice(1)) || 0)), same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return [...had, ...more.filter((m) => !had.some((h) => same(h.en, m.en))).map((m, i) => ({ ...m, id: `p${top + i + 1}` }))].slice(0, 16);
}

/** Point ids said in English in any take so far. */
export function saidInEnglish(s: Session): Set<string> {
  if (once(s)) return new Set(s.points.map((p) => p.id));
  const out = new Set<string>();
  for (const t of s.takes)
    if (ENGLISH_KINDS.has(t.kind)) for (const [id, v] of Object.entries(t.verdicts)) if (v === "said") out.add(id);
  for (const r of s.recalls ?? []) if (r.said) out.add(r.id);
  return out;
}

/** What still comes out today. Yesterday's success can't hide what was forgotten when Um asked again. */
export function saidNow(s: Session): Set<string> {
  const i = s.takes.findLastIndex((t) => t.kind === "retest"); // only in things saved before Um asked for ums one by one
  const out = saidInEnglish(i < 0 ? s : { ...s, takes: s.takes.slice(i) });
  for (const p of s.points) {
    const last = s.recalls?.findLast((r) => r.id === p.id);
    if (last && !last.said && !s.takes.some((t) => t.at > last.at && t.kind !== "own" && t.verdicts[p.id] === "said")) out.delete(p.id);
  }
  return out;
}

export const takeOf = (s: Session, kind: Take["kind"]) => s.takes.findLast((t) => t.kind === kind);

/** Ideas the student got out in their own way. Everything Um heard counts, unless an older question found it missing. */
export function known(s: Session): string[] {
  const own = takeOf(s, "own");
  return s.points.filter((p) => (own?.verdicts[p.id] ?? "said") === "said").map((p) => p.id);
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
