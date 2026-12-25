"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Arrow, Back, BigMouth, Bun, Bye, Cast, Check, Cross, Home as HomeIcon, Listening, Mic, Pages, Peeking, Pleased, PlugFace, Pushing, Sheet, Sound, Spitting, Strict, Whispering, Worried, u } from "@/components/faces";
import { EMPTY, forget, load, post, save, saidCount, speak, umsGone, wake } from "@/lib/client";
import { LANGUAGES, lang, phrases } from "@/lib/languages";
import { gained, known, nextLevel, quadrant, retestDue, saidInEnglish, saidNow, splitEnglish, stuck, takeOf, today } from "@/lib/logic";
import { QUESTIONS, SUBJECTS } from "@/lib/questions";
import type { LangCode, Line, Point, Session, State, Subject, Take, TakeKind, Verdicts } from "@/lib/types";
import { noise, setQuiet, poke, type Who } from "@/lib/noise";
import { useLine, useTake } from "@/lib/useTake";
import { listenFor } from "@/lib/words";
import { Go, Letters, Said, at, colours, newId, patch, type Change, type Go as Goto, type P, type View } from "@/components/kit";
import { Ears, Explain } from "./bun";
import { Bring, Defend, ReportScreen, Stand } from "./report";


/* ---------- Onboarding ---------- */
function Intro({ step, go }: { step: 0 | 1 | 2; go: Goto }) {
  const next = () => go(step === 2 ? { name: "setup" } : { name: "intro", step: (step + 1) as 1 | 2 });
  const x0 = useRef(0);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { x0.current = e.clientX; },
    onPointerUp: (e: React.PointerEvent) => { const d = e.clientX - x0.current; if (d < -60) next(); else if (d > 60 && step) history.back(); },
  };
  const dots = <div className="dots" aria-label={`Page ${step + 1} of 3`}>{[0, 1, 2].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>;
  if (step === 0) return (
    <main className="s" style={{ ...colours("green", "milk"), touchAction: "pan-y" }} {...swipe}>
      {dots}
      <h1 className="abs" style={{ left: 26, top: u(54), fontSize: u(61) }}>You know<br />the answer.</h1>
      <p className="abs" style={{ left: 28, top: u(182), fontSize: u(27), letterSpacing: "-.02em", color: "#a9d3c4" }}>And then,</p>
      <div className="abs fat drop" style={{ ...at(14, 210), fontSize: u(232), color: "var(--yellow)" }}><Letters text="um" from={8} /></div>
      <Cast body="big" face={<Worried />} className="rise" style={at(-52, 372)} />
      <Go onClick={next}>Get past it</Go>
    </main>
  );
  if (step === 1) return (
    <main className="s" style={{ ...colours("paper"), touchAction: "pan-y" }} {...swipe}>
      {dots}
      <h1 className="sr">Say it messy first</h1>
      <div aria-hidden="true">
        <div className="abs fat drop" style={{ ...at(16, 60), fontSize: u(130) }}><Letters text="Say it" /></div>
        <div className="abs fat drop" style={{ ...at(16, 169), fontSize: u(131), letterSpacing: "-.035em", color: "var(--green)" }}><Letters text="messy" from={5} tilt={[[-5, 2], [7, -4], [-9, 4], [12, 8], [17, 20]]} /></div>
        <Cast body="push" face={<Pushing />} className="shove" style={at(60, 350)} />
        <div className="abs fat drop first" style={{ ...at(16, 546), fontSize: u(134) }}><Letters text="first" from={9} tilt={[[-4, 6], [0, 2], [2, 0], [4, 3], [8, 9]]} /></div>
      </div>
      <Go onClick={next} dark={false} style={{ background: "var(--yellow)" }}>Half sentences are fine</Go>
    </main>
  );
  return (
    <main className="s" style={{ ...colours("yellow"), touchAction: "pan-y" }} {...swipe}>
      {dots}
      <h1 className="abs" style={{ left: 26, top: u(54), fontSize: u(61) }}>Then tell<br />someone<br />all ears.</h1>
      <div className="rise abs" style={{ inset: 0 }}>
        <Cast body="ears" face={<Listening />} style={at(-24, 228)} />
        <Cast body="tiny" face={<Whispering />} className="hop" style={at(142, 386)} />
      </div>
      <Go onClick={next}>Start</Go>
    </main>
  );
}

