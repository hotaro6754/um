import "server-only";
import { after } from "next/server";
import { isLang, lang as langOf } from "./languages.ts";
import { pieces } from "./pieces.ts";
import { speak, type Sound } from "./sarvam.ts";

/** Chosen by ear, from several tries of each. The phone then evens them out, see lib/soft.ts. */
const VOICES = {
  um: { model: "bulbul:v4-flash", speaker: "sunny_en_social", pace: 1.1, pitch: 0.5 },
  bun: { model: "bulbul:v4-flash", speaker: "ishita_en_stories", pace: 1.05, pitch: 0.3 },
  professor: { model: "bulbul:v4-flash", speaker: "shubh_en_narration", pace: 1.1, pitch: -0.1 },
} satisfies Record<string, Sound>;
export type Voice = keyof typeof VOICES;
const cache = new Map<string, Promise<Buffer>>();

export function voiceOf(line: string, who: unknown, lang?: unknown): Promise<Buffer> {
  const code = isLang(lang) ? langOf(lang).sarvam : "en-IN";
  const sound = VOICES[who as Voice] ?? VOICES.bun;
  const key = [code, sound.speaker, line].join("|");
  let audio = cache.get(key);
  if (!audio) {
    audio = speak(line, code, sound);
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
export const warm = (text: string, who: Voice, lang?: unknown) => {
  const all = pieces(text).map((p) => voiceOf(p, who, lang));
  after(Promise.allSettled(all));
};
