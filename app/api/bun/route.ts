import { draft, look, nameOf, nextGap, question, tellBack } from "@/lib/bun";
import { BadInput, route, text } from "@/lib/route";
import { warm } from "@/lib/voices";
import type { Gap } from "@/lib/types";

const GAPS = new Set(["what", "word", "reason", "matters", "example"]);
const MOST = 3;

/** Bun listens. He asks about the biggest hole, up to three times, then tells it back. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!Array.isArray(b.turns) || b.turns.length > 16) throw new BadInput("Start again from the top.");
  const turns: { who: "you" | "bun"; text: string }[] = b.turns.map((t: { who?: string; text?: unknown }) => ({ who: t?.who === "bun" ? "bun" : "you", text: text(t?.text, 2000, "answer") }));
  const said = turns.filter((t) => t.who === "you").map((t) => t.text).join(" ").slice(-6000);
  if (!said) throw new BadInput("I didn't hear anything yet.");
  if (b.do === "look") return Response.json({ moves: await look(said) });
  const asked: { gap: Gap; word?: string }[] = (Array.isArray(b.asked) ? b.asked : []).filter((a: { gap?: string }) => GAPS.has(a?.gap ?? "")).slice(0, 6);
  const not = (Array.isArray(b.not) ? b.not : []).slice(0, 6).map((w: unknown) => String(w).slice(0, 40).toLowerCase());
  const asking = b.do !== "back" && asked.length < MOST;
  const drafted = asking ? draft(turns.map((t) => `${t.who === "you" ? "Friend" : "Bun"}: ${t.text}`).join("\n"), said) : null;
  if (!b.quiet) drafted?.then((d) => d.got && warm(d.got, "bun"), () => {});
  drafted?.catch(() => {}); // he may not need it
  const [found, title] = await Promise.all([look(said), b.name ? nameOf(said) : undefined]);
  const moves = { ...found, words: found.words.filter((w) => !not.includes(w.toLowerCase())) };
  const gap = asking ? nextGap(moves, asked) : null;
  if (!gap) return Response.json({ moves, title, lines: moves.what || moves.reason || moves.example ? await tellBack(said, [...moves.words, ...not]) : [] });
  if (gap.gap !== "reason" && !b.quiet) warm(question(gap, ""), "bun");
  const { got, why } = await drafted!;
  // He cannot say back a word he is lost on, or one they told him was not theirs.
  const lost = [...moves.words, ...not].map((w: string) => w.toLowerCase());
  return Response.json({ moves, title, ...gap, got: lost.some((w) => got.toLowerCase().includes(w)) ? "" : got, ask: question(gap, why) });
});