function Setup({ state, go, change }: P) {
  const [name, setName] = useState(state.profile?.name ?? "");
  const [code, setCode] = useState<LangCode>(state.profile?.lang ?? "te");
  const open = LANGUAGES.filter((l) => l.open);
  const [sure, setSure] = useState(false);
  const wipe = async () => {
    if (!sure) return setSure(true);
    await forget();
    location.assign("/");
  };
  const done = () => {
    change((s) => ({ ...s, profile: { name: name.trim(), lang: code, subject: "os", createdAt: Date.now(), ...(s.profile && { subject: s.profile.subject }) } }));
    go({ name: "home" }, true);
  };
  return (
    <main className="s scroll" style={colours("blue")}>
      <div style={{ padding: `${"max(26px, env(safe-area-inset-top))"} 26px 120px` }}>
        <label htmlFor="name" style={{ fontSize: 20, fontWeight: 550, display: "block", marginTop: u(26) }}>I’m Um. And you are?</label>
        <input id="name" className="name" value={name} maxLength={24} autoComplete="given-name" enterKeyHint="done" placeholder="Your name" onChange={(e) => setName(e.target.value)} />
        <h1 style={{ fontSize: u(46), marginTop: u(40) }}>Which language do you think in?</h1>
        <div role="radiogroup" aria-label="Language" style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
          {open.map((l) => {
            const on = l.code === code;
            return <button key={l.code} role="radio" aria-checked={on} onClick={() => setCode(l.code)} className="press" style={{ height: u(76), borderRadius: 30, background: on ? "var(--ink)" : "#fff", color: on ? "var(--milk)" : "var(--ink)", textAlign: "left", padding: "0 20px", fontSize: u(27), fontWeight: 500, letterSpacing: "-.045em", transition: "background .25s, color .25s, scale .25s var(--spring)" }}>{l.english}</button>;
          })}
          <span key={code} className="hop" style={{ position: "relative", height: u(76) }}><Cast body="tiny" face={<Bye />} scale={0.86} style={{ left: 18, bottom: 0 }} /></span>
        </div>
        {state.profile && <button className="row" role="switch" aria-checked={!state.quiet} onClick={() => change((s) => ({ ...s, quiet: !s.quiet }))} style={{ marginTop: 26, borderBottom: "2px solid" }}><b>Voices and sounds</b><span style={{ fontWeight: 600 }}>{state.quiet ? "Off" : "On"}</span></button>}
        {state.profile && <button onClick={wipe} style={{ minHeight: 48, marginTop: 14, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>{sure ? "Tap again to delete everything" : "Delete everything on this phone"}</button>}
      </div>
      <div className="veil" />
      <Go onClick={done} disabled={!name.trim()} icon={<Arrow />} style={{ position: "fixed" }}>{state.profile && name.trim() ? "Save" : name.trim() ? `Nice to meet you, ${name.trim()}` : "Type your name first"}</Go>
    </main>
  );
}

/* ---------- Talking ---------- */
function TalkScreen({ title, hint, line, voice, hears, onTake, back }: { title: string; hint: string; line: string; voice: { lang?: LangCode }; hears: LangCode | "english"; onTake: (wav: Blob, text: string) => Promise<void>; back: () => void }) {
  const t = useTake(onTake, { who: "um", lang: hears, words: listenFor() });
  useLine(t, line, { ...voice, then: "listen" });
  return (
    <main ref={t.box} {...t.mood} className={`s talk ${t.phase === "chewing" ? "chew" : ""}`} style={colours("ink", "milk")}>
      <div className="top" style={{ right: 16 }}>
        <button className="round" aria-label="Back" onClick={back}><Back /></button>
        {t.phase === "idle" && <button className="round" aria-label="Hear Um again" onClick={() => void t.say(line, { ...voice, then: "listen" })}><Sound /></button>}
      </div>
      <h1 className="abs" style={{ left: 34, right: 34, top: u(30), height: u(92), display: "grid", placeItems: "center", textAlign: "center", fontSize: title.length > 52 ? "max(20px, calc(var(--u) * 24))" : u(30), lineHeight: 1.04, letterSpacing: "-.035em" }}><span style={{ maxWidth: u(270) }}>{title}</span></h1>
      <Cast body="talk" face={<BigMouth />} className="body" style={at(-80, 122)} />
      <div className="abs hint" style={{ ...at(62, 356), width: u(266), height: u(150), display: "grid", placeItems: "center", textAlign: "center", color: "var(--milk)", fontSize: "max(17px, calc(var(--u) * 21))", letterSpacing: "-.025em", lineHeight: 1.18 }} aria-live="polite">
        {t.phase === "idle" && <p><Said text={hint} /></p>}
        {t.phase === "on" && <div style={{ color: "var(--yellow)" }}>
          <div className="bars" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => <i key={i} />)}</div>
          <p style={{ color: "var(--milk)", marginTop: 10 }}>{t.waiting ? "Is that all?" : t.heard ? <><span data-clock>0:00</span> of 0:30</> : "Take your time"}</p>
        </div>}
        {t.phase === "error" && <div><p style={{ fontSize: 18 }}>{t.error}</p>{t.again && <button onClick={t.again} style={{ marginTop: 10, padding: "10px 20px", borderRadius: 30, background: "var(--yellow)", color: "var(--ink)", fontWeight: 600 }}>Send it again</button>}</div>}
      </div>
      {t.phase !== "chewing"
        ? <button className={`mic abs ${t.phase === "idle" ? "wait" : ""}`} style={at(151, 596)} onClick={t.tap} disabled={t.asking} aria-label={t.phase === "on" ? "Stop recording" : "Start recording"}>{t.phase === "on" ? <i /> : <Mic size={34} />}</button>
        : <p className="abs" role="status" style={{ left: 0, right: 0, top: u(520), textAlign: "center", color: "var(--ink)", fontSize: u(30), fontWeight: 600, letterSpacing: "-.04em" }}>Chewing on it</p>}
    </main>
  );
}

const PROJECT = "Tell me about one project you did.";

