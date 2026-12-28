"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Arrow, Back, Cast, Mic, Pages, Sheet, Sound, Strict, u, type Verdict } from "@/components/faces";
import { Block, By, Go, Heard, Letters, Own, Quote, Said, Steps, at, colours, fit, newId, patchViva, type P, type View } from "@/components/kit";
import { findShelf, keepShelf, post, prepare, send } from "@/lib/client";
import { mix } from "@/lib/languages";
import { noise } from "@/lib/noise";
import { LEVEL, QUESTIONS, REASON, pushedOn, told as toldOf, vivaOf } from "@/lib/topic";
import type { Claim, Depth, LangCode, Report, Result, Shelf, Topic, Turn, Viva as Exam } from "@/lib/types";
import type { PDFDocumentProxy } from "unpdf/pdfjs";
import { useLine, useTake } from "@/lib/useTake";
import { listenFor, unread } from "@/lib/words";

export const Bars = ({ n = 19 }: { n?: number }) => <div className="bars" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>;

const Oops = ({ t }: { t: ReturnType<typeof useTake> }) => t.phase === "error" ? <p className="abs dark" role="alert" style={{ zIndex: 5, left: 22, right: 22, bottom: 98, borderRadius: 26, padding: "14px 20px" }}>{t.error}</p> : null;

/** One button that records, shows the sound, and offers to send again if the network fails. */
export function Recorder({ t, ready, label }: { t: ReturnType<typeof useTake>; ready: boolean; label: string }) {
  const again = t.phase === "error" && t.again;
  return <>
    <Oops t={t} />
    <Go onClick={again || t.tap} disabled={!ready || t.phase === "chewing" || t.asking} label={t.phase === "on" ? "I’m done" : undefined} icon={t.phase === "on" ? <><span style={{ flex: 1, color: "var(--yellow)", scale: "1 .62" }}><Bars n={t.waiting || !t.heard ? 5 : 11} /></span><i style={{ flex: "none", width: 24, height: 24, borderRadius: 6, background: "var(--pink)" }} /></> : <Mic />}>
      {t.phase === "on" ? <span><span data-clock>0:00</span>{t.waiting ? " Tap if done" : t.heard ? "" : " Take your time"}<By>Saaras v4</By></span> : t.phase === "chewing" ? <span>Thinking about that<By>Sarvam 105B and Prism</By></span> : again ? "Send it again" : label}</Go>
  </>;
}

/** The examiner, a line of text above, and one button that records the answer. */
function Stand({ t, title, size, before, note, look = "unmoved", ready, back, sayit, lang, bar, low, reading, closer, children }: {
  t: ReturnType<typeof useTake>; title: string; size?: number; before?: ReactNode; note?: ReactNode; look?: Verdict; ready: boolean; back: () => void; sayit?: string; lang: LangCode; bar?: ReactNode; low?: boolean; reading?: boolean; closer?: boolean; children?: ReactNode;
}) {
  return (
    <main ref={t.box} {...t.mood} className={`s ${closer ? "closer" : ""} ${reading ? "reading" : ""}`} style={colours("green", "milk")}>
      <div className="lean"><Cast body="examiner" face={<Strict look={look} />} className="rise" style={at(25, low ? 520 : 330)} /></div>
      <div className="abs scroll" style={{ left: 26, right: 24, top: u(72), maxHeight: u(low ? 440 : 252) }} aria-live="polite">
        {before}
        <h1 style={{ fontSize: u(size ?? fit(title, 42)), lineHeight: 1.05 }}><Said text={title} /></h1>
        {note && <div className="in" key={title} style={{ marginTop: 14, color: "#cfe8df", fontSize: 17, lineHeight: 1.3 }}>{note}</div>}
      </div>
      <div className="top" style={{ right: 16 }}>
        <button className="round" aria-label="Back" onClick={back}><Back /></button>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{bar}
          {sayit && t.phase !== "on" && t.phase !== "chewing" && <button className="round" aria-label="Hear the question" onClick={() => void t.say(sayit, { lang, then: "listen" })}><Sound /></button>}</span>
      </div>
      {children ?? <Recorder t={t} ready={ready} label="Answer" />}
      {children && <Oops t={t} />}
    </main>
  );
}

