"use client";
/** Everyone's own small sounds, and a buzz. All made here, so there is nothing to download. */
export type Who = "um" | "bun" | "professor";
export type Kind = "hello" | "ready" | "got" | "happy" | "sad" | "think";

let ctx: AudioContext | undefined, off = false;
export const setQuiet = (q: boolean) => { off = q; };
export const isQuiet = () => off;
/** Phones only allow sound after a touch. */
export const wakeNoise = () => { try { ctx ??= new AudioContext(); if (ctx.state !== "running") void ctx.resume(); } catch { /* no sound here */ } };

/** Everything goes out through here, so no sound can be sharp. */
let door: AudioNode | undefined;
export function gentle(c: BaseAudioContext): AudioNode {
  if (door?.context === c) return door;
  const f = c.createBiquadFilter(), g = c.createGain();
  f.type = "lowpass"; f.frequency.value = 2200; f.Q.value = 0.5; g.gain.value = 0.8;
  f.connect(g).connect(c.destination);
  return (door = f);
}

type Out = { ctx: BaseAudioContext; to: AudioNode; t: number };

/** Loudness that swells and dies away. */
function env({ ctx, to, t }: Out, len: number, vol: number, rise = 0.012, hold = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + rise);
  if (hold) g.gain.setValueAtTime(vol, t + Math.max(rise, len * hold));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(to);
  return g;
}
/** A plain note that slides. */
function note(o: Out, from: number, to: number, len: number, vol: number, type: OscillatorType = "triangle") {
  const s = o.ctx.createOscillator();
  s.type = type;
  s.frequency.setValueAtTime(from, o.t);
  s.frequency.exponentialRampToValueAtTime(to, o.t + len);
  s.connect(env(o, len, vol));
  s.start(o.t); s.stop(o.t + len + 0.03);
}
/** A little throat: a buzz shaped by two mouth resonances, so it sounds like a creature and not a phone. */
function throat(o: Out, pitch: number[], mouth: [number, number][], len: number, vol: number, wobble = 0) {
  const s = o.ctx.createOscillator(), out = env(o, len, vol * 2.4, 0.025, 0.6);
  s.type = "sawtooth";
  s.frequency.setValueAtTime(pitch[0], o.t);
  pitch.slice(1).forEach((p, i) => s.frequency.linearRampToValueAtTime(p, o.t + (len * (i + 1)) / (pitch.length - 1)));
  if (wobble) {
    const w = o.ctx.createOscillator(), d = o.ctx.createGain();
    w.frequency.value = 17; d.gain.value = wobble;
    w.connect(d).connect(s.frequency); w.start(o.t); w.stop(o.t + len);
  }
  [0, 1].forEach((k) => {
    const f = o.ctx.createBiquadFilter();
    f.type = "bandpass"; f.Q.value = 5;
    f.frequency.setValueAtTime(mouth[0][k], o.t);
    mouth.slice(1).forEach((m, i) => f.frequency.linearRampToValueAtTime(m[k], o.t + (len * (i + 1)) / (mouth.length - 1)));
    s.connect(f).connect(out);
  });
  s.start(o.t); s.stop(o.t + len + 0.03);
}
/** A short breath of noise: taps, thumps, crunches, paper. */
function hiss(o: Out, freq: number, q: number, len: number, vol: number) {
  const n = Math.ceil(o.ctx.sampleRate * len), b = o.ctx.createBuffer(1, n, o.ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = o.ctx.createBufferSource(), f = o.ctx.createBiquadFilter();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  s.connect(f).connect(env(o, len, vol, 0.004));
  s.start(o.t);
}
const later = (o: Out, s: number): Out => ({ ...o, t: o.t + s });

const MM: [number, number] = [320, 1100], AH: [number, number] = [850, 1700], IH: [number, number] = [430, 1500], OO: [number, number] = [380, 900], OH: [number, number] = [560, 1050];

/** Um: round and wet. Gulps, bubbles and burps. */
const UM: Record<Kind, (o: Out) => void> = {
  hello: (o) => throat(o, [190, 250, 225], [MM, AH, MM], 0.34, 0.5, 6),
  ready: (o) => { note(o, 240, 430, 0.1, 0.15, "sine"); note(later(o, 0.09), 330, 610, 0.1, 0.13, "sine"); },
  got: (o) => { note(o, 520, 130, 0.13, 0.26, "sine"); note(later(o, 0.12), 150, 330, 0.09, 0.2, "sine"); },
  happy: (o) => { throat(o, [220, 300], [OH, AH], 0.15, 0.45); throat(later(o, 0.15), [280, 390, 370], [OH, AH, AH], 0.32, 0.5, 9); [0, 0.07, 0.15].forEach((d, i) => note(later(o, 0.34 + d), 400 + i * 120, 760 + i * 160, 0.08, 0.1, "sine")); },
  sad: (o) => throat(o, [210, 180, 135], [AH, OH, MM], 0.48, 0.42, 5),
  think: (o) => { hiss(o, 520, 3, 0.07, 0.2); hiss(later(o, 0.03), 260, 4, 0.08, 0.24); note(later(o, 0.02), 170, 105, 0.09, 0.09, "sine"); },
};
/** Bun: tiny and quick. Small hums, sniffs, and feet that thump. */
const BUN: Record<Kind, (o: Out) => void> = {
  hello: (o) => { throat(o, [310, 420], [OO, IH], 0.12, 0.34); throat(later(o, 0.14), [380, 500, 460], [IH, IH, OO], 0.17, 0.34); },
  ready: (o) => throat(o, [300, 350, 460], [MM, OH, IH], 0.18, 0.3),
  got: (o) => { throat(o, [330, 310], [MM, MM], 0.11, 0.36); throat(later(o, 0.14), [350, 430], [MM, OH], 0.14, 0.36); },
  happy: (o) => { [0, 0.16].forEach((d) => { note(later(o, d), 120, 62, 0.09, 0.34, "sine"); hiss(later(o, d), 380, 2, 0.05, 0.12); }); [330, 400, 500].forEach((f, i) => throat(later(o, 0.28 + i * 0.1), [f, f * 1.15], [OO, IH], 0.12, 0.32)); },
  sad: (o) => throat(o, [430, 370, 270], [IH, OH, OO], 0.36, 0.3, 7),
  think: (o) => [0, 0.075, 0.15].forEach((d) => hiss(later(o, d), 1300, 2.5, 0.03, 0.2)),
};
/** The examiner: low and dry. A pen, a book, one "hm". */
const PRO: Record<Kind, (o: Out) => void> = {
  hello: (o) => { note(o, 95, 48, 0.16, 0.42, "sine"); hiss(o, 240, 1.2, 0.1, 0.26); },
  ready: (o) => [0, 0.09].forEach((d) => { hiss(later(o, d), 1200, 6, 0.025, 0.55); note(later(o, d), 900, 700, 0.03, 0.05, "sine"); }),
  got: (o) => throat(o, [112, 100, 92], [MM, MM, MM], 0.34, 0.6),
  happy: (o) => { note(o, 105, 46, 0.2, 0.5, "sine"); hiss(o, 300, 1, 0.12, 0.34); throat(later(o, 0.3), [104, 128, 112], [MM, OH, MM], 0.42, 0.6); [523, 784].forEach((f, i) => note(later(o, 0.36 + i * 0.13), f, f, 0.5, 0.06, "sine")); },
  sad: (o) => throat(o, [104, 92, 78], [MM, OH, MM], 0.5, 0.6),
  think: (o) => hiss(o, 1000, 5, 0.028, 0.45),
};
export const SOUNDS: Record<Who, Record<Kind, (o: Out) => void>> = { um: UM, bun: BUN, professor: PRO };
/** The page itself: ideas popping out, a finger on a button. */
const PAGE = { pop: (o: Out) => note(o, 260, 620, 0.09, 0.16), tap: (o: Out) => note(o, 190, 120, 0.07, 0.14) };

const BUZZ: Partial<Record<Kind, number | number[]>> = { hello: 12, ready: 9, got: 9, happy: [18, 60, 18, 60, 30], sad: 24 };

export function noise(kind: Kind | keyof typeof PAGE, who: Who = "um", after = 0) {
  if (off || !ctx || ctx.state !== "running") return;
  const o = { ctx, to: gentle(ctx), t: ctx.currentTime + after };
  if (kind === "pop" || kind === "tap") { PAGE[kind](o); buzz(9); return; }
  SOUNDS[who][kind](o);
  if (GAPE[kind]) setTimeout(() => gape(GAPE[kind]!), after * 1000);
  const b = BUZZ[kind];
  if (b && !after) buzz(b);
}
/** The sound comes out of a mouth, so open it. A real sentence always wins. */
const GAPE: Partial<Record<Kind, number>> = { got: 260, happy: 620, sad: 420 };
function gape(ms: number) {
  const root = document.documentElement, t0 = performance.now();
  if (root.dataset.speaking) return;
  root.dataset.speaking = "sound";
  const step = () => {
    if (root.dataset.speaking !== "sound") return;
    const t = (performance.now() - t0) / ms;
    root.style.setProperty("--v", t < 1 ? (Math.sin(Math.PI * t) * (0.7 + 0.3 * Math.sin(t * 19))).toFixed(2) : "0");
    if (t < 1) requestAnimationFrame(step); else delete root.dataset.speaking;
  };
  step();
}
const buzz = (b: number | number[]) => { try { navigator.vibrate?.(b); } catch { /* fine */ } };

/** Chewing, nibbling or a tapping pen for as long as they think. Returns how to stop. */
export function thinking(who: Who) {
  const id = setInterval(() => noise("think", who), who === "um" ? 430 : who === "bun" ? 620 : 540);
  return () => clearInterval(id);
}

/** You touched them. They squash, and say something about it. Three quick pokes and they have had enough. */
let pokes: number[] = [];
export function poke(el: Element, who: Who, silent: boolean) {
  const now = Date.now();
  pokes = [...pokes.filter((t) => now - t < 1800), now];
  const enough = pokes.length >= 3;
  if (enough) pokes = [];
  el.animate(enough
    ? [{ rotate: "0deg" }, { rotate: "-3.5deg" }, { rotate: "3.5deg" }, { rotate: "-3deg" }, { rotate: "2deg" }, { rotate: "0deg" }]
    : [{ scale: "1 1" }, { scale: "1.07 .87", offset: 0.22 }, { scale: ".96 1.07", offset: 0.55 }, { scale: "1.02 .98", offset: 0.8 }, { scale: "1 1" }], { duration: 520, easing: "ease-out" });
  if (!silent && !document.documentElement.dataset.speaking) noise(enough ? "sad" : pokes.length === 2 ? "got" : "hello", who);
}
