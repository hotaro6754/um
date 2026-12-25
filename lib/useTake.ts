"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { hear, hush, speak, type Heard, type Voice } from "./client.ts";
import { ears } from "./ears.ts";
import { MAX_SECONDS, useMic } from "./mic.ts";
import { noise, thinking } from "./noise.ts";
import type { LangCode } from "./types.ts";

export type Phase = "idle" | "on" | "chewing" | "error";
const BARS = 19;
/** Nobody opens the microphone for you until you have opened it yourself once. */
let friends = false;

export type Turn = {
  who: Voice;
  /** The language they will answer in. */
  lang: LangCode | "english";
  /** Names to listen out for. */
  words?: string[];
  /** The question being answered. With it, a finished answer gets a quick reply. Without it, they are telling a story and nobody hurries them. */
  asks?: string;
  /** Seconds of quiet before the turn ends anyway. */
  patience?: number;
  /** Seconds of quiet that are enough when the answer sounds finished. */
  quick?: number;
  /** Start thinking before the microphone closes. */
  ahead?: (text: string) => void;
};
type Early = { at: number; heard: Promise<Heard | null>; got?: Heard; thought?: boolean };

/**
 * One turn of a conversation. They talk, then listen, and notice when you have finished.
 * People who are stuck go quiet mid-thought, so they wait: first "is that all?", then they take it.
 * While it is quiet they already listen to what was said. If it sounds finished, they answer sooner.
 * If you start again, that guess is thrown away. A tap always works.
 */
export function useTake(run: (wav: Blob, text: string) => Promise<void>, turn: Turn) {
  const box = useRef<HTMLDivElement>(null);
  const history = useRef<number[]>(Array(BARS).fill(0));
  const clock = useRef(0);
  const kept = useRef<Blob | null>(null);
  const [busy, setBusy] = useState<"chewing" | "error" | null>(null);
  const [error, setError] = useState("");
  const [heard, setHeard] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const listen = useRef(ears());
  const early = useRef<Early | null>(null), tries = useRef(0);
  const ctl = useRef<{ stop: () => void; drop: () => void; sofar: () => Blob | null }>(null);
  const how = useRef(turn);
  useEffect(() => { how.current = turn; });

  const finish = useCallback(() => { setBusy("chewing"); ctl.current?.stop(); }, []);

  const paint = useCallback((level: number, seconds: number) => {
    const el = box.current;
    if (!el) return;
    el.style.setProperty("--l", level.toFixed(3));
    const { spoke, silent, last } = listen.current.level(level, seconds);
    const { asks, words, lang, patience = asks ? 3 : 4.5, quick = 1.7, ahead } = how.current;
    setWaiting(silent > patience * 0.45);
    if (seconds > 4) setHeard(spoke);
    // A pause: listen to what was said so far. At most four tries a turn.
    // Pauses inside a sentence average 0.5 to 0.8 seconds for second-language speakers (Huensch 2023), so many of these are thrown away.
    if (silent > (asks ? 0.55 : 1) && early.current?.at !== last && tries.current < 4) {
      const wav = ctl.current?.sofar();
      if (wav) {
        tries.current++;
        const e: Early = { at: last, heard: hear(wav, lang, { words, asks }).then((h) => (e.got = h)).catch(() => null) };
        early.current = e;
      }
    }
    const e = early.current?.at === last ? early.current : null, sure = !!e?.got?.done;
    // Finished, or quiet for a while: start thinking now. If they go on talking, the thought is thrown away.
    if (e?.got && !e.thought && (sure || silent > 1.8)) { e.thought = true; ahead?.(e.got.text); }
    // Set before the microphone closes, so there is no gap between listening and thinking.
    if (silent > (sure ? quick : patience) || seconds > MAX_SECONDS - 0.3) return finish();
    if (!spoke && seconds > 20) return ctl.current?.drop();
    if (seconds - clock.current < 0.09 && seconds > clock.current) return;
    clock.current = seconds;
    history.current = [...history.current.slice(1), level];
    el.querySelectorAll<HTMLElement>(".bars i").forEach((b, i, all) => {
      // newest in the middle, moving outwards
      const h = history.current[BARS - 1 - Math.round(Math.abs(i - (all.length - 1) / 2) * 2)] ?? 0;
      b.style.transform = `scaleY(${(0.1 + h * 0.9).toFixed(3)})`;
    });
    const t = el.querySelector("[data-clock]");
    if (t) t.textContent = `0:${String(Math.floor(seconds)).padStart(2, "0")}`;
  }, [finish]);
  const mic = useMic({ level: paint, frame: (voice, db, s) => { listen.current.frame(voice, db, s); } });
  useEffect(() => { ctl.current = mic; });

  const hand = useCallback(async (wav: Blob) => {
    kept.current = wav;
    friends = true;
    const { who, lang, words } = how.current;
    box.current?.style.setProperty("--l", "0");
    noise("got", who);
    const rest = thinking(who);
    setWaiting(false);
    setBusy("chewing");
    try {
      // Nothing was said since the early listen, so it already has every word.
      const e = early.current, fresh = e && e.at === listen.current.state().last ? await e.heard : null;
      early.current = null;
      await run(wav, (fresh ?? await hear(wav, lang, { words })).text);
      kept.current = null;
      setBusy(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
      setBusy("error");
      noise("sad", who);
    } finally { rest(); }
  }, [run]);

  const begin = () => {
    hush();
    noise("ready", how.current.who);
    setBusy(null);
    setHeard(true);
    setWaiting(false);
    listen.current = ears();
    early.current = null;
    tries.current = 0;
    clock.current = 0;
    history.current = Array(BARS).fill(0);
    void mic.start(hand, () => { setError("The microphone gave no sound. Try once more."); setBusy("error"); });
  };
  useEffect(() => hush, []);

  const blocked = mic.state === "blocked";
  const phase: Phase = mic.state === "on" ? "on" : busy ?? (blocked ? "error" : "idle");
  const now = useRef({ begin, phase });
  useEffect(() => { now.current = { begin, phase }; });

  /** They say something. If it is your turn after that, they start listening. */
  const say = useCallback(async (text: string, opt: { lang?: LangCode; then?: "listen" } = {}) => {
    const finished = await speak(text, { voice: how.current.who, lang: opt.lang });
    if (finished && opt.then === "listen" && friends && now.current.phase === "idle" && !document.hidden) now.current.begin();
  }, []);

  return {
    box, phase, heard, waiting, asking: mic.state === "asking", say,
    /** Goes on the screen, so whoever is there can react. */
    mood: { "data-turn": phase === "on" ? (waiting ? "waiting" : heard ? "on" : "bored") : phase },
    error: blocked ? "The microphone is off. Allow it for this page in your browser settings, then tap again." : error,
    tap: () => { if (mic.state === "on") finish(); else begin(); },
    again: kept.current && !blocked ? () => hand(kept.current!) : null,
  };
}

/** Say a line when it appears, once. The voice is fetched while they arrive. */
export function useLine(t: { say: ReturnType<typeof useTake>["say"] }, text: string | undefined | false, opt: Parameters<ReturnType<typeof useTake>["say"]>[1] = {}) {
  const { say } = t, how = JSON.stringify(opt);
  useEffect(() => {
    if (!text) return;
    const id = setTimeout(() => void say(text, JSON.parse(how)), 380);
    return () => clearTimeout(id);
  }, [text, how, say]);
}
