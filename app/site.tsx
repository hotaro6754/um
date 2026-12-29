"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, useMotionValue, useSpring } from "motion/react";
import * as m from "motion/react-m";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";
import { Arrow, Bun, Cast, INK, Listening, MOUTH, Relieved, Strict, Whispering, Worried, type Mood, type Verdict } from "@/components/faces";
import { Own } from "@/components/kit";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const REPO = "https://github.com/hotaro6754/um";
const EMS = 15;

/** Eleven ways to talk, eleven subjects, and the one word that will not come out in English. */
const STUCK = [
  { lang: "Telugu", before: "This app keeps your data", own: "సురక్షితంగా", en: "safe" },
  { lang: "Hindi", before: "After ten years, the king lost the", own: "युद्ध", en: "war" },
  { lang: "Tamil", before: "Every citizen has this", own: "உரிமை", en: "right" },
  { lang: "Kannada", before: "The heart pumps", own: "ರಕ್ತ", en: "blood", after: "to the whole body" },
  { lang: "Malayalam", before: "The moon pulls the sea, so we get a", own: "വേലിയേറ്റം", en: "high tide" },
  { lang: "Marathi", before: "Prices go up when", own: "मागणी", en: "demand", after: "goes up" },
  { lang: "Odia", before: "Light travels faster than", own: "ଶବ୍ଦ", en: "sound" },
  { lang: "Bengali", before: "Iron and wet air give you", own: "মরিচা", en: "rust" },
  { lang: "Gujarati", before: "Two lines that never meet are", own: "સમાંતર", en: "parallel" },
  { lang: "Punjabi", before: "Ice melts when it takes in", own: "ਗਰਮੀ", en: "heat" },
  { lang: "English", before: "My code works, but I can’t explain", own: "um", en: "why" },
];
/** Ideas inside the head, on pieces of cut paper. Any subject, any language. `out` is where each one drifts to, in % of the screen. */
const PIECES = [
  { art: "cutblob", text: "gravity లాగుతుంది", out: [-14, -13] }, { art: "cutflower", text: "1857 का विद्रोह", out: [8, -16] },
  { art: "cutstone", text: "heart துடிக்கிறது", out: [-15, 13] }, { art: "cutwave", text: "loop ಮತ್ತೆ ಮತ್ತೆ", out: [9, 10] },
  { art: "cutpebble", text: "വെള്ളം boils at 100°", light: true, out: [-3, 20] }, { art: "cutshell", text: "लोकशाही and votes", light: true, out: [6, 19] },
  { art: "cutmoon", text: "ଆଲୋକ is faster", out: [2, -22] }, { art: "cutarch", text: "", out: [-6, -14] }, { art: "cutleaf", text: "", out: [17, 8] },
];
const TALK = ["Telugu", "Hindi", "Tamil", "Kannada", "Bengali"], MORE = ["Malayalam", "Marathi", "Gujarati", "Odia", "Punjabi", "English"];
const JOBS: [string, string][] = [
  ["Hears two languages in one breath", "Saaras v4"],
  ["Finds your ideas and asks what comes next", "Sarvam 105B"],
  ["Checks that, before you see it", "Prism"],
  ["Opens your notes at the right page", "Embeddings"],
  ["Reads photos and scans", "Document AI"],
  ["Gives all three a voice", "Bulbul v4 Flash"],
];
/** A fixed night sky: left %, top %, size. */
const STARS = [[6, 9, 3], [14, 24, 2], [22, 6, 4], [31, 17, 2], [38, 30, 3], [47, 5, 2], [55, 21, 4], [63, 10, 2], [71, 27, 3], [78, 7, 3], [86, 18, 2], [93, 31, 4], [11, 38, 2], [44, 41, 2], [68, 39, 3], [89, 44, 2], [27, 45, 3], [97, 12, 2]];
const NEVER = ["Answer before you try", "Judge your accent", "Score you out of 100"];

