import { isLang, lang } from "@/lib/languages";
import { BadInput, route } from "@/lib/route";
import { judge, transcribe } from "@/lib/sarvam";
import { hanging } from "@/lib/words";

const names = (x: unknown): string[] => {
  try {
    const l = JSON.parse(String(x ?? "[]"));
    return Array.isArray(l) ? [...new Set(l.filter((w): w is string => typeof w === "string" && /^[\w .+#-]{2,40}$/.test(w)))].slice(0, 50) : [];
  } catch { return []; }
};

/** Speech to words. If we know what they were asked, also: does it sound like they have finished? */
export const POST = route(async (req) => {
  if (Number(req.headers.get("content-length") || 0) > 2_000_000) throw new BadInput("That recording is too long.");
  const form = await req.formData();
  const file = form.get("audio");
  const code = form.get("lang");
  if (!(file instanceof Blob) || file.size < 2000 || file.size > 2_000_000) throw new BadInput("We didn't get a recording.");
  const language = code === "english" ? "unknown" : isLang(code) ? lang(code).sarvam : null;
  if (!language) throw new BadInput("Pick a language first.");
  const text = await transcribe(file, language, code === "english" ? "codemix" : "translit", names(form.get("words")));
  const asks = String(form.get("asks") ?? "").slice(0, 400);
  if (!asks || !text || hanging(text)) return Response.json({ text, done: false });
  // A guess that only changes how long we wait, so a failure here must not lose the words.
  const p = await judge(`A student was asked aloud: ${asks}\nThe student has said this so far, then went quiet: ${text}`, {
    done: "Has the student finished their answer, instead of stopping in the middle of a sentence or an idea?",
  }).catch(() => ({ done: 0 }));
  return Response.json({ text, done: p.done >= 0.85 });
});