/** First take, in the student's own language. What they say becomes the answer key. */
function Tell({ state, go, change, question }: P & { question?: string }) {
  const code = state.profile!.lang;
  const q = QUESTIONS.find((x) => x.id === question);
  const onTake = useCallback(async (_: Blob, text: string) => {
    let title = q?.title ?? "", points: Point[], verdicts: Verdicts;
    if (q) {
      points = q.ideas.map((en, i) => ({ id: `p${i + 1}`, own: "", en }));
      verdicts = (await post<{ verdicts: Verdicts }>("/api/check", { points, question: q.text, text })).verdicts;
    } else {
      const r = await post<{ title: string; points: Point[] }>("/api/points", { text, lang: code });
      if (r.points.length < 2) throw new Error("Tell me a bit more. What does it do, and how did you make it?");
      ({ title, points } = r);
      verdicts = Object.fromEntries(points.map((p) => [p.id, "said"]));
    }
    const s: Session = { id: newId(), createdAt: Date.now(), lang: code, topic: q?.subject ?? "project", questionId: q?.id, title: title || "My project", question: q?.text ?? PROJECT, points, lines: {}, takes: [{ kind: "own", text, at: Date.now(), verdicts }] };
    change((st) => ({ ...st, sessions: [s, ...st.sessions] }));
    go({ name: "between", id: s.id }, true);
  }, [change, code, go, q]);
  const p = phrases(code);
  return <TalkScreen title={q?.text ?? PROJECT} hint={`Speak ${lang(code).english}. Mix in English, stop, start again. All fine.`} line={q ? p.subjectLead : p.projectQuestion} voice={{ lang: code }} hears={code} onTake={onTake} back={() => go({ name: "home" })} />;
}

function Between({ s, go, change }: P & { s: Session }) {
  const n = known(s).length;
  if (!n) return (
    <main className="s" style={colours("blue")}>
      <h1 className="abs" style={{ left: 26, right: 26, top: u(64), fontSize: u(61) }}>This one is new to you.</h1>
      <p className="abs" style={{ left: 28, right: 50, top: u(200), fontSize: 20 }}>So it isn’t your English. Read the {s.points.length} ideas, then tell me again.</p>
      <Cast body="big" face={<Worried />} className="rise" style={at(-52, 330)} />
      <Go onClick={() => go({ name: "story", id: s.id }, true)}>Show me the ideas</Go>
    </main>
  );
  return <Know s={s} n={n} go={go} change={change} />;
}

/** The ideas come out of Um's mouth one by one. */
function Know({ s, n, go, change }: Omit<P, "state"> & { s: Session; n: number }) {
  const [count] = useState(n);
  useEffect(() => { const ids = Array.from({ length: count }, (_, i) => setTimeout(() => noise("pop"), 480 + i * 340)); return () => ids.forEach(clearTimeout); }, [count]);
  const start = <Go onClick={() => go({ name: "talk", id: s.id, kind: "english" }, true)} icon={<Mic />}>Now say it in English</Go>;
  if (s.topic === "project") return (
    <main className="s" style={colours("blue")}>
      <div className="abs fat drop" style={{ ...at(16, 22), fontSize: u(210), letterSpacing: "-.04em" }}><Letters text={String(n)} /></div>
      <h1 className="abs" style={{ left: `calc(50% + var(--u) * ${n > 9 ? 50 : -30})`, right: 20, top: u(66), fontSize: u(34), letterSpacing: "-.045em" }}>{n === 1 ? "thing" : "things"} you clearly know.</h1>
      <div className="abs scroll" style={{ left: 0, right: 0, top: u(222), bottom: 92, padding: "0 24px 90px" }}>
        <p style={{ marginBottom: 12 }}>Your words. Throw out anything I misheard.</p>
        {s.points.map((p, i) => (
          <div key={p.id} className="row spit" style={{ padding: "6px 0", "--i": i } as CSSProperties}>
            <span style={{ fontSize: 21, letterSpacing: "-.03em", lineHeight: 1.12 }}>{p.own}</span>
            {n > 1 && <button className="round" aria-label={`I didn’t say: ${p.own}`} onClick={() => { noise("tap"); change(patch(s.id, (x) => ({ ...x, points: x.points.filter((y) => y.id !== p.id) }))); }}><Cross /></button>}
          </div>))}
      </div>
      <Cast body="peek" face={<Spitting />} className="gulp" scale={0.9} style={{ right: 26, bottom: 46, "--n": count } as CSSProperties} />
      {start}
    </main>
  );
  return (
    <main className="s" style={colours("blue")}>
      <div className="abs fat drop" style={{ ...at(16, 60), fontSize: u(330), letterSpacing: "-.04em" }}><Letters text={String(n)} /></div>
      <h1 className="abs" style={{ left: 26, right: 26, top: u(352), fontSize: u(47) }}>of {s.points.length} ideas. You clearly know {n === 1 ? "it" : "them"}.</h1>
      {start}
    </main>
  );
}

