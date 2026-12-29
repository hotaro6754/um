"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Arrow, Back, BigMouth, Bun, Cast, Pause, Play, PlugFace, Relieved, Strict, Worried, u } from "@/components/faces";
import { Go, Own, Said, at, colours, type Go as Goto } from "@/components/kit";
import { art } from "@/lib/art";
import { hush } from "@/lib/client";
import { noise, type Who } from "@/lib/noise";

/** Every line here is from one real run about vaccines, see the README. Nothing is sent anywhere while it plays. */
const RUN = {
  own: "Memory cells ఆ virus-ని చాలా కాలం గుర్తుంచుకుంటాయి.",
  means: "Memory cells remember that virus for a long time.",
  word: { own: "గుర్తుంచుకుంటాయి", en: "remember" },
  bun: "antibodies special proteins అని చెప్పావు, అవి viruses ని ఎలా గుర్తిస్తాయి?",
  bunMeans: "You said antibodies are special proteins. How do they recognise viruses?",
  wrong: "…by keeping a small copy of the virus in their own cell.",
  exam: "If memory cells do not hold the virus itself, what exactly do they keep to recognise the invader next time?",
};

type Scene = { bg: string; fg?: string; ms: number; who?: Who; /** How long a mouth moves, from when. */ says?: [number, number]; title: [string, string]; /** Under the title. */ text?: ReactNode; /** Behind it. */ view?: ReactNode };
const Small = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <p className="in" style={{ fontSize: "max(15px, calc(var(--u) * 17))", lineHeight: 1.28, opacity: 0.86, ...style }}>{children}</p>;
const Plug = ({ className }: { className: string }) => <span className={`cast ${className}`} aria-hidden="true" style={{ position: "relative", display: "inline-block", width: "2.73em", height: "1em", verticalAlign: "-.12em", backgroundImage: art("plug") }}><svg viewBox="0 0 112 41" fill="none"><PlugFace w={112} /></svg></span>;

const SCENES: Scene[] = [
  { bg: "ink", fg: "milk", ms: 6500, who: "um", title: ["Say it your way.", "Mixed is fine."], view: <>
    <Cast body="talk" face={<BigMouth />} className="body" style={at(-80, 190)} />
    <div className="abs" style={{ ...at(62, 424), width: u(266), height: u(150), display: "grid", placeItems: "center", textAlign: "center", color: "var(--milk)", fontSize: "max(17px, calc(var(--u) * 20))", lineHeight: 1.25, letterSpacing: "-.02em" }}><div><Said text={RUN.own} from={6} /><Small style={{ marginTop: 8, fontSize: 15, animationDelay: "1.8s" }}>{RUN.means}</Small></div></div>
  </> },
  { bg: "paper", ms: 7500, who: "um", title: ["Now only in English.", "One word is stuck."], text: <>
    <p style={{ marginTop: u(26), fontSize: u(38), letterSpacing: "-.045em", lineHeight: 1.17 }}>The memory cells <span style={{ position: "relative", whiteSpace: "nowrap" }}><span className="late">{RUN.word.en}</span><span className="abs" style={{ left: 0, bottom: 0 }}><Plug className="leaves" /></span></span> the virus.</p>
    <p className="in" style={{ display: "inline-flex", alignItems: "center", gap: 9, marginTop: u(22), padding: "9px 18px", borderRadius: 24, background: "var(--ink)", color: "var(--milk)", animationDelay: "1.5s" }}><Own>{RUN.word.own}</Own><Arrow /><b style={{ color: "var(--yellow)", fontWeight: 600 }}>{RUN.word.en}</b></p>
    <Small style={{ marginTop: 12, animationDelay: "2.1s" }}>Um gives only that word. You say the rest.</Small>
  </>, view: <Cast body="big" face={<Relieved />} className="rise" scale={0.8} style={at(-2, 470)} /> },
  { bg: "yellow", ms: 7500, who: "bun", says: [500, 3200], title: ["Teach it to Bun.", "He finds the gap."], text: <>
    <p style={{ marginTop: u(20), fontSize: u(25), lineHeight: 1.24, letterSpacing: "-.03em", fontWeight: 600 }}><Said text={RUN.bun} from={5} /></p>
    <Small style={{ marginTop: 8, animationDelay: "1.6s" }}>{RUN.bunMeans}</Small>
  </>, view: <Bun up={0.45} mood="lost" y={330} scale={0.86} /> },
  { bg: "green", fg: "milk", ms: 8000, who: "professor", says: [1500, 4200], title: ["Then the examiner.", "He pushes back."], text: <>
    <Small style={{ marginTop: u(20) }}>You said: “{RUN.wrong}”</Small>
    <p style={{ marginTop: u(12), fontSize: u(24), lineHeight: 1.16, letterSpacing: "-.035em", fontWeight: 550, color: "var(--yellow)" }}><Said text={RUN.exam} from={18} /></p>
  </>, view: <Cast body="examiner" face={<Strict />} className="rise" scale={0.86} style={at(49, 410)} /> },
  { bg: "blue", ms: 6500, who: "um", title: ["Tomorrow, your", "um comes back."], text: <>
    <p style={{ marginTop: u(22), fontSize: u(54) }}><Plug className="wiggle" /></p>
    <p style={{ marginTop: u(16), fontSize: u(25), lineHeight: 1.3, letterSpacing: "-.02em", fontWeight: 600 }}><Own>{RUN.own}</Own></p>
    <Small style={{ marginTop: 10 }}>He shows only your own words. Can you say it in English now, with no help?</Small>
    <Small style={{ marginTop: 12, fontSize: 15, animationDelay: "1.2s" }}>These lines come from a real run, shortened. The student was a computer voice.</Small>
  </>, view: <Cast body="big" face={<Worried />} className="rise" scale={0.8} style={at(-2, 540)} /> },
];

