"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Arrow, Back, Cast, Check, Mic, Pages, Sheet, Sound, Strict, u, type Verdict } from "@/components/faces";
import { Go, Letters, Said, at, colours, newId, patch, type P } from "@/components/kit";
import { post } from "@/lib/client";
import { lang } from "@/lib/languages";
import { reportScore, saidInEnglish, splitEnglish, takeOf, undefended } from "@/lib/logic";
import type { Item, Report, Session, State, Take, Verdicts } from "@/lib/types";
import { noise } from "@/lib/noise";
import { useLine, useTake } from "@/lib/useTake";
import { listenFor } from "@/lib/words";

export const Bars = ({ n = 19 }: { n?: number }) => <div className="bars" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>;

const Oops = ({ t }: { t: ReturnType<typeof useTake> }) => t.phase === "error" ? <p className="abs dark" role="alert" style={{ zIndex: 5, left: 22, right: 22, bottom: 98, borderRadius: 26, padding: "14px 20px" }}>{t.error}</p> : null;

/** One button that records, shows the sound, and offers to send again if the network fails. */
export function Recorder({ t, ready, label }: { t: ReturnType<typeof useTake>; ready: boolean; label: string }) {
  const again = t.phase === "error" && t.again;
  return <>
    <Oops t={t} />
    <Go onClick={again || t.tap} disabled={!ready || t.phase === "chewing" || t.asking} label={t.phase === "on" ? "I’m done" : undefined} icon={t.phase === "on" ? <><span style={{ flex: 1, color: "var(--yellow)", scale: "1 .62" }}><Bars n={t.waiting || !t.heard ? 7 : 15} /></span><i style={{ width: 24, height: 24, borderRadius: 6, background: "var(--pink)" }} /></> : <Mic />}>
      {t.phase === "on" ? <span><span data-clock>0:00</span>{t.waiting ? " Is that all?" : t.heard ? "" : " Take your time"}</span> : t.phase === "chewing" ? "Listening to that" : again ? "Send it again" : label}</Go>
  </>;
}

/** The examiner, a line of text above, and one button that records the answer. */
export function Stand({ t, title, size, note, look = "unmoved", ready, back, sayit, closer, children }: {
  t: ReturnType<typeof useTake>; title: string; size: number; note?: ReactNode; look?: Verdict; ready: boolean; back: () => void; sayit?: string; closer?: boolean; children?: ReactNode;
}) {
  return (
    <main ref={t.box} {...t.mood} className={`s ${closer ? "closer" : ""} ${look === "impressed" ? "cheer" : ""}`} style={colours("green", "milk")}>
      <div className="top" style={{ right: 16 }}>
        <button className="round" aria-label="Back" onClick={back}><Back /></button>
        {sayit && <button className="round" aria-label="Hear the question" onClick={() => void t.say(sayit, { then: "listen" })}><Sound /></button>}
      </div>
      <div className="lean"><Cast body="examiner" face={<Strict look={look} />} className="rise" style={at(25, 322)} /></div>
      <div className="abs" style={{ left: 26, right: 26, top: u(74) }} aria-live="polite">
        <h1 style={{ fontSize: u(size) }}><Said text={title} /></h1>
        {note && <div className="in" key={title} style={{ marginTop: 14, color: "#b9dfd1", fontSize: 17, lineHeight: 1.3 }}>{note}</div>}
      </div>
      {children ?? <Recorder t={t} ready={ready} label="Answer" />}
      {children && <Oops t={t} />}
    </main>
  );
}

const MAX_MB = 25;
async function readFile(file: File): Promise<string[]> {
  if (file.size > MAX_MB * 1e6) throw new Error(`That file is over ${MAX_MB} MB. Try one with smaller pictures.`);
  if (/\.txt$|\.md$/i.test(file.name)) return (await file.text()).match(/[\s\S]{1,6000}/g) ?? [];
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new Error("I can read PDFs. Save your report as a PDF and try again.");
  const { extractText, getDocumentProxy } = await import("unpdf");
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    return ((await extractText(pdf, { mergePages: false })).text as string[]).slice(0, 200);
  } catch (e) {
    throw new Error((e as Error)?.name === "PasswordException" ? "That PDF is locked with a password. Save a copy without one and try again." : "That file is damaged, or it isn’t really a PDF. Download it again, or export it once more.");
  }
}

