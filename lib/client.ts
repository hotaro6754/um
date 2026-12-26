"use client";
import type { Chat, LangCode, Report, Shelf, State } from "./types.ts";
import { isQuiet, wakeNoise } from "./noise.ts";
import { loadEars, toWav } from "./mic.ts";
import { soften } from "./soft.ts";
import { pieces } from "./pieces.ts";

const KEY = "um:v1";
export const EMPTY: State = { v: 1, profile: null, sessions: [], reports: [], chats: [], vivas: [] };

/** Things saved by an older version of the app still open. */
function mend(s: State): State {
  type Old = Report & { items?: { points: { en: string; from?: string; page?: number }[] }[] };
  return {
    ...EMPTY, ...s,
    chats: (s.chats ?? []).map((c: Chat) => ({ ...c, lang: c.lang ?? s.profile?.lang ?? "en", parts: c.parts ?? [] })),
    reports: (s.reports ?? []).map((r: Old) => ({
      id: r.id, createdAt: r.createdAt, title: r.title, pages: r.pages, field: r.field ?? "", ...(r.missed && { missed: r.missed }),
      ideas: r.ideas ?? (r.items ?? []).flatMap((i) => i.points.map((p) => ({ name: p.en, note: p.en, quote: p.from ?? "", page: p.page ?? 1 }))),
    })),
  };
}

export function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s?.v === 1 ? mend(s) : EMPTY;
  } catch { return EMPTY; }
}
export function save(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: the session still works */ }
}

async function read<T>(r: Response): Promise<T> {
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "That didn't work. Try again.");
  return j;
}
const net = async (path: string, init: RequestInit) => {
  try { return await fetch(path, init); } catch { throw new Error("You're offline. Your recording is still here."); }
};
export const post = async <T,>(path: string, body: unknown) =>
  read<T>(await net(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
export const send = async <T,>(path: string, form: FormData) => read<T>(await net(path, { method: "POST", body: form }));

export type Heard = { text: string; /** Sounds like a finished answer. */ done: boolean };
export async function hear(wav: Blob, language: LangCode, opt: { words?: string[]; asks?: string; /** A piece of a longer answer may be empty. */ quiet?: boolean } = {}): Promise<Heard> {
  const f = new FormData();
  f.set("audio", wav, "take.wav");
  f.set("lang", language);
  if (opt.words?.length) f.set("words", JSON.stringify(opt.words));
  if (opt.asks) f.set("asks", opt.asks.slice(0, 400));
  const r = await send<Heard>("/api/transcribe", f);
  if (!r.text.trim() && !opt.quiet) throw new Error("I couldn't hear that. Come a little closer and try again.");
  return r;
}

/* One voice for the whole app: whoever is talking, the last one stops. */
let voice: HTMLAudioElement | null = null, over: ((finished: boolean) => void) | null = null, turn = 0, raf = 0;
const HUSH = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
const mouth = (open: number) => document.documentElement.style.setProperty("--v", open.toFixed(2));
const end = (finished: boolean) => {
  cancelAnimationFrame(raf);
  delete document.documentElement.dataset.speaking;
  mouth(0);
  const f = over; over = null; f?.(finished);
};
export const hush = () => { turn++; voice?.pause(); if (typeof document !== "undefined") end(false); };

/** Phones only let a page speak after a touch, so the first touch unlocks the voice. */
export function wake() {
  wakeNoise();
  loadEars();
  if (voice) return;
  voice = new Audio(HUSH);
  void voice.play().catch(() => {});
}

/** How open the mouth is, 25 times a second. */
function shape(pcm: Float32Array, rate: number): number[] {
  const out: number[] = [], step = Math.round(rate / 25);
  for (let i = 0; i < pcm.length; i += step) { let sum = 0; for (let k = i; k < Math.min(i + step, pcm.length); k++) sum += pcm[k] * pcm[k]; out.push(Math.sqrt(sum / step)); }
  const top = Math.max(...out, 0.01);
  return out.map((v) => Math.min(1, (v / top) * 1.35));
}

export type Voice = "bun" | "professor" | "um";
type Clip = { blob: Blob; open: number[] | null };
const clips = new Map<string, Promise<Clip>>();
/** Fetch one sentence. The same sentence is only fetched once. */
function clip(text: string, voice: Voice, lang?: LangCode): Promise<Clip> {
  const key = [voice, lang, text].join("|");
  let c = clips.get(key);
  if (!c) {
    c = (async () => {
      const r = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, voice, lang }) });
      if (!r.ok) throw 0;
      const blob = await r.blob(), rate = 24000;
      try {
        const pcm = soften((await new OfflineAudioContext(1, 1, rate).decodeAudioData(await blob.arrayBuffer())).getChannelData(0), rate);
        return { blob: toWav([pcm], rate), open: shape(pcm, rate) };
      } catch { return { blob, open: null }; }
    })();
    c.catch(() => clips.delete(key));
    if (clips.size > 60) clips.delete(clips.keys().next().value!);
    clips.set(key, c);
  }
  return c;
}
/** Get a line ready before it is needed. */
export const prepare = (text: string, voice: Voice, lang?: LangCode) => { if (!isQuiet()) for (const p of pieces(text)) void clip(p, voice, lang).catch(() => {}); };

