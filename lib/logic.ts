import type { Session, Take, Verdict } from "./types.ts";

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

const ENGLISH_KINDS = new Set(["english", "retry", "professor", "retest"]); // "professor" is only in things saved before the viva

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

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function retestDue(s: Session, now = Date.now()): boolean {
  const first = takeOf(s, "english");
  return !!first && !takeOf(s, "retest") && startOfDay(now) > startOfDay(first.at);
}
