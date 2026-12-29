"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loud } from "./ears.ts";
import { twice } from "./intime.ts";
import { TAP } from "./tap.ts";
import { vad, type Vad } from "./vad.ts";

/** One answer. The speech service takes 30 seconds at a time, so lib/cut.ts cuts it at a pause, and the pieces are sent while they talk. */
export const MAX_SECONDS = 180;
/** From here on the clock counts down, so nobody is cut off without knowing. */
export const LAST = 20;
const RATE = 16000;

export type MicState = "idle" | "asking" | "on" | "blocked";

/* What the microphone needs from the server. Both are fetched when the app opens, while the connection is fresh.
   A connection that sat still for some seconds can be dead without the browser noticing. Then a file never comes, and the first talk never starts. */
/** The second try leaves out the cookies, so the browser opens a new connection. */
const file = (path: string) => twice((again) => fetch(path, again ? { credentials: "omit" } : {}).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(path)))), 2500);
/** It sits in the browser's own store after this, so the microphone does not wait for it. */
export function loadMic() { loadEars(); void file("/mic-1.js").catch(() => {}); }
const within = (go: Promise<unknown>, ms: number) => Promise.race([go, new Promise((_, no) => setTimeout(no, ms))]);
/** The sound part of the browser, ready to listen. When it does not start, it is thrown away and a new one gets one more try, with the file. */
async function studio(): Promise<AudioContext> {
  const from = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
  try {
    for (const [code, ms] of [[from, 3000], ["/mic-1.js", 6000]] as const) {
      const ctx = new AudioContext();
      try { void ctx.resume(); await within(ctx.audioWorklet.addModule(code), ms); return ctx; } catch { void ctx.close(); }
    }
  } finally { URL.revokeObjectURL(from); }
  throw new Error("no sound");
}

/* The voice detector: half a megabyte, fetched once, before the first recording needs it. */
let detector: Vad | null = null, coming = false;
export function loadEars() {
  if (detector || coming) return;
  coming = true;
  file("/ears-1.bin").then((b) => { detector = vad(b); }).catch(() => { coming = false; });
}

/** On iPhone, using the microphone can leave the speaker quiet. Say which one we need now. (WebKit bug 236219) */
const session = (type: "play-and-record" | "playback") => {
  const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  try { if (s) s.type = type; } catch { /* older phones */ }
};

/** Mono WAV, 16 kHz unless told otherwise. */
export function toWav(parts: Float32Array[], RATE = 16000): Blob {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const put = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); put(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  put(36, "data"); out.setUint32(40, n * 2, true);
  let at = 44;
  for (const p of parts) for (const v of p) { out.setInt16(at, Math.max(-1, Math.min(1, v)) * 0x7fff, true); at += 2; }
  return new Blob([out.buffer], { type: "audio/wav" });
}

/** What the microphone heard: the sound in slices of 32 ms, and how loud each one is. */
export type Tape = { parts: Float32Array[]; db: number[] };
type Live = Tape & { stream: MediaStream; ctx: AudioContext; raf: number; done?: (tape: Tape) => void; hide: () => void };
export type OnSound = {
  /** Every screen frame: loudness from 0 to 1, for drawing. */
  level?: (level: number, seconds: number) => void;
  /** Every 32 ms: is it a voice, and how loud. */
  frame?: (voice: number, db: number, seconds: number) => void;
};

/** One microphone for the whole app. */
export function useMic(on: OnSound) {
  const [state, setState] = useState<MicState>("idle");
  const live = useRef<Live | null>(null);
  const opening = useRef(false);
  const cb = useRef(on);
  useEffect(() => { cb.current = on; });

  const close = useCallback(() => {
    opening.current = false;
    const l = live.current;
    live.current = null;
    if (!l) return;
    cancelAnimationFrame(l.raf);
    document.removeEventListener("visibilitychange", l.hide);
    l.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    void l.ctx.close();
    session("playback");
    setState("idle");
  }, []);
  useEffect(() => close, [close]);

  /** What has been said so far, while they are still going. */
  const sofar = useCallback((): Tape | null => live.current, []);

  const stop = useCallback(() => {
    const l = live.current;
    if (!l) return close();
    const { done, parts, db } = l;
    close();
    done?.({ parts, db });
  }, [close]);

  const start = useCallback(async (onDone: (tape: Tape) => void, onFail: () => void) => {
    if (live.current || opening.current) return;
    opening.current = true;
    setState("asking");
    loadEars();
    session("play-and-record");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      opening.current = false;
      session("playback");
      setState("blocked");
      return;
    }
    const quit = () => stream.getTracks().forEach((t) => t.stop());
    // They left the screen while the phone was asking.
    if (!opening.current) return quit();
    let ctx: AudioContext;
    try { ctx = await studio(); } catch { quit(); opening.current = false; setState("idle"); return onFail(); }
    if (!opening.current) { quit(); return void ctx.close(); }

    const src = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, "mic16"), mute = ctx.createGain(), an = ctx.createAnalyser();
    an.fftSize = 1024;
    mute.gain.value = 0;
    src.connect(an);
    src.connect(tap).connect(mute).connect(ctx.destination);
    // A phone call, a locked screen or an unplugged headset ends the turn. What was said is kept.
    const l: Live = { stream, ctx, parts: [], db: [], raf: 0, done: onDone, hide: () => { if (document.hidden) stop(); } };
    live.current = l;
    document.addEventListener("visibilitychange", l.hide);
    stream.getAudioTracks()[0].onended = stop;
    const ear = detector;
    ear?.reset();
    tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      if (live.current !== l) return;
      l.parts.push(data);
      const s = (l.parts.length * data.length) / RATE, db = loud(data);
      l.db.push(db);
      if (ear) cb.current.frame?.(ear.hear(data), db, s);
      if (live.current === l && s >= MAX_SECONDS) stop();
    };

    const buf = new Float32Array(an.fftSize), t0 = performance.now();
    let smooth = 0;
    const tick = () => {
      if (live.current !== l) return;
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const now = 1 - Math.exp(-Math.max(0, Math.sqrt(sum / buf.length) - 0.006) * 9);
      smooth += (now - smooth) * (now > smooth ? 0.5 : 0.12);
      // The phone said yes but no sound is coming: say so instead of listening to nothing.
      if (!l.parts.length && performance.now() - t0 > 2500) { close(); return onFail(); }
      cb.current.level?.(smooth, l.parts.length * 0.032);
      l.raf = requestAnimationFrame(tick);
    };
    l.raf = requestAnimationFrame(tick);
    setState("on");
  }, [close, stop]);

  /** Close it and keep nothing. */
  return { state, start, stop, drop: close, sofar };
}