const BASIS = (q: Turn, doc: boolean, spoke: boolean) => (doc && !spoke && q.act === "open" ? "From your document" : q.basis === "document" ? `From page ${q.page} of your document` : q.basis === "said" ? "From what you said" : doc ? "Beyond your document" : "About the subject");
type Step = { claims: Claim[]; depth?: Depth; map: Topic[]; turn: Turn } & Partial<{ result: Result }>;

/** He reads everything first, says what he understood, then asks about it. Every question comes from the last answer. */
export function Viva({ state, go, change, view }: P & { view: Extract<View, { name: "viva" }> }) {
  // Coming back to the same topic goes on where they stopped.
  const [id, setId] = useState(view.id ?? state.vivas.find((v) => !v.result && (view.from || view.chat || view.report) && v.from === view.from && v.report === view.report && (v.from || v.report || v.chat === view.chat))?.id);
  const v = state.vivas.find((x) => x.id === id), report = state.reports.find((r) => r.id === (v?.report ?? view.report));
  const own = state.profile!.lang, lang = v?.lang ?? state.profile!.exam ?? "en";
  const [words, setWords] = useState(v?.told ?? "");
  const told = [toldOf(state, v ?? view), words && `Told to you, the examiner:\n${words}`].filter(Boolean).join("\n\n");
  const [err, setErr] = useState("");
  const shelf = useRef<Promise<Shelf | undefined>>(undefined);
  useEffect(() => { shelf.current = findShelf(report?.id); }, [report?.id]);
  const back = () => go(report ? { name: "report", report: report.id } : { name: "home" });

  /** Read first, ask later. */
  const opened = useRef("");
  const open = useCallback(async (said: string, l: LangCode, spoken = "") => {
    setErr("");
    const r = await post<{ title: string; field: string; map: Topic[]; heard: string[]; question: string; topic: string }>("/api/viva", { do: "open", lang: l, told: said });
    const next: Exam = {
      id: v?.id ?? newId(), createdAt: Date.now(), lang: l, title: r.title || "Your topic", field: r.field, heard: r.heard, map: r.map, most: QUESTIONS,
      from: v?.from ?? view.from, chat: v?.chat ?? view.chat, report: v?.report ?? view.report, ...(spoken && { told: spoken }),
      turns: [{ act: "open", topic: r.topic, question: r.question, basis: "said" }],
    };
    prepare(r.question, "professor", l);
    change((st) => ({ ...st, vivas: [next, ...st.vivas.filter((x) => x.id !== next.id)] }));
    setId(next.id);
    history.replaceState({ ...history.state, view: { name: "viva", id: next.id } }, "");
  }, [change, v, view]);
  useEffect(() => {
    if (v || !told || opened.current === told) return;
    opened.current = told;
    open(told, lang).catch((e) => setErr((e as Error).message));
  }, [v, told, lang, open]);
  const [swapping, setSwapping] = useState(false);
  const swap = async () => {
    const l = lang === "en" ? own : "en";
    setSwapping(true);
    try { await open(told, l, v?.told); change((s) => ({ ...s, profile: { ...s.profile!, exam: l } })); } catch (e) { setErr((e as Error).message); }
    setSwapping(false);
  };

  const q = v?.begun && !v.result ? v.turns.at(-1)! : undefined, n = v?.turns.length ?? 0, last = !!v && n >= v.most;
  const ask = useCallback(async (turns: Turn[], end: boolean): Promise<Step> =>
    post<Step>("/api/viva", { do: end ? "end" : "next", lang, told, title: v!.title, field: v!.field, map: v!.map, turns, most: v!.most, shelf: await shelf.current }), [lang, told, v]);
  const thought = useRef<{ text: string; reply: Promise<Step> } | null>(null);
  const think = useCallback((text: string) => {
    if (thought.current?.text === text) return thought.current.reply;
    const reply = ask([...v!.turns.slice(0, -1), { ...v!.turns.at(-1)!, answer: text }], last);
    thought.current = { text, reply };
    reply.then((r) => { if (r.turn) prepare(`${r.turn.reply ?? ""} ${r.turn.question}`.trim(), "professor", lang); }, () => { thought.current = null; });
    return reply;
  }, [ask, v, last, lang]);

  const t = useTake(useCallback(async (_: Blob, text: string) => {
    if (!v) { setWords(text); await open(`Told to you, the examiner:\n${text}`, lang, text); return; }
    const r = await think(text);
    thought.current = null;
    change(patchViva(v.id, (x) => ({ ...x, map: r.map ?? x.map, ...(r.result && { result: r.result }), turns: [...x.turns.slice(0, -1), { ...x.turns.at(-1)!, answer: text, claims: r.claims ?? [], ...(r.depth !== undefined && { depth: r.depth }) }, ...(r.turn ? [r.turn] : [])] })));
    if (r.result) noise(r.result.marks.some((m) => m.level > 1) ? "happy" : "sad", "professor");
  }, [v, lang, open, think, change]), { who: "professor", lang: own, words: listenFor(report), asks: q?.question, ...(q && { ahead: think }) });
  const line = q ? `${q.reply ?? ""} ${q.question}`.trim() : "";
  useLine(t, line, { lang, then: "listen" });

  const [ending, setEnding] = useState(false);
  /** They want to stop here. What they answered still counts. */
  const end = async () => {
    setEnding(true); setErr("");
    try {
      const done = v!.turns.filter((x) => x.answer !== undefined), r = await ask(done, true);
      change(patchViva(v!.id, (x) => ({ ...x, turns: done, result: r.result })));
    } catch (e) { setErr((e as Error).message); }
    setEnding(false);
  };

  if (v?.result) return <Outcome v={v} r={v.result} back={back} home={() => go({ name: "home" })}
    more={() => change(patchViva(v.id, (x) => ({ ...x, result: undefined, most: x.turns.length + 3, turns: [...x.turns, { act: "challenge", topic: x.result!.marks[0]?.name ?? x.title, question: x.result!.next, basis: "subject" }] })))} />;
  if (!v && !told) return <Stand t={t} back={back} lang={own} ready title="What do you want to defend?" size={50} note={`Tell me everything you know about it, in ${mix(own)}. Then I will ask.`}><Recorder t={t} ready label="Tell him" /></Stand>;
  if (!v || !v.begun || ending) return !v || ending || swapping
    ? <Stand t={t} back={back} lang={lang} ready={false} reading={!err} title={err || (ending ? "Let me think about what you showed me." : "Let me read what you said first.")} size={err ? 32 : 46}>{err ? <Go onClick={() => { if (ending || v) return void end(); setErr(""); open(told, lang).catch((e) => setErr((e as Error).message)); }}>Try again</Go> : <Go onClick={() => {}} disabled>{ending ? "Looking for proof in your words" : "Reading"}</Go>}</Stand>
    : <Stand t={t} back={back} lang={lang} low ready title={v.title} size={fit(v.title, 46)} before={<p style={{ fontSize: 17, marginBottom: 8, color: "#cfe8df" }}>So this is about</p>} note={<>
      {v.heard.length > 0 && <><p style={{ fontWeight: 650, color: "var(--milk)" }}>What I understood from you</p>{v.heard.map((h) => <p key={h} style={{ marginTop: 7, display: "flex", gap: 9 }}><i aria-hidden="true" style={{ width: 7, height: 7, marginTop: 8, borderRadius: 4, background: "var(--yellow)", flex: "none" }} /><Own>{h}</Own></p>)}</>}
      {own !== "en" && <button className="pill" onClick={swap} style={{ marginTop: 14 }} aria-label={`He speaks ${mix(lang)}. Tap to change.`}>He asks in {mix(lang)}. Change</button>}
      <p style={{ marginTop: 14 }}>I may ask about {v.map.slice(0, 5).map((m) => m.name).join(", ")}.</p>
    </>}><Go dark={false} style={{ background: "var(--yellow)", color: "var(--ink)" }} onClick={() => change(patchViva(v.id, (x) => ({ ...x, begun: true })))}>I’m ready</Go></Stand>;

  const idle = t.phase !== "on" && t.phase !== "chewing";
  return <Stand t={t} back={back} lang={lang} look="asking" ready sayit={line} closer={q!.act === "challenge"} title={q!.question}
    bar={<>{idle && n > 2 && <button className="link" style={{ padding: "0 8px" }} onClick={() => void end()}>Stop here</button>}<span aria-label={`Question ${n} of ${v.most}`} style={{ padding: "0 6px" }}>{n} of {v.most}</span></>}
    before={q!.reply ? <p className="in" style={{ background: "#ffffff1f", borderRadius: 20, padding: "10px 16px", marginBottom: 12, fontSize: 16, lineHeight: 1.25 }}><Own>{q!.reply}</Own></p> : undefined}
    note={err || <>{BASIS(q!, !!report, !!(v.from || v.chat))}{idle && <Heard text={v.turns.at(-2)?.answer} />}</>} />;
}