/** A button that leans towards the pointer. */
function Start({ children, big }: { children: ReactNode; big?: boolean }) {
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 }), y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const lean = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - r.left - r.width / 2) * 0.22); y.set((e.clientY - r.top - r.height / 2) * 0.32);
  };
  return (
    <m.span className="magnet" style={{ x, y }} onPointerMove={lean} onPointerLeave={() => { x.set(0); y.set(0); }} whileTap={{ scale: 0.95 }}>
      <Link href="/talk" className={big ? "start big" : "start"}>{children}<Arrow /></Link>
    </m.span>
  );
}

/** An Um sits on the word that would not come out in English. Tap, and he jumps off. */
function Sentence() {
  const [at, setAt] = useState(0), [off, setOff] = useState(false);
  const s = STUCK[at];
  const pick = (i: number) => { setAt(i); setOff(false); };
  return <>
    <div className="langs" role="group" aria-label="Language">
      {STUCK.map((x, i) => <button key={x.lang} aria-pressed={i === at} onClick={() => pick(i)}>{x.lang}</button>)}
    </div>
    <p className="stuck">
      {s.before}{" "}<span className="slot"><button className="word" onClick={() => setOff((v) => !v)} aria-label={off ? `${s.en}. Put Um back` : `${s.own}. Show the English word`}>
        <AnimatePresence mode="wait" initial={false}>
          <m.span key={`${at}${off}`} className={off ? "said" : "own"} initial={{ y: "45%", rotate: off ? -6 : 4, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} exit={{ y: "-35%", opacity: 0, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 420, damping: 19 }}>
            <Own>{off ? s.en : s.own}</Own>
          </m.span>
        </AnimatePresence>
        <AnimatePresence>
          {!off && <m.span key={at} className="sitter" initial={{ y: "-260%", scaleY: 1.2 }} animate={{ y: 0, scaleY: 1 }} exit={{ x: ["0%", "70%", "210%"], y: ["0%", "-190%", "420%"], rotate: [0, -24, 80], opacity: [1, 1, 0], transition: { duration: 0.85, ease: "easeInOut" } }} transition={{ type: "spring", stiffness: 330, damping: 15, delay: 0.12 }}>
            <span className="hop"><Cast body="tiny" face={<Whispering />} style={{ position: "relative" }} /></span>
          </m.span>}
        </AnimatePresence>
      </button>{s.after ? ` ${s.after}.` : "."}</span>
    </p>
    <p className="under" aria-live="polite">{off ? "He only gives you the word you were missing." : "Tap the Um."}</p>
  </>;
}

const Land = ({ art, name = art, children }: { art: string; name?: string; children?: ReactNode }) =>
  <div className={`land ${name}`} aria-hidden="true"><i style={{ backgroundImage: `url(/um/${art}.webp)` }} />{children}</div>;
const Tree = ({ x, y, k }: { x: number; y: number; k: number }) => <i className="tree" style={{ left: `${x}%`, bottom: `${y}%`, scale: String(k) }} />;

const Bubble = ({ k, mine, children }: { k: string; mine?: boolean; children: ReactNode }) =>
  <m.div key={k} className={mine ? "bubble mine" : "bubble"} initial={{ scale: 0.6, y: 30, opacity: 0, rotate: mine ? 4 : -4 }} animate={{ scale: 1, y: 0, opacity: 1, rotate: 0 }} exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 380, damping: 22 }}>{children}</m.div>;

