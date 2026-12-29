"use client";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Arrow, Back, Bye, Cast, Check, PlugFace, Relieved, u } from "@/components/faces";
import { Go, Letters, Own, at, colours, fit, patch, type P } from "@/components/kit";
import { Swaps, TalkScreen } from "@/components/talk";
import { art } from "@/lib/art";
import { post } from "@/lib/client";
import { splitEnglish } from "@/lib/logic";
import { noise } from "@/lib/noise";
import { SITTING, ago, umsOf, waiting, type Um } from "@/lib/remember";
import { homeOf } from "@/lib/spoken";
import type { Take, Verdicts } from "@/lib/types";

const EN = { voice: {}, by: "Prism checks if it came out" };
const Plug = ({ className = "" }: { className?: string }) =>
  <span className={`cast ${className}`} aria-hidden="true" style={{ position: "relative", display: "block", width: u(140), height: u(51), backgroundImage: art("plug") }}><svg viewBox="0 0 112 41" fill="none"><PlugFace w={112} /></svg></span>;

/**
 * Um asks again for what did not come out before. They see their own words and nothing in English.
 * If it comes out, that um is gone. If not, they get the line, say it once with help, and it waits another day.
 */
export function Remember({ state, go, change, id, now = false }: P & { id?: string; now?: boolean }) {
  // Chosen once, so the list does not move while they are going through it.
  const [list] = useState<Um[]>(() => {
    const s = now && state.sessions.find((x) => x.id === id);
    return (s ? umsOf(s).filter((x) => !x.gone) : waiting(state, Date.now(), id)).slice(0, SITTING);
  });
  const [i, setI] = useState(0);
  const [step, setStep] = useState<"ask" | "out" | "help">("ask");
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [said, setSaid] = useState("");
  const [almost, setAlmost] = useState(false);
  const x = list[i], own = homeOf(x?.session.lang ?? "en", state.profile!);
  const home = useCallback(() => go({ name: "home" }, true), [go]);
  const next = useCallback(() => { setAlmost(false); setStep("ask"); setI((n) => n + 1); }, []);

  const keep = useCallback((ok: boolean, text: string) => {
    change(patch(x.session.id, (s) => ({ ...s, recalls: [...(s.recalls ?? []), { id: x.point.id, at: Date.now(), said: ok, text }] })));
    setDone((d) => ({ ...d, [i]: ok }));
    setSaid(text);
    setStep(ok ? "out" : "help");
  }, [x, i, change]);
  const judge = useCallback(async (heard: string) => {
    const { english } = splitEnglish(heard);
    const r = english ? await post<{ verdicts: Verdicts }>("/api/check", { points: [x.point], question: x.session.question, text: english, lang: own }) : { verdicts: {} as Verdicts };
    return { english, verdicts: r.verdicts, ok: r.verdicts[x.point.id] === "said", close: r.verdicts[x.point.id] === "unsure" };
  }, [x, own]);
  const onAsk = useCallback(async (_: Blob, heard: string) => { 
    const r = await judge(heard);
    // Not sure is not a no. They get one more go before any English is shown.
    if (r.close && !almost) return setAlmost(true);
    keep(r.ok, r.english);
  }, [judge, keep, almost]);
  const onHelp = useCallback(async (_: Blob, heard: string) => {
    const { english, verdicts } = await judge(heard);
    const take: Take = { kind: "retry", text: english, at: Date.now(), verdicts };
    change(patch(x.session.id, (s) => ({ ...s, takes: [...s.takes, take] })));
    next();
  }, [x, judge, change, next]);

  if (!x) return <End list={list} done={done} now={now} more={now ? 0 : waiting(state).length} home={home} />;
  if (step === "out") return <Out um={x} text={said} last={i === list.length - 1} next={next} back={home} />;
  const asks = `Say this one idea in English: ${x.point.en}`;
  if (step === "help") {
    const line = x.session.lines[x.point.id], en = line?.en ?? x.point.en;
    return <TalkScreen key={`help${i}`} {...EN} title={en} hint="Say it once with me. Tomorrow I’ll ask again." note={line?.words?.length ? <div><Swaps list={line.words} /><p style={{ marginTop: 12, fontSize: 17, textWrap: "balance" }}>Say it once with me. Tomorrow I’ll ask again.</p></div> : undefined}
      line={`${en.replace(/([^.!?])$/, "$1.")} Now you.`} hears={own} asks={asks} onTake={onHelp} back={home} foot={{ label: "Skip", run: next }} />;
  }
  return <TalkScreen key={`ask${i}${almost}`} title={almost ? "Almost.\nSay the whole idea" : `${list.length > 1 ? `${i + 1} of ${list.length}\n` : ""}Say this in English`} hint="" note={<p style={{ fontSize: `min(${u(fit(x.cue, 27))}, 27px)`, lineHeight: 1.3 }}><Own>{x.cue}</Own></p>}
    line={almost ? "Almost. Say the whole idea once more." : x.cue} by={EN.by} voice={almost ? {} : { lang: x.session.lang }} hears={own} asks={asks} onTake={onAsk} back={home} foot={{ label: "I’m stuck", run: () => keep(false, "") }} />;
}