export function Bring({ go, change }: P) {
  const [pages, setPages] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const take = async (file?: File) => {
    if (!file) return;
    setBusy(true); setErr(""); setPages(0);
    try {
      const text = await readFile(file);
      setPages(text.length);
      const r = await post<{ title: string; items: Item[] }>("/api/report", { pages: text });
      const report: Report = { id: newId(), createdAt: Date.now(), title: r.title || file.name.replace(/\.\w+$/, ""), pages: text.length, items: r.items };
      change((s) => ({ ...s, reports: [report, ...s.reports] }));
      go({ name: "report", report: report.id }, true);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const sample = async () => {
    try { const r = await fetch("/sample-report.pdf"); if (!r.ok) throw 0; await take(new File([await r.blob()], "sample-report.pdf", { type: "application/pdf" })); } catch { setErr("The sample didn’t load. Check your internet and try again."); }
  };
  return (
    <main className={`s ${busy ? "reading" : ""}`} style={colours("red", "milk")}>
      <div className="top"><button className="round" aria-label="Back" onClick={() => history.back()}><Back /></button></div>
      <h1 className="abs" aria-live="polite" style={{ left: 26, right: 10, top: u(72), fontSize: u(58) }}>{busy ? <>Reading {pages > 1 ? `all ${pages} pages` : "your report"}.</> : <>Bring your report.</>}</h1>
      <div className="abs" style={{ zIndex: 3, left: 28, right: 40, top: u(190), fontSize: "clamp(15px, calc(var(--u) * 18), 18px)", lineHeight: 1.2 }}>
      <p role={err ? "alert" : undefined}>{err || (busy ? "Looking for what they will ask you." : "I’ll find the questions before they do. The file stays on your phone. Only its words are read.")}</p>
      {!busy && <button onClick={() => void sample()} style={{ minHeight: 46, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>No PDF here? Try a sample report</button>}
      </div>
      <Cast body="sheet" face={<Sheet />} className="rise" style={at(25, 326)} />
      <input ref={input} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="sr" tabIndex={-1} aria-label="Your report" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
      <Go onClick={() => input.current?.click()} disabled={busy} icon={<Pages />}>{busy ? "Give me a few seconds" : "Choose a PDF"}</Go>
    </main>
  );
}

const sessionFor = (state: State, r: Report, n: number) => state.sessions.find((s) => s.reportId === r.id && s.item === n);

export function ReportScreen({ state, go, report }: P & { report: Report }) {
  const got = report.items.map((_, n) => sessionFor(state, report, n));
  const c = reportScore(report, state.sessions), total = c.ideas + c.coldIdeas;
  const begun = got.some(Boolean);
  const warm = report.items.every((i, n) => i.cold || got[n]);
  return (
    <main className="s" style={colours("red", "milk")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 50px) 24px 70px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
          <div className="fat drop" style={{ fontSize: u(150), lineHeight: 0.86, color: "var(--yellow)" }}><Letters text={String(begun ? c.say : total)} /></div>
          <p style={{ fontSize: u(29), letterSpacing: "-.04em", lineHeight: 1.02, paddingBottom: 6 }}>{begun ? <>of {c.ideas} said<br />in English</> : <>ideas to<br />defend</>}</p>
        </div>
        {begun && <dl style={{ display: "grid", gap: 9, marginTop: 20 }}>
          {([["You know", c.know, c.ideas], ["You can say", c.say, c.ideas], ["Surprise round", c.cold, c.coldIdeas]] as const).filter((r) => r[2]).map(([label, n, of], i) => (
            <div key={label} style={{ display: "grid", gridTemplateColumns: "124px 1fr auto", alignItems: "center", gap: 10 }}>
              <dt>{label}</dt>
              <span aria-hidden="true" style={{ display: "flex", gap: 4 }}>{Array.from({ length: of }, (_, k) => <i key={k} style={{ flex: 1, height: 16, borderRadius: 8, background: k < n ? ["var(--milk)", "var(--yellow)", "var(--blue)"][i] : "#00000038" }} />)}</span>
              <dd style={{ margin: 0, fontWeight: 600 }}>{i === 2 && !c.coldDone ? "Not yet" : `${n} of ${of}`}</dd>
            </div>))}
        </dl>}
        <h1 style={{ fontSize: 22, letterSpacing: "-.03em", lineHeight: 1.1, margin: "20px 0 22px" }}>{report.title}</h1>
        {report.items.map((item, n) => {
          const s = got[n], left = s ? undefended(s).length : 0, shut = item.cold && !warm;
          return (
            <button key={n} className="row" disabled={shut} style={{ opacity: shut ? 0.62 : 1 }} onClick={() => go({ name: "defend", report: report.id, n })}>
              <span><b>{item.cold && !s ? "Surprise question" : item.question}</b><br />
                <span style={{ fontSize: 16 }}>{s ? (left ? `${item.points.length - left} of ${item.points.length} ideas` : "Defended") : shut ? "Opens when you finish the others" : item.cold ? "No second chance, no help" : `From page ${[...new Set(item.points.map((p) => p.page))].join(" and ")}`}</span></span>
              {s && !left ? <Check /> : <Arrow />}
            </button>
          );
        })}
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--red)" }}><Back /></button></div>
    </main>
  );
}

const short = (s: string, n = 110) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s);

/** One question from the report. A thin answer gets pushed once. Then we find out if it was the idea or the English. */
export function Defend({ state, go, change, report, n }: P & { report: Report; n: number }) {
  const item = report.items[n];
  const s = sessionFor(state, report, n);
  const first = s && takeOf(s, "english"), second = s && takeOf(s, "professor");
  const left = s ? undefended(s) : item.points;
  const pushing = !!first && !second && !item.cold && left.length > 0 && !takeOf(s!, "own");
  const over = !!first && !pushing;
  const push = s?.professorQuestion;
  const [err, setErr] = useState("");

  const asked = useRef("");
  const ask = useCallback(async () => {
    if (!s || !first) return;
    setErr("");
    try {
      const { question } = await post<{ question: string }>("/api/push", { question: item.question, answer: first.text, missing: left });
      change(patch(s.id, (x) => ({ ...x, professorQuestion: question })));
    } catch (e) { setErr((e as Error).message); }
  }, [s, first, item.question, left, change]);
  useEffect(() => { if (pushing && !push && asked.current !== s!.id) { asked.current = s!.id; void ask(); } }, [pushing, push, s, ask]);

  const q = over ? undefined : first ? push : item.question;
  const t = useTake(useCallback(async (_: Blob, text: string) => {
    const { english, slipped } = splitEnglish(text);
    const r = await post<{ verdicts: Verdicts; clash: string[] }>("/api/check", { strict: true, points: item.points, question: first ? push : item.question, text: english });
    const take: Take = { kind: first ? "professor" : "english", text: english, at: Date.now(), verdicts: r.verdicts, ...(slipped.length && { slipped }), ...(r.clash.length && { clash: r.clash }) };
    const id = s?.id ?? newId();
    change((st) => s ? patch(id, (x) => ({ ...x, takes: [...x.takes, take] }))(st) : ({ ...st, sessions: [{
      id, createdAt: Date.now(), lang: st.profile!.lang, topic: "report", reportId: report.id, item: n, title: report.title, question: item.question, points: item.points, lines: {}, takes: [take],
    } satisfies Session, ...st.sessions] }));
  }, [s, first, push, item, n, report, change]), { who: "professor", lang: "english", words: listenFor(report), asks: q, quick: 2 });

  const home = () => go({ name: "report", report: report.id });
  useLine(t, q, { then: "listen" });
  const won = over && !left.length;
  useEffect(() => { if (over) noise(won ? "happy" : "sad", "professor"); }, [over, won]);
  if (!over) {
    return <Stand t={t} back={home} look={q ? "asking" : "unmoved"} closer={!!first && !!q} ready={!!q} sayit={q}
      size={!q ? 52 : q.length > 75 ? 31 : q.length > 48 ? 36 : 42} title={err || (q ?? "Not enough yet.")}
      note={first && q ? <>You said: “{short(first.text, 80)}”</> : undefined}>{err ? <Go onClick={ask}>Ask me again</Go> : undefined}</Stand>;
  }

  const hit = item.points.length - left.length, own = takeOf(s!, "own");
  const clash = item.points.find((p) => left.includes(p) && (second ?? first)!.clash?.includes(p.id));
  const show = clash ?? left[0];
  const mine = lang(s!.lang).english;
  const next = report.items.findIndex((x, i) => !x.cold && !sessionFor(state, report, i));
  const onward = () => (next >= 0 ? go({ name: "defend", report: report.id, n: next }, true) : home());
  return (
    <Stand t={t} back={home} look={left.length ? "unmoved" : "impressed"} ready size={left.length ? 46 : 56}
      title={!left.length ? "You held your ground." : hit ? `${hit} of ${item.points.length} ideas got through.` : "That didn’t hold up."}
      note={!left.length ? "Every idea in your report, said by you." : item.cold ? <>Page {show.page} of your report: “{short(show.from!)}”</> : clash ? <>Your report says something else on page {clash.page}. Read it again.</> : "Is it the idea, or the English? Tell me in your own language and we’ll know."}>
      {left.length && !item.cold
        ? <>
          <button className="abs" onClick={onward} style={{ zIndex: 5, left: "50%", translate: "-50% 0", bottom: 94, minHeight: 48, padding: "0 22px", borderRadius: 30, background: "var(--ink)", color: "var(--milk)", fontWeight: 550 }}>{next >= 0 ? "Next question" : "Back to my report"}</button>
          <Go dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" } as CSSProperties} icon={own ? <Arrow /> : <Mic />} onClick={() => go(own ? { name: "story", id: s!.id } : { name: "talk", id: s!.id, kind: "own" })}>{own ? "See what’s stuck" : `Say it in ${mine}`}</Go>
        </>
        : <Go dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }} onClick={onward}>{next >= 0 ? "Next question" : "Back to my report"}</Go>}
    </Stand>
  );
}