/** Thirty-five seconds of the whole idea, for someone who can't talk out loud right now. */
export function Show({ go, ready }: { go: Goto; /** They already told Um their name. */ ready: boolean }) {
  const [i, setI] = useState(0), [stopped, setStopped] = useState(false);
  const spent = useRef(0), x0 = useRef(0), s = SCENES[i], last = i === SCENES.length - 1;
  const to = useCallback((n: number) => { spent.current = 0; setI(Math.max(0, Math.min(SCENES.length - 1, n))); }, []);
  const leave = () => go(ready ? { name: "home" } : { name: "setup" }, true);

  // One clock for the scene, so a pause keeps the time that is left.
  useEffect(() => {
    if (stopped || last) return;
    const id = setInterval(() => { if (!document.hidden && (spent.current += 100) >= SCENES[i].ms) to(i + 1); }, 100);
    return () => clearInterval(id);
  }, [i, stopped, last, to]);
  useEffect(() => {
    const { who, says } = SCENES[i], root = document.documentElement;
    const hello = who && setTimeout(() => noise("hello", who), 350);
    let raf = 0, from = 0;
    if (says && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const step = (t: number) => {
        from ||= t;
        const now = t - from, on = now > says[0] && now < says[1];
        if (on) { root.dataset.speaking = "show"; root.style.setProperty("--v", Math.abs(Math.sin(now / 70) * Math.sin(now / 190)).toFixed(2)); }
        else delete root.dataset.speaking;
        if (now < says[1]) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    return () => { clearTimeout(hello || 0); cancelAnimationFrame(raf); if (root.dataset.speaking === "show") hush(); };
  }, [i]);

  return (
    <main className={`s ${stopped ? "still" : ""}`} style={{ ...colours(s.bg, s.fg), touchAction: "pan-y", transition: "background .35s" }}
      onPointerDown={(e) => { x0.current = e.clientX; }}
      onPointerUp={(e) => { if ((e.target as Element).closest("button")) return; const d = e.clientX - x0.current, r = e.currentTarget.getBoundingClientRect(); to(i + (d > 50 || (d > -50 && e.clientX < r.left + r.width * 0.3) ? -1 : 1)); }}>
      <div key={i} className="abs" style={{ inset: 0 }} aria-live="polite">{s.view}
        <div className="abs" style={{ left: 26, right: 26, top: u(74) }}><h1 style={{ fontSize: `min(${u(41)}, 10.4vw)`, lineHeight: 1, whiteSpace: "nowrap" }}>{s.title[0]}<br />{s.title[1]}</h1>{s.text}</div>
      </div>
      <div className="top" style={{ right: 16 }}>
        <button className="round" aria-label="Back" onClick={() => go(ready ? { name: "home" } : { name: "intro", step: 0 }, true)}><Back /></button>
        <div className="dots" style={{ position: "static" }} role="img" aria-label={`Part ${i + 1} of ${SCENES.length}`}>{SCENES.map((_, n) => <i key={n} className={n === i ? "on" : ""} />)}</div>
        {last ? <button className="round" aria-label="Play again" onClick={() => { setStopped(false); to(0); }}><Play /></button> : <button className="round" aria-label={stopped ? "Go on" : "Pause"} onClick={() => setStopped(!stopped)}>{stopped ? <Play /> : <Pause />}</button>}
      </div>
      <Go onClick={leave} dark={s.bg !== "ink"} style={s.bg === "ink" ? { background: "var(--yellow)", color: "var(--ink)" } : undefined}>{ready ? "Now you try" : "Try it yourself"}</Go>
    </main>
  );
}