function Talk({ s, kind, go, change }: P & { s: Session; kind: TakeKind }) {
  const left = s.points.filter((p) => stuck(s).includes(p.id));
  const onTake = useCallback(async (_: Blob, heard: string) => {
    const { english, slipped } = kind === "own" ? { english: heard, slipped: [] } : splitEnglish(heard);
    const { verdicts } = await post<{ verdicts: Verdicts }>("/api/check", { strict: s.topic === "report", points: s.points, question: s.question, text: english });
    const take: Take = { kind, text: english, at: Date.now(), verdicts, ...(slipped.length && { slipped }) };
    change((st) => {
      const nst = patch(s.id, (x) => ({ ...x, takes: [...x.takes, take] }))(st);
      if (kind !== "english" || s.topic === "project" || s.topic === "report") return nst;
      const now = nst.sessions.find((x) => x.id === s.id)!;
      return { ...nst, levels: { ...nst.levels, [s.topic]: nextLevel(nst.levels[s.topic], quadrant(now)) } };
    });
    go({ name: "story", id: s.id }, true);
  }, [s, kind, change, go]);
  const hint = kind === "own" ? `Now in ${lang(s.lang).english}. Mix in English words. I only want the idea.` : kind === "retry" ? left[0]?.own ? `Your words were: ${left.map((p) => p.own).slice(0, 2).join(", ")}. Now your own English.` : "No reading. Say the idea in your own English." : kind === "retest" ? "No help today. Just you." : "Broken English counts. I only listen for your points.";
  return <TalkScreen title={kind === "retry" ? "Say what’s still stuck" : s.question} hint={hint} line={hint} voice={{}} hears={kind === "own" ? s.lang : "english"} onTake={onTake} back={() => s.topic === "report" && kind === "own" ? go({ name: "defend", report: s.reportId!, n: s.item! }) : go({ name: kind === "english" ? "between" : "story", id: s.id })} />;
}

