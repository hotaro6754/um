import { listen, review, tellBack } from "@/lib/bun";
import { isLang } from "@/lib/languages";
import { BadInput, route, text } from "@/lib/route";
import { HEARD } from "@/lib/topic";
import type { Part } from "@/lib/types";
import { warm } from "@/lib/voices";

export const maxDuration = 60;
const MOST = 4;

/** Bun listens to the whole conversation every time. He asks about the biggest hole, then tells it all back, then says how to tell it better. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!isLang(b.lang)) throw new BadInput("Pick a language first.");
  if (!Array.isArray(b.turns) || !b.turns.length || b.turns.length > 24) throw new BadInput("Start again from the top.");
  const turns: { who: "you" | "bun"; text: string }[] = b.turns.map((t: { who?: string; text?: unknown }) => ({ who: t?.who === "bun" ? "bun" : "you", text: text(t?.text, HEARD + 100, "answer") }));
  const not = (Array.isArray(b.not) ? b.not : []).slice(0, 6).map((w: unknown) => String(w).slice(0, 40));
  const left = Array.isArray(b.left) ? b.left.slice(0, 7).map((w: unknown) => String(w).slice(0, 80)) : undefined;
  const had: Part[] = (Array.isArray(b.had) ? b.had : []).slice(0, 7).filter((x: Partial<Part> | null) => typeof x?.idea === "string" && x.idea && ["clear", "thin", "lost"].includes(x.how as string)).map((x: Part) => ({ idea: x.idea.slice(0, 70), how: x.how, why: String(x.why ?? "").slice(0, 160) }));
  const title = typeof b.title === "string" ? b.title.slice(0, 80) : undefined;
  if (b.do === "review") return Response.json(await review({ lang: b.lang, title: title ?? "This topic", turns }));
  // He may not need to ask anything, so he gets both ready at once when the questions are nearly used up.
  const asks = turns.filter((t) => t.who === "bun").length, enough = b.do === "back" || asks >= MOST;
  const early = enough || asks >= 2 ? tellBack({ lang: b.lang, turns, not }) : null;
  early?.catch(() => {});
  const r = await listen({ lang: b.lang, title, turns, not, left, had, most: b.do === "back" ? 0 : MOST });
  if (r.ask) { if (!b.quiet) warm(`${r.got} ${r.ask}`.trim(), "bun", b.lang); return Response.json(r); }
  return Response.json({ ...r, lines: await (early ?? tellBack({ lang: b.lang, turns, not })) });
});
