import { verdictOf } from "@/lib/logic";
import { pointList, route, text } from "@/lib/route";
import { judge } from "@/lib/sarvam";

/** Which points did this take get across? Grammar and accent never count. */
export const POST = route(async (req) => {
  const b = await req.json();
  const points = pointList(b.points);
  const question = text(b.question, 400, "question");
  const said = typeof b.text === "string" ? b.text.trim().slice(0, 2000) : "";
  if (said.split(/\s+/).length < 2)
    return Response.json({ verdicts: Object.fromEntries(points.map((p) => [p.id, "missing"])) });
  const p = await judge(`Question: ${question}\nStudent's spoken answer: ${said}`, Object.fromEntries(points.flatMap((x) => [
    [x.id, b.strict
      ? `Read as a reply to the question, does the student's answer give this idea, even if it is short, in broken grammar or another language: ${x.en}?`
      : `Does the student's answer state this idea, in any language or grammar: ${x.en}?`],
    ...(b.strict ? [[`${x.id}x`, `Does the student's answer directly contradict this fact, so that both cannot be true: ${x.en}?`]] : []),
  ])));
  return Response.json({
    verdicts: Object.fromEntries(points.map((x) => [x.id, verdictOf(p[x.id])])),
    clash: b.strict ? points.filter((x) => p[`${x.id}x`] > 0.9 && p[x.id] < 0.3).map((x) => x.id) : [],
  });
});
