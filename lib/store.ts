import type { Chat, Report, State } from "./types.ts";

export const KEY = "um:v1";
export const EMPTY: State = { v: 1, profile: null, sessions: [], reports: [], chats: [], vivas: [] };

/** Things saved by an older version of the app still open. */
function mend(s: State): State {
  type Old = Report & { items?: { points: { en: string; from?: string; page?: number }[] }[] };
  return {
    ...EMPTY, ...s,
    chats: (s.chats ?? []).map((c: Chat) => ({ ...c, lang: c.lang ?? s.profile?.lang ?? "en", parts: c.parts ?? [] })),
    reports: (s.reports ?? []).map((r: Old) => ({
      id: r.id, createdAt: r.createdAt, title: r.title, pages: r.pages, field: r.field ?? "", ...(r.missed && { missed: r.missed }),
      ideas: r.ideas ?? (r.items ?? []).flatMap((i) => i.points.map((p) => ({ name: p.en, note: p.en, quote: p.from ?? "", page: p.page ?? 1 }))),
    })),
  };
}

/** What this tab last read or wrote. If something else is stored now, another tab wrote it. */
let mine: string | null = null;
export function load(): State {
  try {
    mine = localStorage.getItem(KEY);
    const s = JSON.parse(mine || "null");
    return s?.v === 1 ? mend(s) : EMPTY;
  } catch { return EMPTY; }
}
export function save(s: State) {
  try { const raw = JSON.stringify(s); localStorage.setItem(KEY, raw); mine = raw; } catch { /* private mode: the session still works */ }
}
/** What a change starts from. With two tabs open, the older copy in one of them must not wipe out what was said in the other. */
export function latest(held: State): State {
  try { const raw = localStorage.getItem(KEY); return raw === null || raw === mine ? held : load(); } catch { return held; }
}
