import { check, listen, review, tellBack } from "@/lib/bun";
import { isLang } from "@/lib/languages";
import { BadInput, route, text } from "@/lib/route";
import { HEARD } from "@/lib/topic";
import type { Doubt, Part, Slip } from "@/lib/types";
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
  const had: Part[] = (Array.isArray(b.had) ? b.had : []).slice(0, 7).filter((x: Partial<Part> | null) => typeof x?.idea === "string" && x.idea && ["clear", "thin", "lost", "wrong"].includes(x.how as string)).map((x: Part) => ({ idea: x.idea.slice(0, 70), how: x.how, why: String(x.why ?? "").slice(0, 160), ...(x.off === true && { off: true as const }) }));
  const title = typeof b.title === "string" ? b.title.slice(0, 80) : undefined;
  const s = (x: unknown, n: number) => (typeof x === "string" ? x.slice(0, n) : "");
  const slips: Slip[] = (Array.isArray(b.slips) ? b.slips : []).slice(0, 8).filter((x: Partial<Slip> | null) => x?.said && x.wrong && x.fact).map((x: Slip) => ({ said: s(x.said, 200), wrong: s(x.wrong, 240), fact: s(x.fact, 260), name: s(x.name, 70), told: Number(x.told) || 0, ...(x.fixed === true && { fixed: true }), ...(x.idea && { idea: s(x.idea, 70) }) }));
  const old: Doubt[] = (Array.isArray(b.unsure) ? b.unsure : []).slice(0, 5).filter((x: Partial<Doubt> | null) => x?.said && x.means).map((x: Doubt) => ({ said: s(x.said, 200), means: s(x.means, 240), ok: x.ok === "right" || x.ok === "wrong" ? x.ok : "unsure", ...(x.asked === true && { asked: true as const }), ...(x.part === true && { part: true as const }) }));
  // Is it true? This runs next to everything else. A last telling stands alone, but what they put right before still counts.
  const facts = b.do === "review" && !b.fresh ? null : check({ lang: b.lang, title, turns, slips, not, doubts: b.fresh ? [] : [...old, ...(Array.isArray(b.unsure) ? [] : had.filter((x) => x.off).map((x): Doubt => ({ said: x.idea, means: x.idea, ok: "wrong", part: true })))], again: b.fresh === true });
  facts?.catch(() => {}); // the turn itself reports it
  if (b.do === "review") { const f = facts ? await facts : { slips, unsure: old }; return Response.json(await review({ lang: b.lang, title: title ?? "This topic", turns, slips: f.slips, had: b.fresh ? [] : had, unsure: f.unsure })); }
  // He may not need to ask anything, so he gets both ready at once when the questions are nearly used up.
  const asks = turns.filter((t) => t.who === "bun").length, enough = b.do === "back" || asks >= MOST;
  const early = enough || asks >= 2 ? facts!.then((f) => tellBack({ lang: b.lang, title, turns, not, slips: f.slips, unsure: f.unsure })) : null;
  early?.catch(() => {});
  const r = await listen({ lang: b.lang, title, turns, not, left, had, most: b.do === "back" ? 0 : MOST, slips, facts: facts! });
  if (r.ask) { if (!b.quiet) warm(`${r.got} ${r.ask}`.trim(), "bun", b.lang); return Response.json(r); }
  return Response.json({ ...r, ...(await (early ?? tellBack({ lang: b.lang, title, turns, not, slips: r.slips, unsure: r.unsure }))) });
});
