import { isLang, style } from "@/lib/languages";
import { BadInput, route, text } from "@/lib/route";
import { ideas } from "@/lib/lines";
import { many, must, structured } from "@/lib/sarvam";
import { alike } from "@/lib/ground";
import { leaked, opener } from "@/lib/words";

const schema = {
  type: "object", additionalProperties: false, required: ["title", "field", "points", "ask"],
  properties: {
    title: must(), field: must(), ask: must(8),
    points: many({ type: "object", additionalProperties: false, required: ["own", "en"], properties: { own: must(), en: must() } }),
  },
};
const OURS = /\b(?:speech|recognition|quietly|freely|misheard|tidied|microphone|restarts)\b/i;
type Out = { title: string; field: string; ask: string; points: { own: string; en: string }[] };
const tidy = (o: Out): Out => {
  const seen = new Set<string>();
  return { ...o, points: o.points.filter((p) => {
    const k = p.en.toLowerCase().replace(/[^a-z0-9]/g, "");
    return k && !opener(p.en) && p.own.trim() && !seen.has(k) && seen.add(k);
  }) };
};

/** Um listens to anything, in any order, and hands back the ideas that were in it. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!isLang(b.lang)) throw new BadInput("Pick a language first.");
  const said = text(b.text, 9000, "answer");
  const rules = `A student talked freely about something they know. It can be any subject, a project, a chapter, a hobby or an experience. Their words come from speech recognition, so quietly fix a word that was clearly misheard.
List the separate ideas they gave, at most 8, in the order that tells it best. Never list the same idea twice, join ideas that overlap. Leave out "um", restarts, small talk, trying out the microphone and saying what they are going to talk about. Add nothing they did not say.
For each idea:
- own: the idea the way they would say it, tidied, 4 to 14 words. ${style(b.lang)}
- en: the same idea as one short, simple spoken English sentence.
title: the main subject itself in 1 to 4 plain English words, like a chapter heading: "Photosynthesis", "Bus tracking app". Never "their", never the person or the place. field: the subject it belongs to, like biology, history or computer science.
ask: the one part you would most like to hear more about, as a short friendly question of at most 14 words about something they only touched. Never call them brother, sister, sir or madam. ${style(b.lang)}`;
  const ask = () => structured<Out>(rules, { "What the student said": said }, "points", schema, 2500);
  let out = tidy(await ask());
  // The model sometimes stops early. If it found far less than was said, ask once more and keep the fuller one.
  const sentences = said.split(/[.?!।]+/).filter((x) => x.trim().split(/\s+/).length > 2).length;
  if (out.points.length < Math.min(6, sentences) * 0.7) {
    const again = tidy(await ask());
    if (again.points.length > out.points.length) out = again;
  }
  // An English line for another language can hold any plain word. But one of these came from us, unless it is there twice.
  if (b.lang !== "en" && out.points.some((p) => OURS.test(p.en) && !OURS.test(said))) { const again = tidy(await ask()); if (again.points.length >= out.points.length) out = again; }
  // A word of ours in a line of theirs: then their own sentence stands there instead. Other instructions only gave other words.
  const spoken = said.split(/(?<=[.?!।])\s+/), theirs = (x: string) => spoken.map((s) => ({ s, n: alike(s, x) })).sort((a, z) => z.n - a.n)[0].s.trim();
  const list = out.points.slice(0, 8).map((p, i) => {
    const own = leaked(p.own, said, rules).length ? theirs(p.own) : p.own, en = b.lang === "en" && leaked(p.en, said, rules).length ? theirs(p.en) : p.en;
    return { id: `p${i + 1}`, own: own.slice(0, 200), en: en.slice(0, 220) };
  }).filter((x, i, all) => !all.slice(0, i).some((y) => y.en === x.en));
  if (!list.length) return Response.json({ title: "", points: [] });
  return Response.json({ title: out.title.slice(0, 60), field: out.field.slice(0, 40), ...(await ideas(said, list, out.ask.trim().slice(0, 200))) });
});
