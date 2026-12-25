import { isLang } from "@/lib/languages";
import { verdictOf } from "@/lib/logic";
import { pointList, route, text } from "@/lib/route";
import { judge } from "@/lib/sarvam";
import { lettersIn, mixedIn } from "@/lib/slip";
import type { Word } from "@/lib/types";

/** Which ideas did this take get across? Grammar and accent never count. With a language, also: did words of it slip in, written in English letters? */
export const POST = route(async (req) => {
  const b = await req.json();
  const points = pointList(b.points);
  const question = text(b.question, 400, "question"), code = isLang(b.lang) && b.lang !== "en" ? b.lang : null;
  let said = typeof b.text === "string" ? b.text.trim().slice(0, 5000) : "", words: Word[] = [];
  const none = () => Response.json({ verdicts: Object.fromEntries(points.map((p) => [p.id, "missing"])), words });
  const ask = (more: Record<string, string> = {}) => judge(`Question: ${question}\nStudent's spoken answer: ${said}`, { ...Object.fromEntries(points.map((x) => [x.id, `Does the student's answer state this idea, in any language or grammar: ${x.en}?`])), ...more });
  if (said.split(/\s+/).length < 2) return none();
  let p = await ask(code ? { mixed: mixedIn(code) } : {});
  if (code && p.mixed >= 0.5) {
    // An idea is not out in English while the word that carries it is not.
    const found = await lettersIn(said, code).catch(() => ({ words: [], english: said }));
    if (found.words.length) {
      ({ words, english: said } = found);
      if (said.split(/\s+/).length < 2) return none();
      p = await ask();
    }
  }
  return Response.json({ verdicts: Object.fromEntries(points.map((x) => [x.id, verdictOf(p[x.id])])), words });
});
