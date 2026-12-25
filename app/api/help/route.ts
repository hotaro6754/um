import { isLang, lang, style } from "@/lib/languages";
import { BadInput, pointList, route } from "@/lib/route";
import { many, must, structured } from "@/lib/sarvam";
import type { Line, Word } from "@/lib/types";

const obj = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const words = many(obj({ own: must(2), en: must(2) }));
const NATIVE = /[\u0900-\u0D7F]/;
const tidy = (l: Word[], from: string) => l.map((w) => ({ own: w.own.trim().slice(0, 40), en: w.en.trim().slice(0, 40) }))
  .filter((w, i, all) => w.en && !NATIVE.test(w.en) && NATIVE.test(w.own) && !/[a-z]/i.test(w.own) && from.includes(w.own) && all.findIndex((x) => x.own === w.own) === i);

/** What to say where they got stuck: one easy line for each idea, and the English for the words that were in the way. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!isLang(b.lang)) throw new BadInput("Pick a language first.");
  const own = lang(b.lang).english;
  // They slipped into their own language in the English round. Give them just those words.
  if (typeof b.mixed === "string") {
    const mixed = b.mixed.slice(0, 3000);
    const out = await structured<{ words: Word[] }>(
      `A student is practising in English only, but some ${own} words slipped in. List the ${own} words or short phrases, at most 4, the most important first.
- own: copied exactly from what they said, in ${own} script, 1 to 3 words.
- en: the everyday English for it, 1 to 4 words, in the form that fits right there in their sentence: after "the yield" it is "goes down", not "to decrease".
Leave out names of people and places, and small words that carry no meaning.`, { "What the student said": mixed }, "words", obj({ words }), 700);
    return Response.json({ words: tidy(out.words, mixed).slice(0, 4) });
  }
  const points = pointList(b.points);
  const out = await structured<{ lines: (Line & { id: string; words: Word[] })[] }>(
    `A student knows these ideas but could not say them in English. For each id write:
- en: one line they can say aloud, at most 10 words, everyday words, simple grammar, keeping technical words like "database".
- own: the same meaning. ${style(b.lang)}
- words: the 1 to 3 words from "their words" that are in ${own} script and that carry the meaning, like the action or the thing. own: copied exactly from their words. en: the English for it, the same one you used in the line.
Do not add new facts.`, { "The ideas": points.map((p) => `${p.id}: ${p.en}${p.own ? ` (their words: ${p.own})` : ""}`).join("\n") }, "lines",
    obj({ lines: { type: "array", items: obj({ id: must(2), en: must(5), own: must(), words }) } }), 2200);
  // The model sometimes returns a blank line. The point itself is already a simple sentence.
  const by = new Map(out.lines.map((x) => [x.id, x]));
  return Response.json({
    lines: Object.fromEntries(points.map((p) => { const x = by.get(p.id); return [p.id, {
      en: (x?.en.trim() || p.en).slice(0, 160), own: (x?.own.trim() || p.own).slice(0, 200), words: tidy(x?.words ?? [], p.own).slice(0, 3),
    }]; })),
  });
});