/** What they showed, with their own words as the proof. No marks out of a hundred: nobody has checked such a number against real examiners. */
function Outcome({ v, r, back, home, more }: { v: Exam; r: Result; back: () => void; home: () => void; more: () => void }) {
  // What he never tested is said out loud, so a short bar is not read as a failure.
  const left = v.map.filter((m) => !r.marks.some((x) => x.name === m.name)).map((m) => m.name);
  const held = r.marks.filter((m) => m.level > 1).length, all = held === r.marks.length, wrong = v.turns.flatMap((t) => t.claims ?? []).filter((c) => c.ok === "wrong" && !r.mended?.includes(c.said));
  return (
    <main className="s" style={colours("green", "milk")}>
      <div className="lean"><Cast body="examiner" face={<Strict look={held >= r.marks.length / 2 ? "impressed" : "unmoved"} />} scale={0.72} style={at(74, 66)} /></div>
      <div className="scroll up sheet" style={{ top: u(286) }}>
        <h1 style={{ fontSize: u(44) }}>{all ? "I believe you." : held ? `${held} of ${r.marks.length} parts held up.` : "Not yet. But now you know where."}</h1>
        <p style={{ marginTop: 10 }}>{v.title}, {v.turns.filter((t) => t.answer).length} questions</p>
        <Block title="How deep you went">
          {r.marks.map((m) => <div key={m.name} style={{ padding: "13px 0", borderTop: "2px solid #17110f1f" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><b style={{ fontWeight: 650 }}><Own>{m.name}</Own></b><span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, flex: "none" }}>{LEVEL[m.level]}<span aria-hidden="true" style={{ display: "flex", gap: 3 }}>{[1, 2, 3, 4].map((k) => <i key={k} style={{ width: 9, height: 18, borderRadius: 5, background: k <= m.level ? "var(--green)" : "#17110f24" }} />)}</span></span></div>
            {m.quote && <p style={{ marginTop: 6, fontSize: 16 }}>“<Own>{m.quote}</Own>”</p>}
            <p style={{ marginTop: 4, fontSize: 16, opacity: 0.78 }}>{m.before ? "You explained this before, but not in your answer here." : REASON[m.level]}{m.level === 2 && !pushedOn(v.turns, m.name) && " He did not push you on this one."}</p>
            {m.next && <p style={{ marginTop: 4, fontSize: 16 }}><b style={{ fontWeight: 650 }}>Next: </b><Own>{m.next}</Own></p>}
          </div>)}
          {left.length > 0 && <p style={{ padding: "13px 0 0", borderTop: "2px solid #17110f1f", fontSize: 16 }}>Not asked this time: <Own>{left.join(", ")}</Own>.</p>}
        </Block>
        {!!r.mended?.length && <Block title="You put this right yourself">{r.mended.map((x) => <p key={x} style={{ margin: "10px 0", padding: "12px 18px", borderRadius: 22, background: "var(--green)", color: "#fff" }}>First you said “<Own>{x}</Own>”. Then you corrected it.</p>)}</Block>}
        {r.good.length > 0 && <Block title="You explained this well">{r.good.map((g) => <Quote key={g.quote} {...g} />)}</Block>}
        {(r.missing.length > 0 || wrong.length > 0) && <Block title="Wrong or missing">
          {wrong.map((c) => <p key={c.said} style={{ margin: "10px 0", padding: "12px 18px", borderRadius: 22, background: "#ff6a8638" }}>You said “<Own>{c.said}</Own>”. Check that again.</p>)}
          {r.missing.map((m) => <p key={m} style={{ margin: "10px 0" }}><Own>{m}</Own></p>)}
        </Block>}
        <Block title="Tell it like this"><Steps list={r.plan} /></Block>
        {r.talk && <Block title="How it was to follow"><p><Own>{r.talk}</Own></p></Block>}
        <section className="dark" style={{ borderRadius: 34, padding: 20, marginTop: 24 }}>
          <p style={{ fontWeight: 650 }}>Be ready for this one</p>
          <p style={{ fontSize: 21, lineHeight: 1.2, letterSpacing: "-.02em", margin: "8px 0 14px" }}><Own>{r.next}</Own></p>
          <button className="press" onClick={more} style={{ minHeight: 50, padding: "0 22px", borderRadius: 26, background: "var(--yellow)", color: "var(--ink)", fontWeight: 600 }}>Answer it now</button>
        </section>
        <details style={{ marginTop: 22 }}><summary style={{ minHeight: 48, fontWeight: 600, cursor: "pointer" }}>Everything we said</summary>
          {v.turns.map((t, i) => <div key={i} style={{ margin: "8px 0 16px" }}><p style={{ fontWeight: 600 }}><Own>{`${t.reply ? `${t.reply} ` : ""}${t.question}`}</Own></p><p style={{ marginTop: 4 }}><Own>{t.answer || "No answer"}</Own></p></div>)}</details>
      </div>
      <div className="veil" style={{ background: "linear-gradient(transparent, var(--paper) 34%)" }} />
      <div className="top"><button className="round" aria-label="Back" onClick={back}><Back /></button></div>
      <Go onClick={home}>Done</Go>
    </main>
  );
}