/* ---------- The story, with ums where words are missing ---------- */
function Story({ s, state, go, change }: P & { s: Session }) {
  const out = saidNow(s), left = stuck(s), knows = new Set(known(s));
  const last = s.takes.at(-1)!;
  const fresh = new Set(last.kind !== "retry" ? [] : gained(s, last));
  const jumps = fresh.size;
  useEffect(() => { if (!jumps) return; const id = setTimeout(() => noise(left.length ? "hello" : "happy", "um"), 380); return () => clearTimeout(id); }, [jumps, left.length]);
  const [pick, setPick] = useState(left[0]);
  const cur = s.points.find((p) => p.id === pick && left.includes(p.id)) ?? s.points.find((p) => left.includes(p.id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const line: Line | undefined = cur && s.lines[cur.id];
  const help = async () => {
    setBusy(true); setErr("");
    try {
      const { lines } = await post<{ lines: Record<string, Line> }>("/api/help", { lang: s.lang, points: s.points.filter((p) => left.includes(p.id)) });
      change(patch(s.id, (x) => ({ ...x, lines: { ...x.lines, ...lines } })));
      if (cur && lines[cur.id]) void speak(lines[cur.id].en, { voice: "um" });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const chars = s.points.reduce((n, p) => n + (out.has(p.id) ? p.en.length : 12), 0);
  // Speech can be misheard. The student decides what they said.
  const drop = () => change(patch(s.id, (x) => ({ ...x, points: x.points.filter((p) => p.id !== cur!.id) })));
  const unread = s.points.filter((p) => !knows.has(p.id) && !out.has(p.id)).length;
  const begin = takeOf(s, "english")?.verdicts ?? {}, first = s.points.filter((p) => begin[p.id] === "said").length;
  const nextUp = s.topic === "report" ? { name: "report" as const, report: s.reportId! } : state.chats.some((c) => c.from === s.id && c.final) ? { name: "examiner" as const, id: s.id } : { name: "bun" as const, from: s.id };
  return (
    <main className="s" style={colours("paper")}>
      <div className="top">
        <button className="round" aria-label="Home" onClick={() => go(s.topic === "report" ? nextUp : { name: "home" })}><Back /></button>
        <span style={{ color: left.length ? "var(--red)" : "var(--green)" }}>{left.length ? `${left.length} ${left.length === 1 ? "um" : "ums"} left` : unread ? `${unread} not heard yet` : "No ums left"}</span>
      </div>
      <div className="abs scroll" style={{ left: 0, right: 0, top: "calc(max(12px, env(safe-area-inset-top)) + 52px)", bottom: cur ? 262 : 180, padding: "4px 22px 24px" }}>
        <h1 className="sr">{s.title}, in English</h1>
        <p style={{ fontSize: `max(25px, calc(var(--u) * ${chars > 190 ? 31 : chars > 140 ? 35 : 40}))`, letterSpacing: "-.045em", lineHeight: 1.17 }}>
          {s.points.map((p, i) => {
            if (fresh.has(p.id)) return <span key={p.id} style={{ position: "relative" }}><span className="fresh">{p.en.replace(/([^.!?])$/, "$1.")} </span>
              <span className="cast leap" aria-hidden="true" style={{ width: "2.73em", height: "1em", backgroundImage: "url(/um/plug.webp)", "--i": i } as CSSProperties}><svg viewBox="0 0 112 41" fill="none"><PlugFace w={112} /></svg></span></span>;
            if (out.has(p.id)) return <span key={p.id}>{p.en.replace(/([^.!?])$/, "$1.")} </span>;
            if (!knows.has(p.id)) return <span key={p.id} style={{ opacity: 0.42 }}>{p.en.replace(/([^.!?])$/, "$1.")} </span>;
            const wide = p.en.length > 34, w = wide ? 214 : 112;
            return <span key={p.id}><button className="plug" aria-pressed={cur?.id === p.id} aria-label={`Stuck: ${p.own || p.en}`} onClick={() => { noise("tap"); setPick(p.id); }} style={{ width: `${w / 41}em`, "--i": i } as CSSProperties}>
              <span className="cast" aria-hidden="true" style={{ inset: 0, backgroundImage: `url(/um/plug${wide ? "wide" : ""}.webp)` }}><svg viewBox={`0 0 ${w} 41`} fill="none"><PlugFace w={w} /></svg></span>
            </button> </span>;
          })}
        </p>
        {unread > 0 && <p style={{ marginTop: 14 }} className="soft">I didn’t hear the grey lines{s.topic === "report" ? `, not even in ${lang(s.lang).english}` : ""}.</p>}
      </div>
      {cur ? (
        <section className="abs dark" style={{ left: 10, right: 10, bottom: "max(10px, env(safe-area-inset-bottom))", borderRadius: 44, padding: "24px 14px 14px" }}>
          <div style={{ padding: "0 12px", minHeight: 92 }} aria-live="polite">
            <p style={{ color: "#b9ada2" }}>{line ? "Try it like this" : cur.from ? `You know this one. Page ${cur.page} says` : cur.own ? "What you said the first time" : "This one is stuck"}</p>
            <p style={{ fontSize: 25, letterSpacing: "-.035em", lineHeight: 1.1, marginTop: 6 }}>“{line?.en ?? (cur.from ? (cur.from.length > 76 ? `${cur.from.slice(0, 74)}…` : cur.from) : cur.own || cur.en)}”</p>
            {err && <p style={{ color: "var(--pink)", marginTop: 6 }}>{err}</p>}
          </div>
          <button className="press" onClick={() => go({ name: "talk", id: s.id, kind: "retry" })} style={{ width: "100%", height: 66, borderRadius: 34, marginTop: 14, background: "var(--pink)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 22px 0 26px", fontSize: 20, fontWeight: 600, letterSpacing: "-.015em", transition: "scale .25s var(--spring)" }}>Say it in English<Mic /></button>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 10px 0" }}>
            <button style={{ minHeight: 46, fontWeight: 600, color: "var(--yellow)" }} disabled={busy} onClick={line ? () => void speak(line.en, { voice: "um" }) : help}>{busy ? "One second" : line ? "Hear it" : "Easy line"}</button>
            {s.topic === "project" && s.points.length > 1 && <button style={{ minHeight: 46, minWidth: 46, color: "#cfc5bb" }} onClick={drop}>I didn’t say this</button>}
            <button style={{ minHeight: 46, minWidth: 46, color: "#cfc5bb" }} onClick={() => go(nextUp)}>Skip</button>
          </div>
        </section>
      ) : (
        <>
          <Cast body="tiny" face={<Bye />} className="hop" style={{ right: 34, bottom: 102 }} />
          <p className="abs" style={{ left: 26, bottom: 108, fontSize: 25, letterSpacing: "-.035em", lineHeight: 1.05 }}>{unread ? <>Read it twice.<br />Then tell me.</> : last.kind === "retest" ? <>A day later,<br />with no help.</> : first < s.points.length ? <>First try, {first} of {s.points.length}.<br />Now all of it.</> : <>That’s all of it.<br />In English.</>}</p>
          {unread ? <Go onClick={() => go(s.topic === "report" ? { name: "talk", id: s.id, kind: "own" } : { name: "tell", question: s.questionId })} icon={<Mic />}>I’ve read it. Try again</Go> : <Go onClick={() => go(nextUp)}>{nextUp.name === "report" ? "Back to my report" : nextUp.name === "examiner" ? "Face the examiner" : "Explain it to Bun"}</Go>}
        </>
      )}
    </main>
  );
}

/* ---------- Examiner ---------- */
function Examiner({ s, go, change }: P & { s: Session }) {
  const [err, setErr] = useState("");
  const q = s.professorQuestion, tried = takeOf(s, "professor");
  const [retry, setRetry] = useState(false);
  const done = retry ? undefined : tried, held = done?.held !== false;
  const answer = s.takes.findLast((t) => t.kind !== "own")?.text || s.points.map((p) => p.en).join(" ");
  const asked = useRef(false);
  const ask = useCallback(async () => {
    setErr("");
    try {
      const r = await post<{ question: string }>("/api/professor", { question: s.question, answer });
      change(patch(s.id, (x) => ({ ...x, professorQuestion: r.question })));
    } catch (e) { setErr((e as Error).message); }
  }, [answer, change, s.id, s.question]);
  useEffect(() => { if (!q && !asked.current) { asked.current = true; void ask(); } }, [q, ask]);
  const t = useTake(useCallback(async (_: Blob, text: string) => {
    const { english } = splitEnglish(text);
    const [{ verdicts }, { held }] = await Promise.all([
      post<{ verdicts: Verdicts }>("/api/check", { points: s.points, question: q, text: english }),
      post<{ held: boolean }>("/api/professor", { do: "judge", question: q, answer: english || "..." }),
    ]);
    change(patch(s.id, (x) => ({ ...x, takes: [...x.takes.filter((k) => k.kind !== "professor"), { kind: "professor", text: english, at: Date.now(), verdicts, held }] })));
    setRetry(false);
    noise(held ? "happy" : "sad", "professor");
  }, [change, q, s.id, s.points]), { who: "professor", lang: "english", words: listenFor(), asks: q, quick: 2 });
  useLine(t, !done && q, { then: "listen" });
  return (
    <Stand t={t} back={() => go({ name: "story", id: s.id })} look={done ? (held ? "impressed" : "unmoved") : q ? "asking" : "unmoved"} ready={!!q} sayit={done ? undefined : q}
      size={done ? 52 : q ? (q.length > 60 ? 34 : 40) : 52} title={done ? (held ? "Good. I believe you." : "That didn’t answer me.") : err || (q ?? "Hmm. Let me think of a hard one.")}
      note={done && (held ? <>You said: “{done.text.length > 90 ? `${done.text.slice(0, 88)}…` : done.text}”</> : <>I asked: {q} Give me one real reason.</>)}>
      {done && !held ? <><button className="abs" onClick={() => go({ name: "home" })} style={{ zIndex: 5, left: "50%", translate: "-50% 0", bottom: 94, minHeight: 48, padding: "0 22px", borderRadius: 30, background: "var(--ink)", color: "var(--milk)", fontWeight: 550 }}>Leave it for today</button><Go dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }} icon={<Mic />} onClick={() => setRetry(true)}>Answer again</Go></> : done ? <Go onClick={() => go({ name: "home" })} dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }}>Done</Go> : err ? <Go onClick={ask}>Ask me again</Go> : undefined}
    </Stand>
  );
}

