import { isLang } from "@/lib/languages";
import { BadInput, route, text } from "@/lib/route";
import { embed } from "@/lib/sarvam";
import { nearest } from "@/lib/shelf";
import type { Act, Claim, Depth, Shelf, Topic, Turn } from "@/lib/types";
import { finish, next, open, type Page } from "@/lib/viva";

export const maxDuration = 90;

const ACTS = new Set(["open", "probe", "challenge", "transfer", "clarify", "advance", "revisit"]);
const cut = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");

const depthOf = (x: unknown) => Math.max(0, Math.min(4, Math.round(Number(x) || 0))) as Depth;

const turnsOf = (x: unknown): Turn[] => {
  if (!Array.isArray(x) || !x.length || x.length > 16) throw new BadInput("Start the viva again.");
  return x.map((t) => ({
    act: (ACTS.has(t?.act) ? t.act : "probe") as Act, topic: cut(t?.topic, 60) || "The topic", question: text(t?.question, 400, "question"), basis: "said",
    ...(typeof t?.answer === "string" && { answer: cut(t.answer, 4000) }),
    ...(typeof t?.depth === "number" && { depth: depthOf(t.depth) }),
    ...(typeof t?.again?.said === "string" && { again: { said: cut(t.again.said, 200), why: cut(t.again.why, 240) } }),
    ...(typeof t?.righted === "boolean" && { righted: t.righted }),
    ...(Array.isArray(t?.claims) && { claims: t.claims.slice(0, 10).map((c: Claim) => ({ said: cut(c?.said, 200), ok: c?.ok === "wrong" || c?.ok === "right" ? c.ok : "unsure", why: cut(c?.why, 240), ...(c?.doubt === true && { doubt: true as const }) })) }),
  }));
};
const mapOf = (x: unknown): Topic[] => (Array.isArray(x) ? x : []).slice(0, 14).map((t) => ({ name: cut(t?.name, 60), depth: depthOf(t?.depth) })).filter((t) => t.name);

/** The parts of their document that fit what they just said. The document stays on the phone and comes along only for this. */
async function pagesFor(shelf: Partial<Shelf> | undefined, said: string): Promise<Page[]> {
  if (!Array.isArray(shelf?.chunks) || !shelf.chunks.length || typeof shelf.vectors !== "string" || shelf.chunks.length > 400) return [];
  const chunks = shelf.chunks.map((c) => ({ page: Number(c?.page) || 1, text: cut(c?.text, 3000) }));
  try { return nearest({ chunks, vectors: shelf.vectors }, (await embed([said], "answer"))[0]); } catch { return []; }
}

/** The viva. "open" reads everything they said before asking anything, "next" is one step, "end" says what they showed. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!isLang(b.lang)) throw new BadInput("Pick a language first.");
  const told = cut(b.told, 20_000);
  if (b.do === "open") {
    if (told.split(/\s+/).length < 6) throw new BadInput("Tell me a little more, so I have something to ask about.");
    return Response.json(await open({ lang: b.lang, told }));
  }
  const turns = turnsOf(b.turns), last = turns.at(-1)!;
  const said = b.do === "end" ? turns.map((t) => t.answer ?? "").join(" ").slice(-3000) : `${last.question} ${last.answer ?? ""}`;
  const c = {
    lang: b.lang, title: cut(b.title, 80) || "This topic", field: cut(b.field, 60), told, map: mapOf(b.map), turns,
    most: Math.max(2, Math.min(16, Number(b.most) || 6)), pages: await pagesFor(b.shelf, said),
  };
  if (b.do === "end") {
    if (!turns.some((t) => t.answer)) throw new BadInput("Answer one question first.");
    return Response.json(await finish(c));
  }
  return Response.json(await next(c));
});
