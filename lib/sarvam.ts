import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { joinNumbers } from "./words.ts";

const BASE = "https://api.sarvam.ai";
const KEY = () => process.env.SARVAM_API_KEY || "proxy-injected";

export class SarvamError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The network a request came from, so every Sarvam call it causes is counted against that network. */
export const caller = new AsyncLocalStorage<string>();
export const NETWORK_CAP = "network cap";
export const DAILY_CAP = "daily cap";

let day = "";
let calls = 0;
const byNetwork = new Map<string, number>();
function spend() {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { [day, calls] = [d, 0]; byNetwork.clear(); }
  const cap = Number(process.env.DAILY_CALL_CAP || 3000);
  if (calls >= cap) throw new SarvamError(429, DAILY_CAP);
  // One network can use half of the day's calls, so nobody can empty it for everyone.
  const who = caller.getStore() ?? "local", used = byNetwork.get(who) ?? 0;
  if (used >= cap / 2) throw new SarvamError(429, NETWORK_CAP);
  byNetwork.set(who, used + 1);
  calls++;
}

async function call(path: string, init: RequestInit, timeout = 25_000): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    spend();
    const r = await fetch(BASE + path, {
      ...init,
      headers: { ...init.headers, "api-subscription-key": KEY() },
      signal: AbortSignal.timeout(timeout),
    });
    if (r.ok) return r.json();
    const body = (await r.text()).slice(0, 300);
    if ((r.status === 429 || r.status >= 500) && attempt < 2) {
      await new Promise((ok) => setTimeout(ok, 600 * 2 ** attempt));
      continue;
    }
    console.error("sarvam", path, r.status, body);
    throw new SarvamError(r.status, body);
  }
}

const post = (path: string, body: unknown, timeout?: number) =>
  call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, timeout);

export async function transcribe(file: Blob, languageCode: string, mode: "codemix" | "translit" = "codemix", words: string[] = []): Promise<string> {
  const f = new FormData();
  f.set("file", file, "take.wav");
  f.set("model", "saaras:v4");
  f.set("mode", mode);
  f.set("language_code", languageCode);
  // Names it should expect. This nudges the spelling, it never forces a word in.
  if (words.length) f.set("keyterms", JSON.stringify(words));
  const r = await call("/speech-to-text", { method: "POST", body: f });
  return joinNumbers(String(r.transcript ?? "").trim());
}

export type Sound = { model: "bulbul:v3" | "bulbul:v4-flash"; speaker: string; pace?: number; pitch?: number };
export async function speak(text: string, languageCode: string, sound: Sound): Promise<Buffer> {
  const r = await post("/text-to-speech", {
    text, language_code: languageCode, ...sound, output_audio_codec: "mp3", speech_sample_rate: 24000,
  });
  return Buffer.from(r.audios.join(""), "base64");
}

/** Slow, careful model with a fixed JSON shape. */
export async function structured<T>(prompt: string, name: string, schema: object, maxTokens = 3000, timeout?: number): Promise<T> {
  // Now and then the model's JSON is cut off or malformed. One more try fixes it.
  for (let last = false; ; last = true) {
    const r = await post("/v2/chat/completions", {
      model: "sarvam-105b",
      max_tokens: maxTokens,
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      messages: [{ role: "user", content: prompt }],
    }, timeout);
    try { return JSON.parse(r.choices?.[0]?.message?.content); } catch { if (last) throw new SarvamError(502, "bad answer"); }
  }
}

/** Quick model for one short spoken line. */
export async function quick(system: string, user: string): Promise<string> {
  const r = await post("/v2/chat/completions", {
    model: "sarvam-105b-conversations",
    max_tokens: 200,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  return String(r.choices?.[0]?.message?.content ?? "").trim();
}

/** Yes/no questions about a text, each answered with a probability. */
export async function judge(state: string, questions: Record<string, string>): Promise<Record<string, number>> {
  const r = await post("/v2/systemone", {
    model: "sarvam-prism",
    state,
    questions: Object.fromEntries(Object.entries(questions).map(([id, instructions]) => [id, { type: "noul", instructions }])),
  });
  return Object.fromEntries(Object.keys(questions).map((id) => [id, Number(r.answers?.[id]?.noul ?? 0)]));
}