/* ---------- Home ---------- */
function HomeScreen({ state, go }: P) {
  const gone = umsGone(state.sessions), said = saidCount(state.sessions);
  const n = gone || said, big = n ? String(n) : "Hi", digits = big.length;
  const now = today(state);
  const last = state.chats.find((c) => c.final);
  const um: { t: string; s: string; on: () => void } = now?.step === "retest" ? { t: "Say it again", s: `${now.session.title}, no help`, on: () => go({ name: "talk", id: now.session.id, kind: "retest" }) }
    : now?.step === "retry" ? { t: `${stuck(now.session).length} still stuck`, s: now.session.title, on: () => go({ name: "story", id: now.session.id }) }
    : { t: "Say it", s: "Messy, in any language", on: () => go({ name: "tell" }) };
  // They always ask what you want to talk about. Picking for you would be rude.
  const bun = { s: last ? `He got it: ${last.title}` : "Anything. He knows nothing", on: () => go({ name: "ears" }) };
  const exam = { s: "Project or PDF report", on: () => go({ name: "pick", subject: state.profile!.subject }) };
  const turn = now?.step === "friend" ? 1 : now?.step === "professor" ? 2 : 0;
  return (
    <main className="s" style={colours("paper")}>
      <h1 className="sr">{n || "No"} {gone ? "ums gone" : "things said in English"}. Who do you want to talk to?</h1>
      <div aria-hidden="true">
        <div className="abs fat drop" style={{ left: 18, top: u(30), fontSize: u(digits > 2 ? 140 : 190), letterSpacing: "-.02em" }}><Letters text={big} /></div>
        <p className="abs" style={{ left: u(digits === 1 ? 160 : digits === 2 ? 220 : 262), top: u(n ? 104 : 126), fontSize: u(n ? 28 : 46), letterSpacing: "-.045em", lineHeight: 1 }}>{!n ? state.profile!.name : gone ? <>{gone === 1 ? "um" : "ums"} out of<br />your way</> : <>{said === 1 ? "thing" : "things"} said<br />in English</>}</p>
      </div>
      {/* They stand on the bottom edge, so tall phones get more sky. */}
      <div className="abs" style={{ left: 0, right: 0, bottom: 0, height: u(780) }}>
      <button className="hang" onClick={() => { noise("hello", "professor"); exam.on(); }} style={{ ...at(174, 214), width: u(238), height: u(490) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 0 } as CSSProperties}><span className={`abs ${turn === 2 ? "eager" : ""}`} style={{ inset: 0 }}><Cast body="examiner" face={<Strict />} scale={0.7} style={{ left: 0, top: 0 }} />
          <h2 style={{ left: u(74), top: u(212), color: "#fff" }}>Defend it</h2><p style={{ left: u(74), right: u(26), top: u(243), color: "#fff" }}>{exam.s}</p></span></span>
      </button>
      <button className="hang" onClick={() => { noise("hello", "bun"); bun.on(); }} style={{ ...at(-34, 196), width: u(264), height: u(420) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 1 } as CSSProperties}><span className={`abs ${turn === 1 ? "eager" : ""}`} style={{ inset: 0 }}><span className="abs" style={{ left: 0, top: 0, width: u(390), transform: "scale(.6)", transformOrigin: "0 0" }}><Bun up={0.94} mood="listening" x={0} /></span>
          <h2 style={{ left: u(52), top: u(281) }}>Explain it</h2><p style={{ left: u(52), right: u(30), top: u(310) }}>{bun.s}</p></span></span>
      </button>
      <button className="hang" onClick={() => { noise("hello", "um"); um.on(); }} style={{ ...at(18, 552), width: u(356), height: u(504) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 2 } as CSSProperties}><span className={`abs ${turn === 0 ? "eager" : ""}`} style={{ inset: 0 }}><Cast body="big" face={<Worried />} scale={0.72} style={{ left: 0, top: 0 }} />
          <h2 style={{ left: u(34), top: u(162), fontSize: u(34) }}>{um.t}</h2><p style={{ left: u(35), right: u(40), top: u(199) }}>{um.s}</p></span></span>
      </button>
      </div>
      <div className="top" style={{ left: "auto", right: 14, gap: 2 }}>
        {um.t !== "Say it" && <button className="round" aria-label="Tell a new story" onClick={() => go({ name: "tell" })}><Mic /></button>}
        <button className="round" aria-label="Your stories" onClick={() => go({ name: "stories" })}><Pages /></button>
      </div>
    </main>
  );
}

