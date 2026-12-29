"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { Arrow, Back, Bun, Bye, Cast, Cross, Listening, Mic, Pages, PlugFace, Pushing, Sheet, Spitting, Strict, Whispering, Worried, u } from "@/components/faces";
import { EMPTY, forget, latest, load, loadMic, post, save, speak, wake } from "@/lib/client";
import { LANGUAGES, lang, phrases } from "@/lib/languages";
import { gained, joined, known, once, saidInEnglish, saidNow, splitEnglish, stuck, takeOf } from "@/lib/logic";
import { chatOf, ideasOut, saidOut, scoreLine, topics, turnOf } from "@/lib/topic";
import type { LangCode, Line, Point, Session, State, Take, TakeKind, Verdicts, Word } from "@/lib/types";
import { noise, setQuiet, poke, type Who } from "@/lib/noise";
import { umsOf, waiting } from "@/lib/remember";
import { homeOf, spoken, startIn } from "@/lib/spoken";
import { LOCKED, finished, free, stepOf, touring, where } from "@/lib/tour";
import { without } from "@/lib/words";
import { Go, Letters, Own, at, colours, newId, patch, spokeIn, type Change, type Go as Goto, type P, type View } from "@/components/kit";
import { Swaps, TalkScreen } from "@/components/talk";
import { Ears, Explain } from "./bun";
import { Remember } from "./remember";
import { Show } from "./show";
import { Bring, ReportScreen, Viva } from "./viva";

