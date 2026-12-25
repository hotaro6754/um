import { isLang, lang } from "@/lib/languages";
import { BadInput, pointList, route } from "@/lib/route";
import { structured } from "@/lib/sarvam";

const schema = {
  type: "object", additionalProperties: false, required: ["lines"],
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["id", "en", "own"],
        properties: { id: { type: "string" }, en: { type: "string" }, own: { type: "string" } },
      },
    },
  },
};

/** One easy spoken English line for each point that got stuck. */
export const POST = route(async (req) => {
  const b = await req.json();
  if (!isLang(b.lang)) throw new BadInput("Pick a language first.");
  const points = pointList(b.points);
  const l = lang(b.lang);
  const out = await structured<{ lines: { id: string; en: string; own: string }[] }>(
    `A student knows these ideas but could not say them in English. For each id write:
- "en": one line they can say aloud, at most 10 words, everyday words, simple grammar, keeping technical words like "database".
- "own": the same meaning in everyday spoken ${l.english} (spelled in English letters, English technical words are fine).
Do not add new facts.

${points.map((p) => `${p.id}: ${p.en}${p.own ? ` (their words: ${p.own})` : ""}`).join("\n")}`, "lines", schema);
  // The model sometimes returns a blank line. The point itself is already a simple sentence.
  const by = new Map(out.lines.map((x) => [x.id, x]));
  return Response.json({
    lines: Object.fromEntries(points.map((p) => [p.id, {
      en: (by.get(p.id)?.en.trim() || p.en).slice(0, 160), own: (by.get(p.id)?.own.trim() || p.own).slice(0, 200),
    }])),
  });
});
