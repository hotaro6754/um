import { trim } from "@/lib/ground";
import { READING } from "@/lib/intime";
import { isLang, lang } from "@/lib/languages";
import { BadInput, route } from "@/lib/route";
import { embed, readScan } from "@/lib/sarvam";
import { chunk, pack } from "@/lib/shelf";
import { readDocument } from "@/lib/viva";

export const maxDuration = 120;

const KIND = new Set(["application/pdf", "image/jpeg", "image/png"]);

/**
 * Photos and scans arrive as files and come back as words, page by page.
 * Words arrive as pages and come back as ideas, plus the meaning of each piece, so the examiner can look things up.
 */
export const POST = route(async (req) => {
  if (req.headers.get("content-type")?.startsWith("multipart/")) {
    if (Number(req.headers.get("content-length") || 0) > 4_400_000) throw new BadInput("That scan is over 4 MB. Take photos of the pages instead.");
    const form = await req.formData(), file = form.get("file"), code = form.get("lang");
    if (!(file instanceof File) || !KIND.has(file.type)) throw new BadInput("I can read PDFs and photos.");
    const pages = await readScan(file, isLang(code) ? lang(code).sarvam : "en-IN");
    if (!pages.some((p) => p.trim())) throw new BadInput("I couldn't read any words there. Try a brighter, closer photo.");
    return Response.json({ pages });
  }
  const b = await req.json();
  if (!Array.isArray(b.pages) || b.pages.length > 200 || b.pages.some((p: unknown) => typeof p !== "string")) throw new BadInput("I couldn't read that file.");
  const pages = (b.pages as string[]).map((p) => p.slice(0, 12_000)), text = trim(pages);
  if (text.replace(/\s/g, "").length < 150) throw new BadInput("I found almost no words in that. Try another file, or take a clearer photo.");
  const chunks = chunk(pages).slice(0, 220);
  const [doc, ...vectors] = await Promise.all([
    readDocument(text, pages),
    ...Array.from({ length: Math.ceil(chunks.length / 32) }, (_, i) => embed(chunks.slice(i * 32, i * 32 + 32).map((c) => c.text), "page")),
  ]);
  if (!doc.ideas.length) throw new BadInput("I couldn't find anything to ask about. Try a fuller document.");
  return Response.json({ ...doc, shelf: { chunks, vectors: pack(vectors.flat()) } });
}, 60, READING - 3000);