/* ---------- Bringing a document ---------- */
const MAX_MB = 60, SCAN_MB = 4.2, MOST = 30;
type Tell = (words: string) => void;
type File1 = { pages: string[]; scan?: boolean; /** Pages of a scan that gave no words, counted from 1. */ missed?: number[] };
/** A phone photo is far bigger than reading needs. */
async function shrink(file: File): Promise<File> {
  const img = await createImageBitmap(file).catch(() => { throw new Error("I can’t open that picture. Take a new photo or a screenshot of it."); });
  const k = Math.min(1, 1900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.84));
  return new File([blob!], "page.jpg", { type: "image/jpeg" });
}
async function scan(file: File, lang: LangCode): Promise<string[]> {
  const f = new FormData();
  f.set("file", file, file.name.replace(/[^\w.-]/g, "_")); f.set("lang", lang);
  return (await send<{ pages: string[] }>("/api/document", f)).pages;
}
/** A scan too big to send in one go is drawn here, on the phone, and sent page by page. */
async function scanPages(pdf: PDFDocumentProxy, lang: LangCode, tell: Tell): Promise<{ pages: string[]; missed: number[] }> {
  const { renderPageAsImage } = await import("unpdf"), n = Math.min(pdf.numPages, MOST), pages: string[] = Array(n).fill("");
  const missed: number[] = [];
  let next = 0, done = 0, why: unknown;
  const say = () => tell(`Reading page ${Math.min(done + 1, n)} of ${pdf.numPages > n ? `the first ${n}` : n}.`);
  say();
  // Three at a time: faster than one, and a small phone still has room.
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let i = next++; i < n; i = next++) {
      try {
        const picture = await renderPageAsImage(pdf, i + 1, { width: 1500, format: "jpeg", quality: 0.8 });
        pages[i] = (await scan(new File([new Uint8Array(picture)], "page.jpg", { type: "image/jpeg" }), lang)).join("\n\n");
      } catch (e) { missed.push(i + 1); why = e; } // an empty page, or one that would not open
      done++; say();
    }
  }));
  if (missed.length === n) throw why;
  return { pages, missed: missed.sort((a, b) => a - b) };
}
async function readFile(file: File, lang: LangCode, tell: Tell): Promise<File1> {
  if (file.type.startsWith("image/")) return { pages: [(await scan(await shrink(file), lang)).join("\n\n")], scan: true };
  if (file.size > MAX_MB * 1e6) throw new Error(`That file is over ${MAX_MB} MB. Try one with smaller pictures.`);
  if (/\.txt$|\.md$/i.test(file.name)) return { pages: (await file.text()).match(/[\s\S]{1,6000}/g) ?? [] };
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new Error("I can read PDFs and photos. Save it as a PDF and try again.");
  const { extractText, getDocumentProxy } = await import("unpdf");
  let pages: string[], pdf: PDFDocumentProxy;
  try {
    pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    pages = ((await extractText(pdf, { mergePages: false })).text as string[]).slice(0, 200);
  } catch (e) {
    throw new Error((e as Error)?.name === "PasswordException" ? "That PDF is locked with a password. Save a copy without one and try again." : "That file is damaged, or it isn’t really a PDF. Download it again, or export it once more.");
  }
  // Pages with almost no words are pictures of pages, so someone has to look at them.
  if (pages.join("").replace(/\s/g, "").length > 60 * pages.length) return { pages };
  if (file.size > SCAN_MB * 1e6 || pages.length > 10) return { ...(await scanPages(pdf, lang, tell)), scan: true };
  return { pages: await scan(new File([file], "scan.pdf", { type: "application/pdf" }), lang), scan: true };
}