/**
 * Say it out loud with the mouth moving. Resolves true when they finish, false if they were cut off.
 * With no sound or no network the mouth still moves for as long as it takes to read the words.
 */
export function speak(text: string, { voice: who = "bun", lang }: { lang?: LangCode; voice?: Voice } = {}): Promise<boolean> {
  hush();
  const me = turn;
  return new Promise((done) => {
    over = done;
    const flap = (words: string) => new Promise<void>((ok) => {
      const t0 = performance.now(), len = Math.min(7000, 700 + words.length * 52);
      document.documentElement.dataset.speaking = "voice";
      const step = () => {
        if (me !== turn) return;
        const t = performance.now() - t0;
        if (t > len) return ok();
        mouth(Math.abs(Math.sin(t / 70) * Math.sin(t / 190)));
        raf = requestAnimationFrame(step);
      };
      step();
    });
    const play = ({ blob, open }: Clip) => new Promise<void>((ok, no) => {
      const a = (voice ??= new Audio());
      const url = URL.createObjectURL(blob);
      a.src = url;
      a.onended = () => { URL.revokeObjectURL(url); cancelAnimationFrame(raf); mouth(0); ok(); };
      a.onerror = () => no(new Error("sound"));
      a.play().then(() => {
        if (me !== turn) return;
        document.documentElement.dataset.speaking = "voice";
        const step = () => {
          if (me !== turn) return;
          mouth(open ? open[Math.floor(a.currentTime * 25)] ?? 0 : Math.abs(Math.sin(a.currentTime * 13)));
          if (!a.ended) raf = requestAnimationFrame(step);
        };
        step();
      }, no);
    });
    void (async () => {
      const parts = pieces(text);
      prepare(text, who, lang);
      for (const [i, p] of parts.entries()) {
        if (me !== turn) return;
        if (isQuiet()) { await flap(parts.slice(i).join(" ")); break; }
        try {
          const c = await clip(p, who, lang);
          if (me !== turn) return;
          await play(c);
        } catch { if (me !== turn) return; await flap(parts.slice(i).join(" ")); break; }
      }
      if (me === turn) end(true);
    })();
  });
}

/** Play a recording kept on this phone. */
export async function replay(id: string) {
  hush();
  const wav = await findAudio(id);
  if (!wav) return false;
  const a = (voice ??= new Audio());
  a.src = URL.createObjectURL(wav);
  a.onended = () => URL.revokeObjectURL(a.src);
  await a.play().catch(() => {});
  return true;
}

/** Their best telling of each explanation, and the text of each document. Recordings never leave the phone except to be turned into words. */
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("um", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("audio");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const store = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const d = await db();
  return new Promise<T>((ok, no) => { const r = fn(d.transaction("audio", mode).objectStore("audio")); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
};
export const keepAudio = (id: string, wav: Blob) => store("readwrite", (s) => s.put(wav, id)).catch(() => {});
export const findAudio = (id: string) => store<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined);

export const keepShelf = (id: string, shelf: Shelf) => store("readwrite", (s) => s.put(shelf, `shelf:${id}`)).catch(() => {});
export const findShelf = (id?: string) => (id ? store<Shelf | undefined>("readonly", (s) => s.get(`shelf:${id}`)).catch(() => undefined) : Promise.resolve(undefined));

/** Everything this app keeps on the phone. */
export const forget = async () => { localStorage.removeItem(KEY); await store("readwrite", (s) => s.clear()).catch(() => {}); };
