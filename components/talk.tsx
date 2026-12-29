"use client";
import type { ReactNode } from "react";
import { Arrow, Back, BigMouth, Cast, Mic, Sound, u } from "@/components/faces";
import { Busy, By, Own, Said, at, colours } from "@/components/kit";
import type { LangCode, Word } from "@/lib/types";
import { useLine, useTake } from "@/lib/useTake";
import { listenFor } from "@/lib/words";

/** The words that were in the way, and the English for each. */
export const Swaps = ({ list }: { list: Word[] }) => <ul className="swaps">{list.map((w) => <li key={w.own}><Own>{w.own}</Own><Arrow /><b>{w.en}</b></li>)}</ul>;

/** Talking into Um's open mouth. */
export function TalkScreen({ title, hint, note, foot, asks, by = "Sarvam 105B, checked by Prism", line, voice, hears, onTake, back }: { title: string; hint: string; note?: ReactNode; /** A way out, under the microphone. */ foot?: { label: string; run: () => void }; /** What one short answer is about. With it, Um answers as soon as it sounds finished. */ asks?: string; /** Who reads this answer. */ by?: string; line: string; voice: { lang?: LangCode }; hears: LangCode; onTake: (wav: Blob, text: string) => Promise<void>; back?: () => void }) {
  const t = useTake(onTake, { who: "um", lang: hears, words: listenFor(), asks });
  useLine(t, line, { ...voice, then: "listen" });
  return (
    <main ref={t.box} {...t.mood} className={`s talk ${t.phase === "chewing" ? "chew" : ""}`} style={colours("ink", "milk")}>
      <div className="top" style={{ right: 16 }}>
        {back ? <button className="round" aria-label="Back" onClick={back}><Back /></button> : <span className="round" />}
        {t.phase === "idle" && <button className="round" aria-label="Hear Um again" onClick={() => void t.say(line, { ...voice, then: "listen" })}><Sound /></button>}
      </div>
      <h1 className="abs" style={{ left: 34, right: 34, top: u(30), height: u(92), display: "grid", placeItems: "center", textAlign: "center", fontSize: title.length > 52 ? "max(20px, calc(var(--u) * 24))" : u(30), lineHeight: 1.04, letterSpacing: "-.035em" }}><span style={{ maxWidth: u(270), whiteSpace: "pre-line" }}>{title}</span></h1>
      <Cast body="talk" face={<BigMouth />} className="body" style={at(-80, 122)} />
      <div className="abs hint" style={{ ...at(62, 356), width: u(266), height: u(150), display: "grid", placeItems: "center", textAlign: "center", color: "var(--milk)", fontSize: "max(17px, calc(var(--u) * 21))", letterSpacing: "-.025em", lineHeight: 1.18 }} aria-live="polite">
        {t.phase === "idle" && (note ?? <p><Said text={hint} /></p>)}
        {t.phase === "on" && <div style={{ color: "var(--yellow)" }}>
          <div className="bars" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => <i key={i} />)}</div>
          <p style={{ color: "var(--milk)", marginTop: 10 }}>{t.waiting ? "Go on, or tap to finish" : t.heard ? <span data-clock style={{ whiteSpace: "nowrap" }}>0:00</span> : "Take your time"}</p><p style={{ color: "var(--milk)" }}><By>Saaras v4 is listening</By></p>
        </div>}
        {t.phase === "error" && <div><p style={{ fontSize: 18 }}>{t.error}</p>{t.again && <button onClick={t.again} style={{ marginTop: 10, padding: "10px 20px", borderRadius: 30, background: "var(--yellow)", color: "var(--ink)", fontWeight: 600 }}>Send it again</button>}</div>}
      </div>
      {t.phase !== "chewing"
        ? <button className={`mic abs ${t.phase === "idle" ? "wait" : ""}`} style={at(151, 596)} onClick={t.tap} disabled={t.asking} aria-label={t.phase === "on" ? "Stop recording" : "Start recording"}>{t.phase === "on" ? <i /> : <Mic size={34} />}</button>
        : <p className="abs" role="status" style={{ left: 0, right: 0, top: u(520), textAlign: "center", color: "var(--ink)", fontSize: u(30), fontWeight: 600, letterSpacing: "-.04em" }}><Busy says="Chewing on it" /><By>{by}</By></p>}
      {foot && t.phase !== "chewing" && <button className="abs" onClick={foot.run} style={{ left: "50%", top: u(694), translate: "-50% 0", minHeight: 48, padding: "0 22px", color: "var(--ink)", fontSize: 18, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4, whiteSpace: "nowrap" }}>{foot.label}</button>}
    </main>
  );
}