function Stories({ state, go }: P) {
  return (
    <main className="s" style={colours("blue")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 60px" }}>
        <h1 style={{ fontSize: u(61), marginBottom: 26 }}>Your stories</h1>
        {state.reports.map((r) => <button key={r.id} className="row" onClick={() => go({ name: "report", report: r.id })}><span><b>{r.title}</b><br />{r.items.length} questions from your report</span><Arrow /></button>)}
        {state.chats.filter((c) => c.final || c.asked.length || c.back).map((c) => <button key={c.id} className="row" onClick={() => go({ name: "bun", id: c.id })}><span><b>{c.title}</b><br />{c.final ? "Your 30 seconds, ready" : "Bun is still waiting"}</span><Arrow /></button>)}
        {state.sessions.filter((s) => s.topic !== "report").map((s) => { const n = stuck(s).length, begun = !!takeOf(s, "english"); return (
          <button key={s.id} className="row" onClick={() => go(retestDue(s) ? { name: "talk", id: s.id, kind: "retest" } : begun ? { name: "story", id: s.id } : { name: "between", id: s.id })}>
            <span><b>{s.title}</b><br />{retestDue(s) ? "Ready to try without help" : begun ? `${saidInEnglish(s).size} of ${s.points.length} said in English` : "Not in English yet"}</span>
            <span style={{ display: "flex" }} aria-label={begun ? `${n} ums left` : undefined}>{begun && Array.from({ length: Math.min(n, 3) }, (_, i) => <span key={i} style={{ position: "relative", width: u(36), height: u(34), marginLeft: -6 }}><Cast body="tiny" scale={0.36} face={<Whispering />} style={{ left: 0, top: 0 }} /></span>)}</span>
          </button>); })}
        {!state.sessions.length && !state.reports.length && !state.chats.length && <p style={{ fontSize: 20 }}>Nothing here yet. Go back and tell Um your first one.</p>}
        <button className="row" style={{ borderBottom: "2px solid", marginTop: 0 }} onClick={() => go({ name: "setup" })}><span>Name and language</span><Arrow /></button>
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--blue)" }}><Back /></button></div>
    </main>
  );
}

function Pick({ state, go, change, subject }: P & { subject: Subject }) {
  const level = state.levels[subject];
  const done = new Set(state.sessions.map((s) => s.questionId));
  const projects = state.sessions.filter((s) => s.topic === "project" && takeOf(s, "english"));
  const list = QUESTIONS.filter((q) => q.subject === subject).sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level));
  return (
    <main className="s" style={colours("green", "milk")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 60px" }}>
        <h1 style={{ fontSize: u(54) }}>What will you defend?</h1>
        <button className="press" onClick={() => go({ name: "bring" })} style={{ position: "relative", overflow: "hidden", display: "block", width: "100%", height: u(168), borderRadius: 40, background: "var(--red)", textAlign: "left", marginTop: 20, transition: "scale .25s var(--spring)" }}>
          <span className="abs" style={{ left: 24, top: 20, fontSize: 27, fontWeight: 550, letterSpacing: "-.04em", lineHeight: 1.02 }}>Your own<br />report</span>
          <span className="abs" style={{ left: 24, top: 84 }}>Bring a PDF</span>
          <Cast body="sheet" face={<Sheet />} scale={0.46} style={{ right: 18, top: u(24) }} />
        </button>
        {state.reports.map((r) => <button key={r.id} className="row" style={{ borderTop: 0 }} onClick={() => go({ name: "report", report: r.id })}><b>{r.title}</b><Arrow /></button>)}
        {projects.length > 0 && <h2 style={{ fontSize: 27, fontWeight: 550, letterSpacing: "-.04em", margin: "26px 0 8px" }}>Something you told Um</h2>}
        {projects.map((s) => <button key={s.id} className="row" onClick={() => go({ name: "examiner", id: s.id })}><b>{s.title}</b><Arrow /></button>)}
        <h2 style={{ fontSize: 27, fontWeight: 550, letterSpacing: "-.04em", marginTop: 26 }}>Or a subject</h2>
        <div style={{ display: "flex", gap: 8, margin: "14px 0 20px" }} role="group" aria-label="Subject">
          {(Object.keys(SUBJECTS) as Subject[]).map((k) => <button key={k} aria-pressed={k === subject} onClick={() => { change((s) => ({ ...s, profile: { ...s.profile!, subject: k } })); go({ name: "pick", subject: k }, true); }} style={{ minHeight: 48, padding: "0 20px", borderRadius: 30, fontWeight: 600, background: k === subject ? "var(--yellow)" : "#ffffff1f", color: k === subject ? "var(--ink)" : "inherit" }}>{SUBJECTS[k].short}</button>)}
        </div>
        {list.map((q) => <button key={q.id} className="row" onClick={() => go({ name: "tell", question: q.id })}><b>{q.text}</b>{done.has(q.id) ? <Check /> : <Arrow />}</button>)}
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--green)" }}><Back /></button></div>
    </main>
  );
}

