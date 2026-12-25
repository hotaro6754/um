"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, useMotionValue, useSpring } from "motion/react";
import * as m from "motion/react-m";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";
import { Arrow, BigMouth, Bun, Cast, Listening, Strict, Whispering, Worried, type Mood, type Verdict } from "@/components/faces";
import { Own } from "@/components/kit";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const REPO = "https://github.com/hotaro6754/um";
const EMS = 15;

/** Sentences from our own test runs, and the word Um found for each. */
const STUCK = [
  { lang: "Telugu", before: "Every year the yield", own: "తగ్గుతుంది", en: "decreases" },
  { lang: "Hindi", before: "The", own: "फसल", en: "crop", after: "will not grow well at all" },
  { lang: "Marathi", before: "We can save our", own: "शेती", en: "farming" },
  { lang: "Odia", before: "The soil loses its", own: "ପ୍ରାକୃତିକ ଗୁଣ", en: "natural qualities" },
];
const SPOKEN = ["yield తగ్గుతుంది", "my father puts urea", "నేల acidic", "bacteria చనిపోతాయి", "vermicompost!"];
const TALK = ["Telugu", "Hindi", "Tamil", "Kannada"], MORE = ["Malayalam", "Marathi", "Odia", "English"];
const JOBS: [string, string][] = [
  ["Hears two languages in one breath", "Saaras v4"],
  ["Finds your ideas and asks what comes next", "Sarvam 105B"],
  ["Checks that, before you see it", "Prism"],
  ["Opens your notes at the right page", "Embeddings"],
  ["Reads photos and scans", "Document AI"],
  ["Gives all three a voice", "Bulbul v4 Flash"],
];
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