/* ---------- Onboarding ---------- */
/** Um with his mouth open comes right after this. On slow data his body arrived two seconds after his eyes, so it is fetched before. */
const soon = () => { new Image().src = "/um/talk.webp"; };
function Intro({ step, go }: { step: 0 | 1 | 2; go: Goto }) {
  const next = () => go(step === 2 ? { name: "setup" } : { name: "intro", step: (step + 1) as 1 | 2 });
  useEffect(() => { if (step) soon(); }, [step]);
  const x0 = useRef(0);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { x0.current = e.clientX; },
    onPointerUp: (e: React.PointerEvent) => { const d = e.clientX - x0.current; if (d < -60) next(); else if (d > 60 && step) history.back(); },
  };
  const dots = <>
    <div className="dots" aria-label={`Page ${step + 1} of 3`}>{[0, 1, 2].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
    <button className="link abs" onClick={() => go({ name: "show" })} style={{ zIndex: 6, right: 22, top: "calc(max(20px, env(safe-area-inset-top)) - 14px)", padding: "0 4px" }}>Show me first</button>
  </>;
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
  const [code, setCode] = useState<LangCode | null>(state.profile?.lang ?? null); // never picked for them
  const [sure, setSure] = useState(false);
  useEffect(soon, []);
  const wipe = async () => {
    if (!sure) return setSure(true);
    await forget();
    location.assign("/talk");
  };
  const done = () => {
    if (!code) return;
    change((s) => ({ ...s, profile: { createdAt: Date.now(), ...s.profile, name: name.trim(), lang: code, spoke: undefined, ...(!s.profile && !topics(s).length && !s.vivas.length && { tour: true as const }) } }));
    go({ name: "home" }, true);
  };
  return (
    <main className="s scroll" style={colours("blue")}>
      <div style={{ padding: `${"max(26px, env(safe-area-inset-top))"} 26px 120px` }}>
        <label htmlFor="name" style={{ fontSize: 20, fontWeight: 550, display: "block", marginTop: u(26) }}>I’m Um. And you are?</label>
        <input id="name" className="name" value={name} maxLength={24} autoComplete="given-name" enterKeyHint="done" placeholder="Your name" onChange={(e) => setName(e.target.value)} />
        <h1 style={{ fontSize: u(46), marginTop: u(40) }}>How do you talk with friends?</h1>
        <p style={{ marginTop: 10, fontSize: 18, lineHeight: 1.25 }}>{!code ? "Um and Bun will talk like that too." : code === "en" ? "All three will talk like that too." : "Um and Bun talk like that too. The examiner asks in English, until you change it."}</p>
        <div role="radiogroup" aria-label="Language" style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
          {/* English is first, because it has no other language beside it and the last row sits under the button. */}
          {[...LANGUAGES].sort((a, b) => Number(b.code === "en") - Number(a.code === "en")).map((l) => {
            const on = l.code === code;
            return <button key={l.code} role="radio" aria-checked={on} onClick={() => setCode(l.code)} className="press" style={{ ...(l.code === "en" && { gridColumn: "1 / -1" }), height: u(76), borderRadius: 30, background: on ? "var(--ink)" : "#fff", color: on ? "var(--milk)" : "var(--ink)", textAlign: "left", padding: "0 20px", fontSize: u(27), fontWeight: 500, letterSpacing: "-.045em", lineHeight: 1.05, transition: "background .25s, color .25s, scale .25s var(--spring)" }}>{l.english}{l.code !== "en" && <span style={{ display: "block", fontSize: 15, letterSpacing: 0, opacity: 0.72 }}>+ English</span>}</button>;
          })}
        </div>
        {state.profile && <button className="row" role="switch" aria-checked={!state.quiet} onClick={() => change((s) => ({ ...s, quiet: !s.quiet }))} style={{ marginTop: 26, borderBottom: "2px solid" }}><b>Voices and sounds</b><span style={{ fontWeight: 600 }}>{state.quiet ? "Off" : "On"}</span></button>}
        {state.profile && <button onClick={wipe} style={{ minHeight: 48, marginTop: 14, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>{sure ? "Tap again to delete everything" : "Delete everything on this phone"}</button>}
      </div>
      <div className="veil" />
      <Go onClick={done} disabled={!name.trim() || !code} icon={<Arrow />} style={{ position: "fixed" }}>{!name.trim() ? "Type your name first" : !code ? "Pick a language" : state.profile ? "Save" : `Nice to meet you, ${name.trim()}`}</Go>
    </main>
  );
}

/* ---------- Talking ---------- */
/** Say it once, in any order. Um hands back the ideas that were in it. With an id, new ideas join the list he already has, and nothing on it is lost. */
function Tell({ state, go, change, id, again }: P & { id?: string; again?: true }) {
  const code = state.profile!.lang, s = state.sessions.find((x) => x.id === id), now = s?.lang ?? startIn(state.profile!);
  const onTake = useCallback(async (_: Blob, text: string) => {
    const take: Take = { kind: "own", text, at: Date.now(), verdicts: {} }, tongue = spoken(text, code, now);
    const r = await post<{ title: string; field?: string; ask?: string; points: Point[]; mixed?: true }>("/api/points", { text: text.slice(-9000), lang: tongue, home: code, ...(s?.points.length && { had: s.points }) });
    if (s) {
      const points = joined(s.points, r.points), lang = s.lang === "en" ? tongue : s.lang;
      const next: Session = { ...s, lang, points, ask: r.ask || undefined, takes: [...s.takes, take], ...(r.mixed && { mixed: true as const }) };
      // What they had already said in English stays said, also when they mix the next time.
      if (once(s) && !once(next)) next.takes = [...s.takes, { kind: "english", text: s.takes.map((t) => t.text).join("\n"), at: Date.now(), verdicts: Object.fromEntries(s.points.map((p) => [p.id, "said" as const])) }, take];
      change((st) => spokeIn(tongue)({ ...st, sessions: [next, ...st.sessions.filter((x) => x.id !== next.id)] }));
      go({ name: "know", id: next.id }, true);
      return;
    }
    if (!r.points.length) throw new Error("I heard you, but found no idea in it yet. Pick one thing and tell me how it works.");
    const next: Session = {
      id: newId(), createdAt: Date.now(), topic: "talk", lines: {}, lang: tongue, title: r.title || "My topic", field: r.field, ask: r.ask,
      question: `Tell me about ${r.title || "your topic"}.`, points: r.points, takes: [take], ...(r.mixed && { mixed: true as const }),
    };
    change((st) => spokeIn(tongue)({ ...st, sessions: [next, ...st.sessions.filter((x) => x.id !== next.id)] }));
    go({ name: "know", id: next.id }, true);
  }, [change, code, now, go, s]);
  // Two rounds are only fair if they know about both before the first one. After that a reminder is enough. Someone who picked English has one.
  const first = !state.sessions.length && code !== "en", own = lang(code).english;
  return <TalkScreen title={again ? "Tell me all of it again." : s?.ask || (first ? "Pick any subject.\nTell me two times." : "What’s on your mind?")} hint={again ? "Your list stays. Anything new joins it." : s ? "Only the new part. I have the rest." : code === "en" ? "Any subject. Go in any order. Soon you’ll teach it to Bun." : `Any subject. First mix ${own} and English, then only English.`}
    note={first ? <div className="rounds"><ol><li><span>Mix {own} and English.</span></li><li><span>Only English, so I find your ums.</span></li></ol><p>All in English already?<br />Once is enough.</p></div> : undefined}
    line={again ? "Tell me all of it again. Your list stays." : s?.ask || (first ? phrases(now).twice : phrases(now).tell)} voice={{ lang: again ? "en" : now }} hears={code} onTake={onTake} back={s ? () => go({ name: "know", id: s.id }, true) : touring(state) ? undefined : () => go({ name: "home" }, true)} />;
}

/** The ideas come out of Um's mouth one by one. Next they say the same thing once more, only in English. Someone who told it in English is done here, and goes on to Bun. */
function Know({ s, state, go, change }: P & { s: Session }) {
  const n = s.points.length, [count] = useState(n), chat = chatOf(state, s), single = once(s), tried = !!takeOf(s, "english");
  const bun: View = chat ? { name: "bun", id: chat.id } : { name: "bun", from: s.id };
  useEffect(() => { const ids = Array.from({ length: count }, (_, i) => setTimeout(() => noise("pop"), 480 + i * 340)); return () => ids.forEach(clearTimeout); }, [count]);
  return (
    <main className="s" style={colours("blue")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 50px) 24px 190px" }}>
        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: 14, paddingRight: u(112) }}>
          <div className="fat drop" style={{ fontSize: u(150), letterSpacing: "-.04em", lineHeight: 0.86 }}><Letters text={String(n)} /></div>
          <h1 style={{ fontSize: u(28), letterSpacing: "-.045em", paddingBottom: 6 }}>{n === 1 ? "idea" : "ideas"} came out of your head.</h1>
          <Cast body="peek" face={<Spitting />} className="gulp" scale={0.68} style={{ right: 0, bottom: 0, pointerEvents: "none", "--n": count } as CSSProperties} />
        </div>
        <p style={{ borderTop: "2px solid", padding: "14px 0 8px" }}>{s.title}. Throw out anything I misheard.{!single && !tried && " Now the second time, only in English. That way I find your ums, the words you’re missing."}{single && state.profile!.lang !== "en" && " It was all in English, so once is enough."}</p>
        {s.points.map((p, i) => (
          <div key={p.id} className="row spit" style={{ padding: "6px 0", "--i": i } as CSSProperties}>
            <span style={{ fontSize: 20, letterSpacing: "-.025em", lineHeight: 1.14 }}><Own>{p.own || p.en}</Own></span>
            {n > 1 && <button className="round" aria-label={`I didn’t say: ${p.own || p.en}`} onClick={() => { noise("tap"); change(patch(s.id, (x) => ({ ...x, points: x.points.filter((y) => y.id !== p.id) }))); }}><Cross /></button>}
          </div>))}
        <button className="row in" onClick={() => go({ name: "tell", id: s.id })} style={{ borderTop: 0, marginTop: 14, background: "#ffffff59", borderRadius: 26, padding: "14px 20px" }}><span><span style={{ fontWeight: 650 }}>Add more, if you want</span>{s.ask && <><br /><Own>{s.ask}</Own></>}</span><Mic /></button>
        {!single && <button className="row" style={{ borderTop: 0 }} onClick={() => go(bun)}><b>{chat ? "Back to Bun" : "Explain it to Bun"}</b><Arrow /></button>}
        {!touring(state) && <button className="row" onClick={() => go({ name: "viva", from: s.id, chat: chat?.id })}><b>Face the examiner</b><Arrow /></button>}
        {single && <button className="link" onClick={() => go({ name: "tell", id: s.id, again: true })} style={{ marginTop: 10 }}>Try again</button>}
      </div>
      <div className="veil" />
      {!touring(state) && <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--blue)" }}><Back /></button></div>}
      <Go onClick={() => go(single ? bun : tried ? { name: "story", id: s.id } : { name: "talk", id: s.id, kind: "english" })}>{single ? (chat ? "Back to Bun" : "Explain it to Bun") : tried ? "See your ums" : "Now only in English"}</Go>
    </main>
  );
}