export default function Site() {
  const box = useRef<HTMLDivElement>(null);
  const [bun, setBun] = useState<Mood>("listening");
  const [exam, setExam] = useState<0 | 1 | 2>(0);
  const look: Verdict = exam === 2 ? "impressed" : "asking";

  useEffect(() => {
    // Opened from the home screen of a phone: that is the app, not a visitor.
    if (matchMedia("(display-mode: standalone)").matches) return location.replace("/talk");
    const el = box.current!;
    let frame = 0, moved = 0;
    // Left alone, they look around.
    const wander = setInterval(() => {
      if (document.hidden || Date.now() - moved < 3500) return;
      el.style.setProperty("--gx", (Math.random() * 1.8 - 0.9).toFixed(2)); el.style.setProperty("--gy", (Math.random() * 1.4 - 0.7).toFixed(2));
    }, 2300);
    const watch = (e: globalThis.PointerEvent) => {
      moved = Date.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--gx", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--gy", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
      if (e.type === "pointerdown") for (const [k, v] of [["--x", e.clientX], ["--y", e.clientY]] as const) document.documentElement.style.setProperty(k, `${v}px`);
    };
    addEventListener("pointermove", watch, { passive: true });
    addEventListener("pointerdown", watch, { passive: true });
    // Smooth wheel on computers. Phones already scroll well, and taking that over makes sticky scenes shake.
    const smooth = matchMedia("(pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches ? new Lenis({ autoRaf: false, lerp: 0.11, anchors: true }) : null;
    const tick = (t: number) => smooth?.raf(t * 1000);
    if (smooth) { smooth.on("scroll", ScrollTrigger.update); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0); }
    return () => {
      removeEventListener("pointermove", watch); removeEventListener("pointerdown", watch); cancelAnimationFrame(frame); clearInterval(wander);
      gsap.ticker.remove(tick); smooth?.destroy();
    };
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add({ move: "(prefers-reduced-motion: no-preference)", fine: "(pointer: fine)", tall: "(max-aspect-ratio: 1/1)" }, (ctx) => {
      if (!ctx.conditions?.move) return;
      const scrub = ctx.conditions.fine ? 0.5 : 0.35;
      const over = (trigger: string, start = "top top", end = "bottom bottom") => ({ trigger, start, end, scrub, invalidateOnRefresh: true });
      const tall = () => !!ctx.conditions?.tall;

      // One film on one timeline. A second here is one screen of scrolling.
      const ems = gsap.utils.toArray<HTMLElement>(".long .em");
      const line = box.current!.querySelector<HTMLElement>(".long")!, count = { m: 0 };
      let step = 0, end = 0;
      const measure = () => { step = ems[1].offsetLeft - ems[0].offsetLeft; end = line.offsetLeft + ems[0].offsetLeft + ems[0].offsetWidth; };
      measure();
      // The m's come out one at a time. The ones still to come wait behind the last.
      const stretch = () => {
        const whole = Math.floor(count.m), n = whole + gsap.utils.clamp(0, 1, (count.m - whole - 0.4) / 0.35); // each one pops out, then rests
        ems.forEach((el, i) => gsap.set(el, { x: (Math.min(i, n) - i) * step }));
        gsap.set(line, { x: -Math.max(0, end + n * step - innerWidth * (tall() ? 0.97 : 0.74)) });
      };
      const hole = box.current!.querySelector(".hole")!, mouth = { x: 0.75, y: 0.05 };
      const open = () => hole.setAttribute("transform", `translate(275 400) scale(${mouth.x} ${mouth.y}) translate(-275 -400)`);
      const film = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: ".film", start: "top top", end: "bottom bottom", scrub, onRefresh: () => { measure(); stretch(); } },
        onUpdate: () => {
          const t = film.time();
          setBun(t < 6.2 ? "listening" : t < 7 ? "lost" : "happy");
          setExam(t < 9 ? 0 : t < 9.6 ? 1 : 2);
        },
      });

      // Night. The um gets longer, until it is a row of hills.
      film.set(".head, .out", { autoAlpha: 0 }, 0)
        .fromTo(count, { m: 0 }, { m: EMS - 1, duration: 1.5, ease: "power1.in", onUpdate: stretch }, 0)
        .to(".night h1", { yPercent: -70, autoAlpha: 0, duration: 0.3, ease: "power1.in" }, 0.08)
        .to(".night .first", { yPercent: 160, autoAlpha: 0, duration: 0.25, ease: "power1.in" }, 0.05)
        .fromTo(".nightfar", { xPercent: 0 }, { xPercent: -8, duration: 2.1 }, 0)
        .fromTo(".nightnear", { xPercent: 0 }, { xPercent: 5, duration: 2.1 }, 0)
        .fromTo(".stars", { yPercent: 0 }, { yPercent: -12, duration: 2.1 }, 0)
        .fromTo(".night .shake", { rotate: 0 }, { rotate: 4, repeat: 15, yoyo: true, duration: 0.08 }, 0.2)
      // In through his eye.
        .to(".night .um", { scale: 2.6, duration: 0.6, ease: "power2.in" }, 1.55)
        .fromTo(".dive", { scale: 0 }, { scale: 1, duration: 0.55, ease: "power3.in" }, 1.62)
        .to(".nightnear", { yPercent: 160, duration: 0.35, ease: "power2.in" }, 1.72)
        .set(".head", { autoAlpha: 1 }, 2.18)
        .set(".night", { autoAlpha: 0 }, 2.2);

      // Inside. Everything you know, on cut paper.
      gsap.utils.toArray<HTMLElement>(".piece").forEach((el, i) => {
        const turn = i % 2 ? 1 : -1;
        film.fromTo(el, { scale: 0, rotate: turn * 80 }, { scale: 1, rotate: turn * 6, duration: 0.55, ease: "back.out(1.5)" }, 2.12 + i * 0.05)
          .to(el, { x: (innerWidth * PIECES[i].out[0] * (tall() ? 3.5 : 1)) / 100, y: (innerHeight * PIECES[i].out[1]) / 100, rotate: turn * -9, duration: 0.5, ease: "power1.inOut" }, 2.85)
          .to(el, { rotate: turn * 14, duration: 1.05 }, 3.35)
          .to(el, { left: "50%", top: "52%", x: 0, y: 0, scale: 0, rotate: turn * 200, duration: 0.32, ease: "power2.in" }, 4.36 + (PIECES.length - i) * 0.03);
      });
      film.fromTo(".all", { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, 2.3)
        .to(".all", { autoAlpha: 0, scale: 1.25, duration: 0.22, ease: "power1.in" }, 2.95)
        .fromTo(".but", { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, 3.14)
        .to(".but", { autoAlpha: 0, y: -70, duration: 0.2, ease: "power1.in" }, 4.25)
      // His mouth opens, and it is morning outside.
        .set(".out", { autoAlpha: 1 }, 4.2)
        .set(".lid", { autoAlpha: 0 }, 4.32)
        .to(mouth, { x: 1, y: 1, duration: 0.4, ease: "back.out(1.5)", onUpdate: open }, 4.32)
        .fromTo(".sayit .verb", { autoAlpha: 0, yPercent: 60 }, { autoAlpha: 1, yPercent: 0, duration: 0.25, ease: "back.out(1.6)" }, 4.36)
        .fromTo(".sayit .words", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.22 }, 4.78)
        .to(".sayit .verb", { yPercent: -160, autoAlpha: 0, duration: 0.25, ease: "power2.in" }, 5.5)
        .to(".sayit .words", { y: 120, autoAlpha: 0, duration: 0.2, ease: "power2.in" }, 5.5)
        .to(mouth, { x: 15, y: 15, duration: 0.55, ease: "power3.in", onUpdate: open }, 5.5)
        .set(".head", { autoAlpha: 0 }, 6.07)

      // Morning. Bun has been waiting outside.
        .fromTo(".world", { scale: 0.9 }, { scale: 1, duration: 1.1, ease: "power2.out" }, 4.5)
        .fromTo(".sun", { yPercent: 95 }, { yPercent: 0, duration: 1.5, ease: "power1.out" }, 4.5)
        .fromTo(".dawnfar", { xPercent: 4 }, { xPercent: -5, duration: 3.2 }, 4.5)
        .fromTo(".dunes", { yPercent: 12 }, { yPercent: 0, duration: 1, ease: "power2.out" }, 4.7)
        .fromTo(".bunny", { yPercent: 14 }, { yPercent: 0, duration: 0.8, ease: "power2.out" }, 4.9)
        .fromTo(".explain .verb", { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: "back.out(1.5)" }, 5.85)
        .fromTo(".explain .words", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, 5.95)

      // Eclipse. Someone very tall stands up in front of the sun.
        .to(".explain .verb", { yPercent: 130, autoAlpha: 0, duration: 0.35, ease: "power2.in" }, 7.5)
        .to(".explain .words", { autoAlpha: 0, y: 60, duration: 0.2 }, 7.45)
        .to(".bunny", { yPercent: 90, duration: 0.55, ease: "power2.in" }, 7.5)
        .to(".sun", { left: "50%", top: () => (tall() ? "31%" : "34%"), scale: () => (tall() ? 1.32 : 1.5), duration: 0.8, ease: "power1.inOut" }, 7.55)
        .to(".sky", { backgroundColor: "#cc1743", duration: 0.6 }, 7.65)
        .to(".dawnfar", { yPercent: 105, duration: 0.6, ease: "power1.in" }, 7.55)
        .to(".dunes", { yPercent: 110, duration: 0.7, ease: "power1.in" }, 7.6)
        .fromTo(".dusk", { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: "power2.out" }, 7.75)
        .fromTo(".tower", { yPercent: 108 }, { yPercent: 0, duration: 0.85, ease: "power2.out" }, 7.7)
        .fromTo(".small", { yPercent: 700 }, { yPercent: 0, duration: 0.3, ease: "back.out(2)" }, 8.4)
        .fromTo(".defend .verb", { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: "back.out(1.5)" }, 8.15)
        .fromTo(".defend .words", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, 8.35)

      // Day. He steps aside, and the sun is still there.
        .to(".defend .verb", { yPercent: -120, autoAlpha: 0, duration: 0.3, ease: "power2.in" }, 10.1)
        .to(".defend .words", { autoAlpha: 0, y: 60, duration: 0.2 }, 10.05)
        .to(".small", { yPercent: 700, duration: 0.25, ease: "power2.in" }, 10.1)
        .to(".tower", { xPercent: () => (tall() ? 125 : 210), rotate: 9, duration: 0.6, ease: "power2.in" }, 10.2)
        .set(".tower", { autoAlpha: 0 }, 10.82)
        .to(".sky", { backgroundColor: "#8ea6ff", duration: 0.5 }, 10.4)
        .to(".sun", { scale: () => (tall() ? 1.9 : 2.5), top: () => (tall() ? "64%" : "66%"), duration: 0.7, ease: "power2.out" }, 10.5)
        .to(".dusk", { yPercent: 110, duration: 0.45, ease: "power1.in" }, 10.35)
        .fromTo(".rays", { autoAlpha: 0, scale: 0.3, rotate: -40 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.9, ease: "power2.out" }, 10.55)
        .fromTo(".dayland", { yPercent: 180 }, { yPercent: 0, duration: 0.6, ease: "power2.out" }, 10.55)
        .fromTo(".trio .stand", { yPercent: 130 }, { yPercent: 0, stagger: 0.09, duration: 0.45, ease: "back.out(1.3)" }, 10.8)
        .fromTo(".day .words", { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "back.out(1.5)" }, 10.95)
        .to({}, { duration: 0.5 }, 11.4);

      // 4. The languages pass by.
      gsap.fromTo(".run.a", { xPercent: 0 }, { xPercent: -42, ease: "none", scrollTrigger: over(".tongues", "top bottom", "bottom top") });
      gsap.fromTo(".run.b", { xPercent: -42 }, { xPercent: 0, ease: "none", scrollTrigger: over(".tongues", "top bottom", "bottom top") });

      // 5. One job at a time.
      gsap.utils.toArray<HTMLElement>(".job").forEach((el) => gsap.fromTo(el.querySelector("i"), { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 88%", end: "top 52%", scrub } }));

      // 6. Three things, crossed out.
      gsap.utils.toArray<HTMLElement>(".never li").forEach((el) => gsap.fromTo(el.querySelector("i"), { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: "power3.inOut", scrollTrigger: { trigger: el, start: "top 60%", toggleActions: "play none none reverse" } }));

    }, box);
    // The letters are measured, so measure again once the real ones are here.
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => mm.revert();
  }, { scope: box });

  return (
    <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">
      <div className="site" ref={box}>
        <header className="bar">
          <a href="#top" className="mark" aria-label="Um, back to the top"><img src="/icons/um-192.png" width={52} height={52} alt="" /></a>
          <nav><a href={REPO} className="code">GitHub</a><Start>Start</Start></nav>
        </header>

        <main>
          <section className="film" id="top"><div className="stage">
            {/* The world outside. It changes colour as the day goes on, but it is one place with one sun. */}
            <div className="out">
              <div className="sky" />
              <div className="world">
                <div className="rays" aria-hidden="true" />
                <div className="sun" aria-hidden="true" />
                <div className="explain"><div className="fat verb" aria-hidden="true">Explain</div></div>
                <Land art="dawnfar"><Tree x={36} y={64} k={0.8} /><Tree x={40.5} y={66} k={0.55} /><Tree x={64} y={62} k={0.7} /></Land>
                <div className="bunny" aria-hidden="true"><Bun up={bun === "lost" ? 0 : bun === "happy" ? 1 : 0.75} mood={bun} className={bun === "happy" ? "cheer" : ""} /></div>
                <Land art="dunes" />
                <div className="defend"><div className="fat verb" aria-hidden="true">Defend</div></div>
                <div className="tower" aria-hidden="true"><Cast body="examiner" face={<Strict look={look} />} style={{ position: "relative" }} /></div>
                <Land art="dusk" />
                <div className="small" aria-hidden="true"><Cast body="tiny" face={<Whispering />} style={{ position: "relative" }} /></div>
                <div className="trio" aria-hidden="true">
                  <div className="stand e"><Cast body="examiner" face={<Strict look="impressed" />} style={{ position: "relative" }} /></div>
                  <div className="stand b"><Cast body="ears" face={<Listening />} className="breathe" style={{ position: "relative" }} /></div>
                  <div className="stand u"><Cast body="big" face={<Relieved />} className="eager" style={{ position: "relative" }} /></div>
                </div>
                <Land art="dayland"><Tree x={33} y={78} k={1.1} /><Tree x={67.5} y={80} k={0.9} /><Tree x={71} y={74} k={1.25} /></Land>
              </div>
              <div className="explain"><div className="words">
                <div className="chest"><h2>Explain it to Bun.</h2><p>He asks what he doesn’t get, and stops you when a fact isn’t right.</p></div>
                <div className="chat"><AnimatePresence mode="wait">{bun === "listening" ? null : bun === "lost" ? <Bubble k="lost">Wait. If the sky is blue, why is it red in the evening?</Bubble> : <Bubble k="got">Now I get it.</Bubble>}</AnimatePresence></div>
              </div></div>
              <div className="defend"><div className="words">
                <div className="chest"><h2>Defend it to the examiner.</h2><p>He reads what you said, or your PDF, before he asks. Every question comes from your last answer.</p></div>
                <div className="chat"><AnimatePresence mode="wait">{exam === 0 ? <Bubble k="q">Violet light scatters even more than blue. So why isn’t the sky violet?</Bubble> : exam === 1 ? <Bubble k="s" mine>Um. Can you give me a hint?</Bubble> : <Bubble k="a">Think about your eyes. Do they see every colour equally well?</Bubble>}</AnimatePresence></div>
              </div></div>
              <div className="day"><div className="words"><h2>And then,<br />you say it.</h2><div className="go-on"><Start big>Start talking</Start></div></div></div>
            </div>

            {/* Inside his head. The dark has a hole in it, the shape of his mouth. */}
            <div className="head">
              <svg className="inside" viewBox="0 0 550 800" aria-hidden="true"><g className="hole">
                <path d={`M-20000 -20000H20000V20000H-20000Z${MOUTH}`} fillRule="evenodd" fill={INK} />
                <path d={MOUTH} fill="none" stroke="#ff6a86" strokeWidth="20" />
                <clipPath id="lips"><path d={MOUTH} /></clipPath><ellipse cx="275" cy="640" rx="150" ry="112" fill="#e8365d" clipPath="url(#lips)" />
              </g></svg>
              <div className="lid" />
              {PIECES.map((p, i) => <div key={i} className={`piece p${i}${p.light ? " light" : ""}`} style={{ backgroundImage: `url(/um/${p.art}.webp)` }}>{p.text && <span><Own>{p.text}</Own></span>}</div>)}
              <h2 className="all">It is all in there.</h2>
              <div className="but"><h2>But one word will not come out in English.</h2><Sentence /></div>
              <div className="sayit">
                <div className="fat verb" aria-hidden="true">Say it</div>
                <div className="words"><div className="chest"><h2>Say it to Um.</h2><p>First mixed, any way it comes. Then only in English, so he finds your ums and gives you the words. All in English already? Once is enough.</p></div></div>
              </div>
            </div>

            <div className="night">
              <div className="stars" aria-hidden="true">{STARS.map(([x, y, r], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, animationDelay: `${i * 0.37}s` }} />)}</div>
              <Land art="nightfar" />
              <h1>You know the answer. <span>And then,</span></h1>
              <div className="fat long" aria-hidden="true"><span>u</span>{Array.from({ length: EMS }, (_, i) => <span key={i} className="em">m</span>)}</div>
              <div className="um" aria-hidden="true"><div className="shake"><Cast body="big" face={<Worried />} className="rise" style={{ position: "relative" }} /><i className="dive" /></div></div>
              <Land art="nightnear" />
              <div className="first"><Start big>Get past it</Start></div>
            </div>
          </div></section>

          <section className="tongues">
            <h2 className="sr">Eleven ways to talk: {[...TALK, ...MORE].join(", ")}</h2>
            {[TALK, MORE].map((row, r) => <div key={r} className={`fat run ${r ? "b" : "a"}`} aria-hidden="true">{[...row, ...row].map((l, i) => <span key={i}>{l}<Cast body="tiny" face={<Whispering />} style={{ position: "relative" }} /></span>)}</div>)}
            <p>Mix any of them with English, the way you talk to friends. Um and Bun answer the same way. The examiner asks in English, or your way if you want.</p>
          </section>

          <section className="jobs">
            <h2>Six Sarvam models.<br />One job each.</h2>
            <ol>{JOBS.map(([job, who]) => <li key={who} className="job"><i aria-hidden="true" /><span>{job}</span><b>{who}</b></li>)}</ol>
            <a href={`${REPO}#how-we-use-sarvam`} className="more">See how it is built</a>
          </section>

          <section className="never">
            <h2>What it will never do</h2>
            <ul>{NEVER.map((n) => <li key={n}><span>{n}<i aria-hidden="true" /></span></li>)}</ul>
            <p>It listens. Any subject, three minutes at a time, no account.</p>
            <Start big>Start talking</Start>
            <p className="watch"><Link href="/talk#show">Can’t talk right now? Watch it first</Link></p>
          </section>

        </main>

        <footer>
          <p>Your voice goes to Sarvam to be turned into text. Your stories stay on your phone.</p>
          <p>Made for the Sarvam Year-End Hackathon 2026. <a href={REPO}>Code on GitHub</a></p>
        </footer>
      </div>
    </MotionConfig></LazyMotion>
  );
}