/* ---------- Shell ---------- */
function Screen({ view, ...p }: P & { view: View }) {
  const s = "id" in view ? p.state.sessions.find((x) => x.id === view.id) : undefined;
  if (view.name === "intro") return <Intro step={view.step} go={p.go} />;
  if (view.name === "setup" || !p.state.profile) return <Setup {...p} />;
  if (view.name === "stories") return <Stories {...p} />;
  if (view.name === "pick") return <Pick {...p} subject={view.subject} />;
  if (view.name === "ears") return <Ears {...p} />;
  if (view.name === "bun") return <Explain key={view.id ?? view.from ?? view.question} {...p} view={view} />;
  if (view.name === "bring") return <Bring {...p} />;
  const report = "report" in view ? p.state.reports.find((r) => r.id === view.report) : undefined;
  if (report && view.name === "report") return <ReportScreen {...p} report={report} />;
  if (report && view.name === "defend") return <Defend key={`${report.id}${view.n}`} {...p} report={report} n={view.n} />;
  if (view.name === "tell") return <Tell {...p} question={view.question} />;
  if (s) {
    if (view.name === "between") return <Between {...p} s={s} />;
    if (view.name === "talk") return <Talk {...p} s={s} kind={view.kind} />;
    if (view.name === "story") return <Story {...p} s={s} />;
    if (view.name === "examiner") return <Examiner {...p} s={s} />;
  }
  return <HomeScreen {...p} />;
}

type Layer = { key: number; view: View; plain?: boolean };
const WHO: Record<string, Who> = { bun: "bun", examiner: "professor", big: "um", talk: "um", tiny: "um", push: "um" };
/** Poke whoever is under your finger. Buttons and lists keep their own job. */
function touch(root: HTMLElement, e: PointerEvent) {
  if ((e.target as Element).closest("button, a, input, label, .row")) return;
  const hit = [...root.querySelectorAll<HTMLElement>(".cast[data-body]")].reverse().find((c) => {
    const r = c.getBoundingClientRect();
    return WHO[c.dataset.body!] && e.clientX > r.left + r.width * 0.12 && e.clientX < r.right - r.width * 0.12 && e.clientY > r.top + r.height * 0.02 && e.clientY < r.bottom;
  });
  // While you are being recorded they squash without a sound.
  if (hit) poke(hit.closest(".lean") ?? hit, WHO[hit.dataset.body!], !!root.querySelector("[data-turn=on], [data-turn=waiting], [data-turn=bored]"));
}

export default function App() {
  const [state, setState] = useState<State | null>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const count = useRef(0);

  /** Newer phones move the same character from where they are to where they will be. Older ones open a circle. */
  const show = useCallback((view: View) => {
    const key = ++count.current, root = document.documentElement;
    if ("startViewTransition" in document && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("moving");
      const t = document.startViewTransition(() => flushSync(() => setLayers([{ key, view, plain: true }])));
      t.finished.catch(() => {}).then(() => { if (key === count.current) root.classList.remove("moving"); });
      t.ready.catch(() => {});
      return;
    }
    setLayers((l) => [...l.slice(-1), { key, view }]);
    setTimeout(() => setLayers((l) => l.filter((x) => x.key >= key)), 680);
  }, []);
  const go: Goto = useCallback((view, replace) => {
    history[replace ? "replaceState" : "pushState"]({ view }, "");
    show(view);
  }, [show]);
  const change: Change = useCallback((fn) => setState((s) => { const n = fn(s ?? EMPTY); save(n); setQuiet(!!n.quiet); return n; }), []);

  useEffect(() => {
    const s = load();
    // Opening the app always starts at home, never in the middle of something. Unfinished work waits there.
    const first: View = s.profile ? { name: "home" } : { name: "intro", step: 0 };
    setState(s);
    setQuiet(!!s.quiet);
    // Keep what Next stored here. Without it, coming back to this entry reloads the whole page.
    history.replaceState({ ...history.state, view: first }, "");
    setLayers([{ key: ++count.current, view: first }]);
    const back = (e: PopStateEvent) => e.state?.view && show(e.state.view);
    let touched = 0;
    const look = (e: PointerEvent) => {
      touched = Date.now();
      if (e.type === "pointerdown") {
        wake();
        document.documentElement.style.setProperty("--x", `${e.clientX}px`); document.documentElement.style.setProperty("--y", `${e.clientY}px`);
      }
      const el = box.current;
      if (!el) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty("--gx", String(Math.max(-1, Math.min(1, (x / r.width) * 2 - 1))));
      el.style.setProperty("--gy", String(Math.max(-1, Math.min(1, (y / r.height) * 2 - 1))));
      if (e.type === "pointerdown") { el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`); touch(el, e); }
    };
    // Left alone, they look around.
    const wander = setInterval(() => {
      if (document.hidden || Date.now() - touched < 3500) return;
      const at = Math.random() < 0.45 ? [0, 0.1] : [Math.random() * 2 - 1, Math.random() * 1.6 - 0.8];
      box.current?.style.setProperty("--gx", at[0].toFixed(2)); box.current?.style.setProperty("--gy", at[1].toFixed(2));
    }, 2300);
    addEventListener("popstate", back);
    addEventListener("pointermove", look, { passive: true });
    addEventListener("pointerdown", look, { passive: true });
    return () => { clearInterval(wander); removeEventListener("popstate", back); removeEventListener("pointermove", look); removeEventListener("pointerdown", look); };
  }, [show]);

  if (!state) return <div className="s" style={colours("green")} />;
  return (
    <div ref={box} className="abs" style={{ inset: 0 }}>
      {layers.map((l, i) => {
        const old = i < layers.length - 1;
        return <div key={l.key} inert={old} aria-hidden={old} className={`s ${l.plain ? "walked" : l.key > 1 ? "enter" : ""}`}><Screen view={l.view} state={state} go={go} change={change} /></div>;
      })}
    </div>
  );
}