/**
 * The same ideas, only in English. If their own language slips in, Um stops there once, gives the English for
 * exactly those words, and they start again. A second slip is not stopped: it becomes an um on the next screen.
 */
function Talk({ s, state, kind, idea, go, change }: P & { s: Session; kind: TakeKind; idea?: string }) {
  const cur = s.points.find((p) => p.id === idea) ?? s.points.find((p) => stuck(s).includes(p.id)), home = homeOf(s.lang, state.profile!), own = lang(home).english;
  const [slip, setSlip] = useState<Word[] | null>(null);
  const onTake = useCallback(async (_: Blob, heard: string) => {
    const { english, slipped } = splitEnglish(heard), first = kind === "english" && !slip && home !== "en";
    const [{ verdicts, words = [] }, help] = await Promise.all([
      english ? post<{ verdicts: Verdicts; words?: Word[] }>("/api/check", { points: s.points, question: s.question, text: english, lang: home }) : { verdicts: {} as Verdicts, words: [] as Word[] },
      first && slipped.length ? post<{ words: Word[] }>("/api/help", { lang: home, mixed: heard }).catch(() => ({ words: [] })) : null,
    ]);
    // Their own language counts whichever letters it was written down in.
    const all = [...slipped, ...words.map((w) => w.own)];
    // The first try is kept even when they start again, so nothing they already said is lost.
    const take: Take = { kind: slip ? "retry" : kind, text: without(english, words.map((w) => w.own)), at: Date.now(), verdicts, ...(all.length && { slipped: all }) };
    change(patch(s.id, (x) => ({ ...x, takes: [...x.takes, take] })));
    // Something new that only came out this time joins the list too. It comes a moment later, and nobody waits for it.
    if (kind === "english" && english.split(/\s+/).length > 5) void post<{ points: Point[] }>("/api/points", { text: take.text, lang: "en", had: s.points }).then(({ points }) => points.length && change(patch(s.id, (x) => {
      const all = joined(x.points, points), new1 = all.slice(x.points.length).map((p) => p.id);
      return { ...x, points: all, takes: x.takes.map((t) => (t.at === take.at ? { ...t, verdicts: { ...t.verdicts, ...Object.fromEntries(new1.map((id) => [id, "said" as const])) } } : t)) };
    })), () => {});
    if (first && all.length) { setSlip([...(help?.words ?? []), ...words].slice(0, 4)); return; } // Even with no words to give, they still get to start again.
    go({ name: "story", id: s.id }, true);
  }, [s, home, kind, slip, change, go]);
  const back = () => go({ name: takeOf(s, "english") ? "story" : "know", id: s.id }, true);
  const talk = { voice: {}, hears: home, by: "Prism checks what came out", onTake, back };
  if (slip) return <TalkScreen key="again" {...talk} title={`Some ${own} slipped in. Start again, only English.`} hint="" note={slip.length > 0 && <Swaps list={slip} />} line={["You mixed. No problem.", slip.length > 0 && `${slip.map((w) => w.en).join(", ")}.`, "Now start again, only in English."].filter(Boolean).join(" ")} />;
  if (kind === "retry" && cur) {
    const l = s.lines[cur.id];
    return <TalkScreen {...talk} title={l?.en ?? "Say it in English"} hint="Say this one idea. Your own way is fine." note={l?.words?.length ? <Swaps list={l.words} /> : undefined} line="Your turn." />;
  }
  return <TalkScreen {...talk} title={"Second time.\nOnly in English."} hint="The same ideas. Broken English is fine. Where you get stuck, I’ll give you the words after." line="Now tell me the same thing, only in English." />;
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
  const [err, setErr] = useState("");
  const line: Line | undefined = cur && s.lines[cur.id];
  // They have tried now, so the words come by themselves: one line for each um, made from what they said.
  const need = left.filter((id) => !s.lines[id]).join();
  const help = useCallback(async () => {
    setErr("");
    try {
      const ids = need.split(","), { lines } = await post<{ lines: Record<string, Line> }>("/api/help", { lang: s.lang, points: s.points.filter((p) => ids.includes(p.id)) });
      change(patch(s.id, (x) => ({ ...x, lines: { ...lines, ...x.lines } })));
    } catch (e) { setErr((e as Error).message); }
  }, [need, s.id, s.lang, s.points, change]);
  const asked = useRef("");
  useEffect(() => { if (need && asked.current !== need) { asked.current = need; void help(); } }, [need, help]);
  const chars = s.points.reduce((n, p) => n + (out.has(p.id) ? p.en.length : 12), 0);
  // Speech can be misheard. The student decides what they said.
  const drop = () => change(patch(s.id, (x) => ({ ...x, points: x.points.filter((p) => p.id !== cur!.id) })));
  const unread = s.points.filter((p) => !knows.has(p.id) && !out.has(p.id)).length;
  const begin = takeOf(s, "english")?.verdicts ?? {}, first = s.points.filter((p) => begin[p.id] === "said").length;
  const ums = umsOf(s).filter((x) => !x.gone);
  const chat = chatOf(state, s), nextUp: View = chat ? { name: "viva", from: s.id, chat: chat.id } : { name: "bun", from: s.id };
  return (
    <main className="s" style={colours("paper")}>
      <div className="top">
        <button className="round" aria-label="Back" onClick={() => go({ name: "know", id: s.id })}><Back /></button>
        <span style={{ color: left.length ? "var(--red)" : "var(--green)" }}>{left.length ? `${left.length} ${left.length === 1 ? "um" : "ums"} left` : unread ? `${unread} not heard yet` : "No ums left"}</span>
      </div>
      <div className="abs scroll" style={{ left: 0, right: 0, top: "calc(max(12px, env(safe-area-inset-top)) + 52px)", bottom: cur ? (line?.words?.length ? 344 : 300) : 180, padding: "4px 22px 24px" }}>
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
        {unread > 0 && <p style={{ marginTop: 14 }} className="soft">I didn’t hear the grey lines.</p>}
        {!left.length && ums.length > 0 && <button className="row in" style={{ marginTop: 26, borderBottom: "2px solid" }} onClick={() => go({ name: "remember", id: s.id, now: true })}><span><span style={{ fontWeight: 650 }}>{ums.length === 1 ? "Your um comes back tomorrow." : `Your ${ums.length} ums come back tomorrow.`}</span><br />Can you say {ums.length === 1 ? "it" : "them"} now, with no help?</span><Arrow /></button>}
      </div>
      {cur ? (
        <section className="abs dark" style={{ left: 10, right: 10, bottom: "max(10px, env(safe-area-inset-bottom))", borderRadius: 44, padding: "24px 14px 14px" }}>
          <div style={{ padding: "0 12px", minHeight: 92 }} aria-live="polite">
            {cur.own && s.lang !== "en" && <p style={{ color: "#cfc5bb", fontSize: 16, lineHeight: 1.25 }}><Own>{cur.own}</Own></p>}
            <p style={{ fontSize: 25, letterSpacing: "-.035em", lineHeight: 1.1, marginTop: 8 }}>{line ? line.en : err || "Finding the words for you"}</p>
            {!!line?.words?.length && <Swaps list={line.words} />}
          </div>
          <button className="press" disabled={!line && !err} onClick={err && !line ? help : () => go({ name: "talk", id: s.id, kind: "retry", idea: cur.id })} style={{ width: "100%", height: 62, borderRadius: 34, marginTop: 14, background: "var(--pink)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 22px 0 26px", fontSize: 20, fontWeight: 600, letterSpacing: "-.015em", transition: "scale .25s var(--spring)" }}>{err && !line ? "Try again" : "Practise this one"}<Mic /></button>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 10px 0" }}>
            <button style={{ minHeight: 46, minWidth: 46, fontWeight: 600, color: "var(--yellow)" }} disabled={!line} onClick={() => line && void speak(line.en, { voice: "um" })}>Hear it</button>
            {s.points.length > 1 && <button style={{ minHeight: 46, minWidth: 46, color: "#cfc5bb" }} onClick={drop}>I didn’t say this</button>}
            <button style={{ minHeight: 46, minWidth: 46, color: "#cfc5bb" }} onClick={() => go(nextUp)}>{chat ? "To examiner" : "Go to Bun"}</button>
          </div>
        </section>
      ) : (
        <>
          <Cast body="tiny" face={<Bye />} className="hop" style={{ right: 34, bottom: 102 }} />
          <p className="abs" style={{ left: 26, bottom: 108, fontSize: 25, letterSpacing: "-.035em", lineHeight: 1.05 }}>{unread ? <>Read it twice.<br />Then tell me.</> : first < s.points.length ? <>First try, {first} of {s.points.length}.<br />Now all of it.</> : <>That’s all of it.<br />{s.lang === "en" ? "Said out loud." : "In English."}</>}</p>
          <Go onClick={() => go(nextUp)}>{chat ? "Face the examiner" : "Explain it to Bun"}</Go>
        </>
      )}
    </main>
  );
}

