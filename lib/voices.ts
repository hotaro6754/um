import "server-only";
import { after } from "next/server";
import { isLang, lang as langOf } from "./languages.ts";
import { pieces } from "./pieces.ts";
import { speak } from "./sarvam.ts";

/** Um and Bun are recorded slowly, because the phone plays them faster to make them small. See lib/toon.ts. */
const VOICES = { bun: ["ishita", 0.82], professor: ["shubh", 1], um: ["aayan", 0.74] } as const;
export type Voice = keyof typeof VOICES;
const cache = new Map<string, Promise<Buffer>>();

export function voiceOf(line: string, who: unknown, lang?: unknown): Promise<Buffer> {
  const code = isLang(lang) ? langOf(lang).sarvam : "en-IN";
  const [voice, pace] = VOICES[who as Voice] ?? VOICES.bun;
  const key = [code, voice, line].join("|");
  let audio = cache.get(key);
  if (!audio) {
    audio = speak(line, code, voice, pace);
    audio.catch(() => cache.delete(key));
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(key, audio);
  }
  return audio;
}
/**
 * Start recording a line the moment it is written. The phone asks for the same pieces a little later.
 * after() keeps the server awake until they are done, because some hosts pause it once the reply is sent.
 */
export const warm = (text: string, who: Voice) => {
  const all = pieces(text).map((p) => voiceOf(p, who));
  after(Promise.allSettled(all));
};
