import { route, text } from "@/lib/route";
import { voiceOf } from "@/lib/voices";

export const POST = route(async (req) => {
  const b = await req.json();
  const audio = await voiceOf(text(b.text, 400), b.voice, b.lang);
  return new Response(new Uint8Array(audio), { headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=86400" } });
});