/* ---------- Home ---------- */
function HomeScreen({ state, go }: P) {
  const old = waiting(state).length, spoken = saidOut(state), n = old || spoken || ideasOut(state), big = n ? String(n) : "Hi", digits = big.length, x = digits === 1 ? 160 : digits === 2 ? 220 : 262, turn = turnOf(state);
  const last = topics(state)[0], chat = last && state.chats.find((c) => c.id === last.chat);
  // They always ask what you want to talk about. Picking for you would be rude.
  const says = { um: "Messy, any subject", bun: chat?.review ? `He got it: ${chat.title}` : "He knows nothing yet", exam: "He reads everything first" };
  return (
    <main className="s" style={colours("paper")}>
      <h1 className="sr">{old ? `${old} ${old === 1 ? "um" : "ums"} came back.` : `${n || "No"} ideas ${spoken ? "said in English" : "out of your head"}.`} Who do you want to talk to?</h1>
      {/* What did not come out before is asked for first. It takes the place of the count, so nobody has to go looking for it. */}
      {old > 0 && <button className="press abs" aria-label={`Say ${old === 1 ? "it" : "them"} now, with no help`} onClick={() => { noise("hello", "um"); go({ name: "remember" }); }} style={{ left: 0, right: 70, top: u(20), height: u(176), transition: "scale .25s var(--spring)" }}>
        <span className="cast wiggle" aria-hidden="true" style={{ position: "absolute", left: u(x), top: u(28), width: u(112), height: u(41), backgroundImage: "url(/um/plug.webp)" }}><svg viewBox="0 0 112 41" fill="none"><PlugFace w={112} /></svg></span>
      </button>}
      <div aria-hidden="true" style={{ pointerEvents: "none" }}>
        <div className="abs fat drop" style={{ left: 18, top: u(30), fontSize: u(digits > 2 ? 140 : 190), letterSpacing: "-.02em" }}><Letters text={big} /></div>
        <p className="abs" style={{ left: u(x), top: u(n ? 104 : 126), fontSize: u(n ? 28 : 46), letterSpacing: "-.045em", lineHeight: 1 }}>{old ? <>{old === 1 ? "um" : "ums"} came back.<br /><span style={{ display: "inline-flex", alignItems: "center", gap: 6, borderBottom: "2.5px solid" }}>Say {old === 1 ? "it" : "them"} now<Arrow /></span></> : !n ? state.profile!.name : <>{n === 1 ? "idea" : "ideas"} {spoken ? <>said<br />in English</> : <>out of<br />your head</>}</>}</p>
      </div>
      {/* They stand on the bottom edge, so tall phones get more sky. */}
      <div className="abs" style={{ left: 0, right: 0, bottom: 0, height: u(780), pointerEvents: "none" }}>
      <button className="hang" onClick={() => { noise("hello", "professor"); go({ name: "pick" }); }} style={{ ...at(174, 214), width: u(238), height: u(490) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 0 } as CSSProperties}><span className={`abs ${turn === "professor" ? "eager" : ""}`} style={{ inset: 0 }}><Cast body="examiner" face={<Strict />} scale={0.7} style={{ left: 0, top: 0 }} />
          <h2 style={{ left: u(74), top: u(212), color: "#fff" }}>Defend it</h2><p style={{ left: u(74), right: u(26), top: u(243), color: "#fff" }}>{says.exam}</p></span></span>
      </button>
      <button className="hang" onClick={() => { noise("hello", "bun"); go({ name: "ears" }); }} style={{ ...at(-34, 196), width: u(264), height: u(420) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 1 } as CSSProperties}><span className={`abs ${turn === "bun" ? "eager" : ""}`} style={{ inset: 0 }}><span className="abs" style={{ left: 0, top: 0, width: u(390), transform: "scale(.6)", transformOrigin: "0 0" }}><Bun up={0.94} mood="listening" x={0} /></span>
          <h2 style={{ left: u(52), top: u(281) }}>Explain it</h2><p style={{ left: u(52), right: u(30), top: u(310) }}>{says.bun}</p></span></span>
      </button>
      <button className="hang" onClick={() => { noise("hello", "um"); go({ name: "tell" }); }} style={{ ...at(18, 552), width: u(356), height: u(504) }}>
        <span className="arrive abs" style={{ inset: 0, "--i": 2 } as CSSProperties}><span className={`abs ${turn === "um" ? "eager" : ""}`} style={{ inset: 0 }}><Cast body="big" face={<Worried />} scale={0.72} style={{ left: 0, top: 0 }} />
          <h2 style={{ left: u(34), top: u(162), fontSize: u(34) }}>Say it</h2><p style={{ left: u(35), right: u(40), top: u(199) }}>{says.um}</p></span></span>
      </button>
      </div>
      <div className="top" style={{ left: "auto", right: 14, gap: 2 }}>
        <button className="round" aria-label="Your stories" onClick={() => go({ name: "stories" })}><Pages /></button>
      </div>
    </main>
  );
}