/** It came out. The um flies off and their own sentence stands where it was. */
function Out({ um, text, last, next, back }: { um: Um; text: string; last: boolean; next: () => void; back: () => void }) {
  useEffect(() => { const t = setTimeout(() => noise("happy", "um"), 420); return () => clearTimeout(t); }, []);
  return (
    <main className="s" style={colours("yellow")}>
      <div className="top"><button className="round" aria-label="Home" onClick={back}><Back /></button></div>
      <div className="abs scroll" style={{ left: 0, right: 0, top: "calc(max(12px, env(safe-area-inset-top)) + 52px)", bottom: u(300), padding: "10px 26px" }}>
        <p style={{ fontSize: 18, fontWeight: 650 }}>{ago(um.since) === "Today" ? "Before" : ago(um.since)}</p>
        <p style={{ fontSize: 20, lineHeight: 1.3, marginTop: 4 }}><Own>{um.cue}</Own></p>
        <p style={{ fontSize: 18, fontWeight: 650, marginTop: 22 }}>{ago(um.since) === "Today" ? "Now" : "Today"}</p>
        <div style={{ position: "relative", marginTop: 4 }}>
          <h1 className="arrives" style={{ fontSize: `max(24px, ${u(fit(text, 44))})`, letterSpacing: "-.045em", lineHeight: 1.08 }}>{text}</h1>
          <div className="flee" style={{ position: "absolute", left: 0, top: 0 }}><Plug /></div>
        </div>
      </div>
      <div className="abs" style={{ left: 0, right: 0, bottom: 0, height: u(276) }}><Cast body="big" face={<Relieved />} className="hop" scale={0.62} style={at(60, 0)} /></div>
      <Go onClick={next}>{last ? "Done" : "Next one"}</Go>
    </main>
  );
}

function End({ list, done, now, more, home }: { list: Um[]; done: Record<number, boolean>; now: boolean; more: number; home: () => void }) {
  const n = Object.values(done).filter(Boolean).length;
  const head = !list.length ? "Nothing is waiting." : now ? "came out with no help." : n === 1 ? "um gone." : "ums gone.";
  return (
    <main className="s" style={colours("green", "milk")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 40px) 24px 190px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
          {list.length > 0 && <div className="fat drop" aria-hidden="true" style={{ fontSize: u(150), letterSpacing: "-.04em", lineHeight: 0.86, color: "var(--yellow)" }}><Letters text={String(n)} /></div>}
          <h1 style={{ fontSize: u(30), letterSpacing: "-.045em", paddingBottom: 6 }}>{list.length > 0 && <span className="sr">{n} </span>}{head}</h1>
        </div>
        {list.length > 0 && <p style={{ padding: "18px 0 12px" }}>{now ? "Tomorrow is the real one. You’ll see your own words again, and no English." : n === list.length ? "You said them on your own, on another day. They won’t come back." : "The rest come back tomorrow, until they come out on their own."}</p>}
        {list.map((x, i) => <div key={x.session.id + x.point.id} className="row spit" style={{ "--i": i } as CSSProperties}>
          <span style={{ fontSize: 19, letterSpacing: "-.02em", lineHeight: 1.2 }}>{x.session.lines[x.point.id]?.en ?? x.point.en}</span>
          <span style={{ flex: "none", fontWeight: 600, color: "var(--yellow)", display: "flex", alignItems: "center", gap: 4 }}>{done[i] && !now ? <><Check /><span className="sr">Gone</span></> : "Tomorrow"}</span>
        </div>)}
        {more > 0 && <p style={{ marginTop: 18 }}>{more} more {more === 1 ? "is" : "are"} waiting at home. No hurry.</p>}
      </div>
      <Cast body="tiny" face={<Bye />} className="hop" style={{ right: 34, bottom: 102 }} />
      <Go onClick={home} icon={<Arrow />} dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }}>Home</Go>
    </main>
  );
}
