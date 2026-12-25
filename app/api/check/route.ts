import { verdictOf } from "@/lib/logic";
import { pointList, route, text } from "@/lib/route";
import { judge } from "@/lib/sarvam";

/** Which ideas did this take get across? Grammar and accent never count. */
export const POST = route(async (req) => {
  const b = await req.json();
  const points = pointList(b.points);
  const question = text(b.question, 400, "question");
  const said = typeof b.text === "string" ? b.text.trim().slice(0, 5000) : "";
  if (said.split(/\s+/).length < 2)
    return Response.json({ verdicts: Object.fromEntries(points.map((p) => [p.id, "missing"])) });
  const p = await judge(`Question: ${question}\nStudent's spoken answer: ${said}`, Object.fromEntries(points.map((x) => [x.id, `Does the student's answer state this idea, in any language or grammar: ${x.en}?`])));
  return Response.json({ verdicts: Object.fromEntries(points.map((x) => [x.id, verdictOf(p[x.id])])) });
});