function Stories({ state, go }: P) {
  const list = topics(state), empty = !list.length && !state.reports.length && !state.vivas.length;
  return (
    <main className="s" style={colours("blue")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 60px" }}>
        <h1 style={{ fontSize: u(61), marginBottom: 26 }}>Your topics</h1>
        {state.vivas.map((v) => <button key={v.id} className="row" onClick={() => go({ name: "viva", id: v.id })}><span><b>{v.title}</b><br />{v.result ? `Examiner: ${scoreLine(v)}` : `Examiner: question ${v.turns.length} is waiting`}</span><Arrow /></button>)}
        {list.map((t) => { const s = state.sessions.find((x) => x.id === t.from); return (
          <button key={t.from ?? t.chat} className="row" onClick={() => go(s ? { name: "know", id: s.id } : { name: "bun", id: t.chat })}>
            <span><b>{t.title}</b><br />{s && takeOf(s, "english") ? `${saidInEnglish(s).size} of ${s.points.length} said in English` : t.said}</span><Arrow />
          </button>); })}
        {state.reports.map((r) => <button key={r.id} className="row" onClick={() => go({ name: "report", report: r.id })}><span><b>{r.title}</b><br />Your document, {r.pages} {r.pages === 1 ? "page" : "pages"}</span><Arrow /></button>)}
        {empty && <p style={{ fontSize: 20 }}>Nothing here yet. Go back and tell Um your first one.</p>}
        <button className="row" onClick={() => go({ name: "show" })}><span>See how it works</span><Arrow /></button>
        <button className="row" style={{ borderBottom: "2px solid", marginTop: 0 }} onClick={() => go({ name: "setup" })}><span>Name, language and sounds</span><Arrow /></button>
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--blue)" }}><Back /></button></div>
    </main>
  );
}