/** One of the three. A giant word, and whoever it belongs to standing in front of it. */
function Act({ name, word, title, children, more, talk }: { name: string; word: string; title: string; children: ReactNode; more: string; talk?: ReactNode }) {
  return (
    <section className={`act ${name}`}>
      <div className="pin"><div className="fit">
        <div className="fat verb" aria-hidden="true"><span>{word}</span></div>
        <div className="figure" aria-hidden="true">{children}</div>
        <div className="chest"><h3>{title}</h3><p>{more}</p></div>
        {talk && <div className="chat">{talk}</div>}
      </div></div>
    </section>
  );
}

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
    mm.add({ move: "(prefers-reduced-motion: no-preference)", fine: "(pointer: fine)" }, (ctx) => {
      if (!ctx.conditions?.move) return;
      const scrub = ctx.conditions.fine ? true : 0.6;
      const over = (trigger: string, start = "top top", end = "bottom bottom") => ({ trigger, start, end, scrub, invalidateOnRefresh: true });

      // 1. The um gets longer, and longer, until it is all there is.
      const ems = gsap.utils.toArray<HTMLElement>(".long .em");
      const tall = () => innerWidth < innerHeight;
      const line = box.current!.querySelector<HTMLElement>(".long")!, count = { m: 0 };
      let step = 0, end = 0;
      const measure = () => { step = ems[1].offsetLeft - ems[0].offsetLeft; end = line.offsetLeft + ems[0].offsetLeft + ems[0].offsetWidth; };
      measure();
      // The m's come out one at a time. The ones still to come wait behind the last.
      const stretch = () => {
        ems.forEach((el, i) => gsap.set(el, { x: (Math.min(i, count.m) - i) * step }));
        gsap.set(line, { x: -Math.max(0, end + count.m * step - innerWidth * (tall() ? 0.97 : 0.74)) });
      };
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { ...over(".hero"), onRefresh: () => { measure(); stretch(); } } })
        .fromTo(count, { m: 0 }, { m: EMS - 1, duration: 0.7, ease: "power1.in", onUpdate: stretch }, 0)
        .to(".hero h1", { yPercent: -90, opacity: 0, duration: 0.16, ease: "power1.in" }, 0.05)
        .to(".hero .first", { yPercent: 260, duration: 0.25, ease: "power1.in" }, 0.04)
        .to(".hero .um", { scale: () => (tall() ? 1 : 1.2), yPercent: () => (tall() ? 9 : 0), duration: 0.6, ease: "power1.in" }, 0)
        .fromTo(".hero .shake", { rotate: 0 }, { rotate: 5, repeat: 9, yoyo: true, duration: 0.06 }, 0.1)
        .fromTo(".flood", { scale: 0 }, { scale: 1, duration: 0.32, ease: "power2.in" }, 0.66);

      // 2. The headline arrives word by word.
      gsap.from(".idea .rise-word", { yPercent: 120, rotate: 7, stagger: 0.05, duration: 0.8, ease: "back.out(1.5)", scrollTrigger: { trigger: ".idea", start: "top 62%" } });

      // 3. Each of them is pushed back a little by the next one.
      gsap.utils.toArray<HTMLElement>(".act").forEach((act) => {
        const q = gsap.utils.selector(act);
        gsap.fromTo(q(".verb span"), { yPercent: 70, scaleY: 0.5 }, { yPercent: 0, scaleY: 1, ease: "none", scrollTrigger: { trigger: act, start: "top 85%", end: "top top", scrub } });
        if (!act.classList.contains("say")) gsap.fromTo(q(".pin"), { borderRadius: "44px 44px 0px 0px" }, { borderRadius: "0px 0px 0px 0px", ease: "none", scrollTrigger: { trigger: act, start: "top 25%", end: "top top", scrub } });
        gsap.fromTo(q(".figure"), { yPercent: 34 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: act, start: "top bottom", end: "top top", scrub } });
        if (!act.classList.contains("defend")) gsap.to(q(".fit"), { scale: 0.86, rotate: -2.5, ease: "none", scrollTrigger: { trigger: act, start: "bottom 200%", end: "bottom bottom", scrub } });
      });
      // Um: his mouth opens and everything comes out, in any order.
      const say = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: over(".say", "top 40%", "bottom 210%") });
      say.fromTo(".say .jaw", { scaleY: 0.12 }, { scaleY: 1, duration: 0.45, ease: "back.out(1.4)" }, 0)
        .fromTo(".say .chest", { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.36);
      gsap.utils.toArray<HTMLElement>(".spoken").forEach((el, i) => say.from(el, { left: "50%", top: "62%", scale: 0, rotate: i % 2 ? 60 : -60, duration: 0.42, ease: "power2.out" }, 0.12 + i * 0.1));
      ScrollTrigger.create({ trigger: ".explain", start: "top 30%", end: "bottom 200%", onUpdate: ({ progress: p }) => setBun(p < 0.28 ? "listening" : p < 0.68 ? "lost" : "happy") });
      ScrollTrigger.create({ trigger: ".defend", start: "top 30%", end: "bottom bottom", onUpdate: ({ progress: p }) => setExam(p < 0.3 ? 0 : p < 0.66 ? 1 : 2) });

      // 4. The languages pass by.
      gsap.fromTo(".run.a", { xPercent: 0 }, { xPercent: -42, ease: "none", scrollTrigger: over(".tongues", "top bottom", "bottom top") });
      gsap.fromTo(".run.b", { xPercent: -42 }, { xPercent: 0, ease: "none", scrollTrigger: over(".tongues", "top bottom", "bottom top") });

      // 5. One job at a time.
      gsap.utils.toArray<HTMLElement>(".job").forEach((el) => gsap.fromTo(el.querySelector("i"), { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 88%", end: "top 52%", scrub } }));

      // 6. Three things, crossed out.
      gsap.utils.toArray<HTMLElement>(".never li").forEach((el) => gsap.fromTo(el.querySelector("i"), { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: "power3.inOut", scrollTrigger: { trigger: el, start: "top 60%", toggleActions: "play none none reverse" } }));

      // 7. They stand up for you.
      gsap.from(".end .stand", { yPercent: 75, stagger: 0.12, duration: 1, ease: "back.out(1.4)", scrollTrigger: { trigger: ".end .trio", start: "top 82%" } });
    }, box);
    // The letters are measured, so measure again once the real ones are here.
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => mm.revert();
  }, { scope: box });

  const words = (t: string) => t.split(" ").map((w, i) => <span key={i}><span className="clip"><span className="rise-word">{w}</span></span>{" "}</span>);

  return (
    <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">
      <div className="site" ref={box}>
        <header className="bar">
          <a href="#top" className="fat mark" aria-label="Um, back to the top">um</a>
          <nav><a href={REPO} className="code">GitHub</a><Start>Start</Start></nav>
        </header>

        <main>
          <section className="hero" id="top">
            <div className="pin"><div className="fit">
              <h1>You know the answer. <span>And then,</span></h1>
              <div className="fat long" aria-hidden="true"><span>u</span>{Array.from({ length: EMS }, (_, i) => <span key={i} className="em">m</span>)}</div>
              <div className="um" aria-hidden="true"><div className="shake"><Cast body="big" face={<Worried />} className="rise" style={{ position: "relative" }} /></div></div>
              <div className="first"><Start big>Get past it</Start></div>
            </div><div className="flood" aria-hidden="true" /></div>
          </section>

          <section className="idea">
            <h2>{words("The idea was there. The English word was not.")}</h2>
            <Sentence />
          </section>

          <Act name="say" word="Say it" title="Say it to Um." more="First mixed, any way it comes. Then only in English. Where you got stuck, he gives you the words."
            talk={SPOKEN.map((s, i) => <span key={s} className={`spoken s${i}`}><Own>{s}</Own></span>)}>
            <Cast body="talk" face={<BigMouth />} style={{ position: "relative" }} />
          </Act>

          <Act name="explain" word="Explain" title="Explain it to Bun." more="He knows only what you told him. If he gets it, anyone will."
            talk={<AnimatePresence mode="wait">{bun === "listening" ? null : bun === "lost" ? <Bubble k="lost">Wait. What really makes the soil acidic when there is too much urea?</Bubble> : <Bubble k="got">Now I get it.</Bubble>}</AnimatePresence>}>
            <Bun up={bun === "lost" ? 0 : bun === "happy" ? 1 : 0.75} mood={bun} x={-24} className={bun === "happy" ? "cheer" : ""} />
          </Act>

          <Act name="defend" word="Defend" title="Defend it to the examiner." more="He reads what you said, or your PDF, before he asks. Every question comes from your last answer."
            talk={<AnimatePresence mode="wait">{exam === 0 ? <Bubble k="q">What is the right amount of cow dung for your land?</Bubble> : exam === 1 ? <Bubble k="s" mine>Can you tell me how many kilo is good for one bigha?</Bubble> : <Bubble k="a">The amount depends on your soil test and the crop you grow.</Bubble>}</AnimatePresence>}>
            <Cast body="examiner" face={<Strict look={look} />} style={{ position: "relative" }} />
          </Act>

          <section className="tongues">
            <h2 className="sr">Eight ways to talk: {[...TALK, ...MORE].join(", ")}</h2>
            {[TALK, MORE].map((row, r) => <div key={r} className={`fat run ${r ? "b" : "a"}`} aria-hidden="true">{[...row, ...row].map((l, i) => <span key={i}>{l}<Cast body="tiny" face={<Whispering />} style={{ position: "relative" }} /></span>)}</div>)}
            <p>Mix any of them with English, the way you talk to friends. All three answer the same way.</p>
          </section>

          <section className="jobs">
            <h2>Six Sarvam models.<br />One job each.</h2>
            <ol>{JOBS.map(([job, who]) => <li key={who} className="job"><i aria-hidden="true" /><span>{job}</span><b>{who}</b></li>)}</ol>
            <a href={`${REPO}#how-we-use-sarvam`} className="more">See how it is built</a>
          </section>

          <section className="never">
            <h2>What it will never do</h2>
            <ul>{NEVER.map((n) => <li key={n}><span>{n}<i aria-hidden="true" /></span></li>)}</ul>
          </section>

          <section className="end">
            <h2>Say it badly here first.</h2>
            <p>Any subject. No account. One minute at a time.</p>
            <Start big>Start talking</Start>
            <div className="trio" aria-hidden="true">
              <div className="stand e"><Cast body="examiner" face={<Strict look="impressed" />} style={{ position: "relative" }} /></div>
              <div className="stand b"><Cast body="ears" face={<Listening />} className="breathe" style={{ position: "relative" }} /></div>
              <div className="stand u"><Cast body="big" face={<Worried />} className="eager" style={{ position: "relative" }} /></div>
            </div>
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
