"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { hear, hush, speak, type Heard, type Voice } from "./client.ts";
import { cutAt, FRAME } from "./cut.ts";
import { ears } from "./ears.ts";
import { LAST, MAX_SECONDS, toWav, useMic, type Tape } from "./mic.ts";
import { pack } from "./pack.ts";
import { noise, thinking } from "./noise.ts";
import type { LangCode } from "./types.ts";

export type Phase = "idle" | "on" | "chewing" | "error";
const BARS = 19;
export const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Nobody opens the microphone for you until you have opened it yourself once. */
let friends = false;

export type Turn = {
  who: Voice;
  /** The language they chose. English mixed in, or only English, is heard just as well. */
  lang: LangCode;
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
type Early = { at: number; from: number; stop: AbortController; heard: Promise<Heard | null>; got?: Heard; thought?: boolean };
/** A finished piece of a long answer. It is sent off while they are still talking. */
type Piece = { wav: Blob; text?: Promise<string> };
/** A tail shorter than this is only the breath after the last word. */
const BREATH = 14;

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
  const kept = useRef<Tape | null>(null);
  const pieces = useRef<Piece[]>([]), from = useRef(0);
  const [busy, setBusy] = useState<"chewing" | "error" | null>(null);
  const [error, setError] = useState("");
  const [heard, setHeard] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const listen = useRef(ears());
  const early = useRef<Early | null>(null), tries = useRef(0);
  const ctl = useRef<{ stop: () => void; drop: () => void; sofar: () => Tape | null }>(null);
  const how = useRef(turn);
  useEffect(() => { how.current = turn; });

  /** They went on talking, so what was half sent only takes room on the line. */
  const forget = () => { early.current?.stop.abort(); early.current = null; };

  /** The words of the pieces before the last one. A piece that failed is sent again. */
  const before = useCallback(async () => {
    const { lang, words } = how.current;
    return (await Promise.all(pieces.current.map((p) => (p.text ??= hear(p.wav, lang, { words, quiet: true }).then((h) => h.text).catch((e) => { p.text = undefined; throw e; }))))).filter(Boolean);
  }, []);

  const finish = useCallback(() => { setBusy("chewing"); ctl.current?.stop(); }, []);

  const paint = useCallback((level: number, seconds: number) => {
    const el = box.current;
    if (!el) return;
    el.style.setProperty("--l", level.toFixed(3));
    const { spoke, silent, last } = listen.current.level(level, seconds);
    const { asks, words, lang, patience = asks ? 6 : 7, quick = 2.6, ahead } = how.current;
    setWaiting(silent > 2.2);
    if (seconds > 4) setHeard(spoke);
    // A pause: listen to what was said so far. At most six tries a turn.
    // Pauses inside a sentence average 0.5 to 0.8 seconds for second-language speakers (Huensch 2023), so many of these are thrown away.
    const tape = ctl.current?.sofar();
    if (tape) {
      const end = cutAt(tape.db, from.current);
      if (end !== null) {
        const p: Piece = { wav: pack(tape.parts.slice(from.current, end)) };
        pieces.current.push(p);
        from.current = end;
        forget();
        tries.current = 0;
        void before().catch(() => {}); // it is sent again at the end if this fails
      }
    }
    if (tape && silent > (asks ? 0.7 : 1) && early.current?.at !== last && tries.current < 6 && tape.parts.length - from.current > BREATH) {
      tries.current++;
      forget();
      const start = from.current, stop = new AbortController();
      const e: Early = { at: last, from: start, stop, heard: Promise.all([before(), last > start * FRAME ? hear(pack(tape.parts.slice(start)), lang, { words, asks, quiet: start > 0, stop: stop.signal }) : { text: "", done: false }])
        .then(([b, h]) => (e.got = { done: h.done, text: [...b, h.text].filter(Boolean).join(" ") })).catch(() => null) };
      early.current = e;
    }
    const e = early.current?.at === last && early.current.from === from.current ? early.current : null, sure = !!e?.got?.done;
    // Finished, or quiet for a while: start thinking now. If they go on talking, the thought is thrown away.
    if (e?.got && !e.thought && (sure || silent > 2)) { e.thought = true; ahead?.(e.got.text); }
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
    const t = el.querySelector("[data-clock]"), left = MAX_SECONDS - seconds;
    if (t) t.textContent = left > LAST ? clockOf(seconds) : `${Math.ceil(left)} seconds left`;
  }, [finish]);
  const mic = useMic({ level: paint, frame: (voice, db, s) => { listen.current.frame(voice, db, s); } });
  useEffect(() => { ctl.current = mic; });

  const hand = useCallback(async (tape: Tape) => {
    kept.current = tape;
    friends = true;
    const { who, lang, words } = how.current;
    box.current?.style.setProperty("--l", "0");
    noise("got", who);
    const rest = thinking(who);
    setWaiting(false);
    setBusy("chewing");
    try {
      // Nothing was said since the early listen, so it already has every word.
      const e = early.current, fresh = e && e.from === from.current && e.at === listen.current.state().last ? await e.heard : null;
      forget();
      let text = fresh?.text;
      if (text === undefined) {
        const tail = tape.parts.slice(from.current), alone = !pieces.current.length, silence = !alone && (tail.length <= BREATH || listen.current.state().last <= from.current * FRAME);
        // A piece that was sent while they talked may run out of time just after they stop. It gets one more try, counted from now.
        const [b, last] = await Promise.all([before().catch(before), silence ? "" : hear(pack(tail), lang, { words, quiet: !alone }).then((h) => h.text)]);
        text = [...b, last].filter(Boolean).join(" ");
      }
      if (!text.trim()) throw new Error("I couldn't hear that. Come a little closer and try again.");
      await run(toWav(tape.parts), text);
      kept.current = null;
      setBusy(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
      setBusy("error");
      noise("sad", who);
    } finally { rest(); }
  }, [run, before]);

  const since = useRef(0);
  const begin = () => {
    since.current = performance.now();
    hush();
    noise("ready", how.current.who);
    setBusy(null);
    setHeard(true);
    setWaiting(false);
    listen.current = ears();
    forget();
    pieces.current = [];
    from.current = 0;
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
    /** The microphone can open by itself just before a tap lands. That tap meant "start". */
    tap: () => { if (mic.state !== "on") begin(); else if (performance.now() - since.current > 700) finish(); },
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