function Pick({ state, go }: P) {
  const list = topics(state);
  return (
    <main className="s" style={colours("green", "milk")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 120px" }}>
        <h1 style={{ fontSize: u(54) }}>What will you defend?</h1>
        <p style={{ marginTop: 12, fontSize: 18 }}>Any subject. He reads everything you said about it before he asks.</p>
        <button className="press" onClick={() => go({ name: "bring" })} style={{ position: "relative", overflow: "hidden", display: "block", width: "100%", height: u(150), borderRadius: 40, background: "var(--red)", textAlign: "left", marginTop: 20, transition: "scale .25s var(--spring)" }}>
          <span className="abs" style={{ left: 24, top: 20, fontSize: 27, fontWeight: 550, letterSpacing: "-.04em", lineHeight: 1.02 }}>Your notes<br />or report</span>
          <span className="abs" style={{ left: 24, top: 84 }}>PDF or photos</span>
          <Cast body="sheet" face={<Sheet />} scale={0.46} style={{ right: 18, top: u(24) }} />
        </button>
        {state.reports.map((r) => <button key={r.id} className="row" style={{ borderTop: 0 }} onClick={() => go({ name: "report", report: r.id })}><span><b>{r.title}</b><br />Your document</span><Arrow /></button>)}
        {list.length > 0 && <h2 style={{ fontSize: 27, fontWeight: 550, letterSpacing: "-.04em", margin: "26px 0 8px" }}>Something you talked about</h2>}
        {list.map((t) => <button key={t.from ?? t.chat} className="row" onClick={() => go({ name: "viva", from: t.from, chat: t.chat })}><span><b>{t.title}</b><br />{t.said}</span><Arrow /></button>)}
      </div>
      <div className="veil" />
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--green)" }}><Back /></button></div>
      <Go onClick={() => go({ name: "viva" })} icon={<Mic />} dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }}>Something new</Go>
    </main>
  );
}