export function Bring({ state, go, change }: P) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const take = async (files: File[]) => {
    if (!files.length) return;
    setErr(""); setBusy(files.length > 1 ? `Reading ${files.length} pages.` : "Reading it.");
    try {
      const lang = state.profile!.lang, read: File1[] = [];
      for (let i = 0; i < Math.min(files.length, 10); i += 3) read.push(...await Promise.all(files.slice(i, Math.min(i + 3, 10)).map((f) => readFile(f, lang, setBusy))));
      const pages = read.flatMap((r) => r.pages);
      let before = 0;
      const missed = read.flatMap((r) => { const from = before; before += r.pages.length; return (r.missed ?? []).map((n) => n + from); });
      setBusy(pages.length > 1 ? `Reading all ${pages.length} pages.` : "Reading it.");
      const { shelf, ...r } = await post<{ title: string; field: string; ideas: Report["ideas"]; shelf: Shelf }>("/api/document", { pages });
      const report: Report = { id: newId(), createdAt: Date.now(), title: r.title || files[0].name.replace(/\.\w+$/, ""), field: r.field, pages: pages.length, ideas: r.ideas, ...(missed.length && { missed }) };
      await keepShelf(report.id, shelf);
      change((s) => ({ ...s, reports: [report, ...s.reports] }));
      go({ name: "report", report: report.id }, true);
    } catch (e) { setErr((e as Error).message); setBusy(""); }
  };
  const sample = async () => {
    try { const r = await fetch("/sample-report.pdf"); if (!r.ok) throw 0; await take([new File([await r.blob()], "sample-report.pdf", { type: "application/pdf" })]); } catch { setErr("The sample didn’t load. Check your internet and try again."); }
  };
  return (
    <main className={`s ${busy ? "reading" : ""}`} style={colours("red", "milk")}>
      <div className="top"><button className="round" aria-label="Back" onClick={() => history.back()}><Back /></button></div>
      <h1 className="abs" aria-live="polite" style={{ left: 26, right: 10, top: u(72), fontSize: u(54) }}>{busy || <>Bring your<br />notes.</>}</h1>
      <div className="abs" style={{ zIndex: 3, left: 28, right: 40, top: u(190), fontSize: "clamp(15px, calc(var(--u) * 18), 18px)", lineHeight: 1.2 }}>
      <p role={err ? "alert" : undefined}>{err || (busy ? "Finding the ideas he can ask about." : "A report, a chapter, or photos of your handwriting. Any subject. The words are read once, then stay on your phone.")}</p>
      {!busy && <button className="link" onClick={() => void sample()}>Nothing here? Try a sample report</button>}
      </div>
      <Cast body="sheet" face={<Sheet />} className="rise" style={at(25, 326)} />
      <input ref={input} type="file" multiple accept=".pdf,.txt,.md,application/pdf,text/plain,image/*" className="sr" tabIndex={-1} aria-label="Your notes" onChange={(e) => { void take([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <Go onClick={() => input.current?.click()} disabled={!!busy} icon={<Pages />}>{busy ? "Give me a few seconds" : "Choose a PDF or photos"}</Go>
    </main>
  );
}

export function ReportScreen({ state, go, report }: P & { report: Report }) {
  const past = vivaOf(state, report), open = past.find((v) => !v.result);
  return (
    <main className="s" style={colours("red", "milk")}>
      <div className="abs scroll" style={{ inset: 0, padding: "calc(max(12px, env(safe-area-inset-top)) + 50px) 24px 120px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
          <div className="fat drop" style={{ fontSize: u(150), lineHeight: 0.86, color: "var(--yellow)" }}><Letters text={String(report.ideas.length)} /></div>
          <p style={{ fontSize: u(29), letterSpacing: "-.04em", lineHeight: 1.02, paddingBottom: 6 }}>ideas he can<br />ask about</p>
        </div>
        <h1 style={{ fontSize: 24, letterSpacing: "-.03em", lineHeight: 1.1, margin: "20px 0 16px" }}><Own>{report.title}</Own></h1>
        {!!report.missed?.length && <p style={{ margin: "-6px 0 16px" }}>{unread(report.missed)}</p>}
        {past.filter((v) => v.result).map((v) => <button key={v.id} className="row" onClick={() => go({ name: "viva", id: v.id })}><span><b>Last viva</b><br />{v.result!.marks.filter((m) => m.level > 1).length} of {v.result!.marks.length} parts held up</span><Arrow /></button>)}
        {report.ideas.map((i) => <div key={i.name} className="row" style={{ alignItems: "flex-start" }}><span><span style={{ fontSize: 21, fontWeight: 600, letterSpacing: "-.03em" }}><Own>{i.name}</Own></span><br /><Own>{i.note}</Own></span><span style={{ flex: "none", fontSize: 15, paddingTop: 4 }}>page {i.page}</span></div>)}
      </div>
      <div className="veil" />
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--red)" }}><Back /></button></div>
      <Go onClick={() => go(open ? { name: "viva", id: open.id } : { name: "viva", report: report.id })}>{open ? "Go on with the viva" : "Face the examiner"}</Go>
    </main>
  );
}