/* ---------- Shell ---------- */
function Screen({ view, ...p }: P & { view: View }) {
  const s = "id" in view ? p.state.sessions.find((x) => x.id === view.id) : undefined;
  if (view.name === "intro") return <Intro step={view.step} go={p.go} />;
  if (view.name === "show") return <Show go={p.go} ready={!!p.state.profile} />;
  if (view.name === "setup" || !p.state.profile) return <Setup {...p} />;
  if (view.name === "stories") return <Stories {...p} />;
  if (view.name === "pick") return <Pick {...p} />;
  if (view.name === "ears") return <Ears {...p} />;
  if (view.name === "bun") return <Explain key={view.id ?? view.from} {...p} view={view} />;
  if (view.name === "bring") return <Bring {...p} />;
  if (view.name === "viva") return <Viva key={view.id ?? view.from ?? view.chat ?? view.report} {...p} view={view} />;
  const report = view.name === "report" && p.state.reports.find((r) => r.id === view.report);
  if (report) return <ReportScreen {...p} report={report} />;
  if (view.name === "remember") return <Remember key={view.id} {...p} id={view.id} now={view.now} />;
  if (view.name === "tell") return <Tell {...p} id={view.id} again={view.again} />;
  if (s) {
    if (view.name === "know") return <Know {...p} s={s} />;
    if (view.name === "talk") return <Talk {...p} s={s} kind={view.kind} idea={view.idea} />;
    if (view.name === "story") return <Story {...p} s={s} />;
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
  const held = useRef<State>(EMPTY);
  /** Until the first round is done there is no choice of three. Home is the step they are on. */
  const lead = useCallback((view: View) => (view.name === "home" && touring(held.current) ? where(held.current) : view), []);
  const go: Goto = useCallback((to, replace) => {
    const view = lead(to);
    history[replace ? "replaceState" : "pushState"]({ view }, "");
    show(view);
  }, [show, lead]);
  const change: Change = useCallback((fn) => { const n = finished(fn(latest(held.current))); held.current = n; save(n); setQuiet(!!n.quiet); setState(n); }, []);

  useEffect(() => {
    const s = load();
    // Opening the app always starts at home, never in the middle of something. Unfinished work waits there.
    held.current = s; setState(s); loadMic();
    const first: View = location.hash === "#show" ? { name: "show" } : s.profile ? lead({ name: "home" }) : { name: "intro", step: 0 };
    setQuiet(!!s.quiet);
    // Keep what Next stored here. Without it, coming back to this entry reloads the whole page.
    history.replaceState({ ...history.state, view: first }, "", location.pathname);
    setLayers([{ key: ++count.current, view: first }]);
    const back = (e: PopStateEvent) => e.state?.view && show(lead(e.state.view));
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
  }, [show, lead]);

  if (!state) return <div className="s" style={colours("green")} />;
  const step = touring(state) ? stepOf(layers.at(-1)?.view ?? { name: "home" }) : 0;
  return (
    <div ref={box} className="abs" style={{ inset: 0 }}>
      {step > 0 && <div className="lead">
        <p><span aria-hidden="true">{["var(--pink)", "var(--blue)", "#3fae8b"].map((c, i) => <i key={c} className={i + 1 === step ? "on" : ""} style={{ background: c, opacity: i < step ? 1 : 0.4 }} />)}</span>{step} of 3</p>
        {!LOCKED && <button onClick={() => { change(free); go({ name: "home" }); }}>Skip</button>}
      </div>}
      <div className={`abs ${step ? "led" : ""}`} style={step ? undefined : { inset: 0 }}>{layers.map((l, i) => {
        const old = i < layers.length - 1;
        return <div key={l.key} inert={old} aria-hidden={old} className={`s ${l.plain ? "walked" : l.key > 1 ? "enter" : ""}`}><Screen view={l.view} state={state} go={go} change={change} /></div>;
      })}</div>
      <div className="tilt" style={colours("green", "milk")} role="status"><p className="fat">Turn your phone upright.</p></div>
    </div>
  );
}
