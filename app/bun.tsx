"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Arrow, Back, Bun, Check, Cross, Mic, Play, Sound, u, type Mood } from "@/components/faces";
import { Block, Busy, Dots, Go, HOW, Heard, Own, Quote, Said, Steps, colours, fit, newId, patchChat, spokeIn, type P, type View } from "@/components/kit";
import { heardByUm as everything } from "@/lib/topic";
import { clearedUp, distinct, gotWrong, ownPart } from "@/lib/ground";
import { hush, keepAudio, post, prepare, replay, speak } from "@/lib/client";
import { phrases } from "@/lib/languages";
import { isQuiet, noise } from "@/lib/noise";
import type { Chat, Doubt, LangCode, Part, Review, Score, Slip } from "@/lib/types";
import { touring } from "@/lib/tour";
import { useLine, useTake } from "@/lib/useTake";
import { homeOf, spoken, startIn } from "@/lib/spoken";
import { listenFor } from "@/lib/words";
import { Recorder } from "./viva";

/** What do you want to explain? */
export function Ears({ state, go }: P) {
  const loose = state.chats.filter((c) => !state.sessions.some((s) => s.id === c.from));
  return (
    <main className="s" style={colours("yellow")}>
      <Bun up={0.95} mood="listening" y={640} scale={0.92} />
      <div className="abs scroll" style={{ left: 0, right: 0, top: 0, bottom: "calc(var(--u) * 100 + 60px)", padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 20px" }}>
        <h1 style={{ fontSize: u(50) }}>What do you want to explain?</h1>
        <p style={{ fontSize: 19, margin: "12px 40px 24px 2px" }}>Any subject. Bun asks what he doesn’t get, and tells you if something isn’t right.</p>
        {state.sessions.filter((s) => s.topic !== "report").map((s) => { const c = state.chats.find((x) => x.from === s.id); return <button key={s.id} className="row" onClick={() => { noise("hello", "bun"); go(c ? { name: "bun", id: c.id } : { name: "bun", from: s.id }); }}><b>{s.title}</b><Arrow /></button>; })}
        {loose.map((c) => <button key={c.id} className="row" onClick={() => go({ name: "bun", id: c.id })}><b>{c.title}</b><Arrow /></button>)}
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--yellow)" }}><Back /></button></div>
      <Go onClick={() => go({ name: "bun" })} icon={<Mic />}>Something new</Go>
    </main>
  );
}

const NOTE = { background: "#fff", borderRadius: 22, padding: "11px 16px 13px", fontSize: 16.5, lineHeight: 1.25 };
type Reply = { title: string; parts: Part[]; slips?: Slip[]; kind?: "fix" | "add"; got: string; ask: string; tip?: string; word?: string; left?: string[]; lines?: string[]; unsure?: Doubt[]; open?: string[] };
const score = (parts: Part[]): Score => ({ clear: distinct(parts).filter((p) => p.how === "clear").length, of: distinct(parts).length });

export function Explain({ state, go, change, view }: P & { view: Extract<View, { name: "bun" }> }) {
  const [id, setId] = useState(view.id);
  const c = state.chats.find((x) => x.id === id), s = state.sessions.find((x) => x.id === (c?.from ?? view.from));
  // He talks the way they talked last. What he listens for stays the language they picked.
  const lang = c?.lang ?? s?.lang ?? startIn(state.profile!), own = homeOf(lang, state.profile!), say = phrases(lang), title = c?.title ?? s?.title;
  const [wrong, setWrong] = useState<number[]>([]);
  const [last, setLast] = useState(false);
  const [gone, setGone] = useState(false);
  const [reading, setReading] = useState(false);
  const [err, setErr] = useState("");
  const home = () => go({ name: "home" });

  /** He starts thinking as soon as an answer sounds finished, so the reply is ready when the turn ends. */
  const thought = useRef<{ text: string; reply: Promise<Reply & { lang: LangCode }> } | null>(null);
  const think = useCallback((heard: string, said = heard) => {
    if (thought.current?.text === heard) return thought.current.reply;
    const tongue = spoken(said, own, lang);
    const reply = post<Reply>("/api/bun", { lang: tongue, title, turns: [...(c?.turns ?? []), { who: "you", text: heard }], not: c?.misheard, left: c?.left, had: c?.parts, slips: c?.slips, unsure: c?.unsure, quiet: isQuiet(), do: c?.back ? "back" : undefined }).then((r) => ({ ...r, lang: tongue }));
    thought.current = { text: heard, reply };
    reply.then((r) => { if (r.ask) prepare(`${r.got} ${r.ask}`.trim(), "bun", tongue); }, () => { thought.current = null; });
    return reply;
  }, [c, lang, own, title]);

  /** Um already heard this. Bun gets every word of it, so nobody explains the same thing twice. */
  const heardByUm = c ? "" : everything(s);
  const begun = useRef(false);
  const begin = useCallback(async () => {
    setErr("");
    try {
      const r = await think(heardByUm);
      thought.current = null;
      const next: Chat = { id: newId(), createdAt: Date.now(), lang: r.lang, title: s!.title, from: s!.id, first: score(r.parts), start: r.parts, parts: r.parts, slips: r.slips, word: r.word, left: r.left, back: r.lines, unsure: r.unsure, open: r.open, turns: [{ who: "you", text: heardByUm }, ...(r.lines ? [] : [{ who: "bun" as const, text: `${r.got} ${r.ask}`.trim(), kind: r.kind }])] };
      change((st) => ({ ...st, chats: [next, ...st.chats.filter((x) => x.from !== next.from)] }));
      setId(next.id);
      history.replaceState({ ...history.state, view: { name: "bun", id: next.id } }, "");
    } catch (e) { setErr((e as Error).message); }
  }, [heardByUm, think, s, change]);
  useEffect(() => { if (heardByUm && !begun.current) { begun.current = true; void begin(); } }, [heardByUm, begin]);

  const t = useTake(useCallback(async (wav: Blob, heard: string) => {
    if (c && last) {
      const tongue = spoken(heard, own, lang);
      const r = await post<{ parts: Part[]; slips: Slip[]; review: Review }>("/api/bun", { do: "review", fresh: true, lang: tongue, title, turns: [{ who: "you", text: heard }], slips: c.slips });
      void keepAudio(c.id, wav);
      change(patchChat(c.id, (x) => ({ ...x, lang: tongue, parts: r.parts, slips: r.slips, now: score(r.parts), review: r.review, final: { text: heard, at: Date.now() } })));
      noise("happy", "bun");
      setLast(false);
      return;
    }
    // If they tapped a line he got wrong, he is told which one.
    const off = c?.back?.filter((_, i) => wrong.includes(i)) ?? [];
    const text = gotWrong(off, heard);
    const r = await think(text, heard);
    thought.current = null;
    const turns: Chat["turns"] = [...(c?.turns ?? []), { who: "you", text }], parts = r.parts.length ? r.parts : c?.parts ?? [];
    const next: Chat = {
      ...(c ?? { id: newId(), createdAt: Date.now(), title: title ?? (r.title || "Something new"), from: s?.id, first: score(parts), start: parts }),
      lang: r.lang, parts, slips: r.slips ?? c?.slips, tip: r.tip, turns: r.lines ? turns : [...turns, { who: "bun", text: `${r.got} ${r.ask}`.trim(), kind: r.kind }], word: r.word, left: r.left, back: r.lines, unsure: r.unsure, open: r.open, review: undefined,
    };
    setWrong([]);
    change((st) => spokeIn(r.lang)({ ...st, chats: [next, ...st.chats.filter((x) => x.id !== next.id)] }));
    if (!c) { setId(next.id); history.replaceState({ ...history.state, view: { name: "bun", id: next.id } }, ""); }
  }, [c, s, lang, own, title, think, last, wrong, change]), {
    who: "bun", lang: own, words: listenFor(),
    // Only an answer to his question gets a quick reply. Nobody hurries a whole explanation.
    ...(last || wrong.length ? {} : { ahead: (x: string) => void think(x) }), ...(c && !last && !c.back ? { asks: c.turns.at(-1)?.text } : {}),
  });

  /** Speech recognition got a word wrong and he is asking about it. Forget the word and ask the next thing. */
  const [skipping, setSkipping] = useState(false);
  const notMine = async () => {
    if (!c?.word) return;
    hush(); setSkipping(true);
    const misheard = [...(c.misheard ?? []), c.word], turns = c.turns.slice(0, -1);
    try {
      const r = await post<Reply>("/api/bun", { lang, title, turns, not: misheard, left: c.left, had: c.parts, slips: c.slips, unsure: c.unsure, quiet: isQuiet() });
      change(patchChat(c.id, (x) => ({ ...x, misheard, word: r.word, left: r.left, parts: r.parts, slips: r.slips, unsure: r.unsure, open: r.open, tip: r.tip, back: r.lines, turns: r.lines ? turns : [...turns, { who: "bun", text: `${r.got} ${r.ask}`.trim(), kind: r.kind }] })));
    } catch { noise("sad", "bun"); }
    setSkipping(false);
  };

  /** He understood. Now he says what worked, where he got lost, and how to tell it better. */
  const finish = async () => {
    if (!c) return;
    hush(); setReading(true); setErr("");
    try {
      const r = await post<{ parts: Part[]; review: Review }>("/api/bun", { do: "review", lang, title, turns: c.turns, slips: c.slips, unsure: c.unsure, had: c.parts });
      // Keep the count they have just seen. Judging it all again could show another number for the same words.
      const parts = c.parts.length ? c.parts : r.parts;
      change(patchChat(c.id, (x) => ({ ...x, parts, now: score(parts), review: r.review })));
      noise("happy", "bun");
    } catch (e) { setErr((e as Error).message); }
    setReading(false);
  };

  const at = c?.review && !last ? "done" : c && last ? "last" : c?.back ? "back" : "ask";
  const ask = at === "ask" ? c?.turns.at(-1)?.text : undefined, fix = at === "back" && (wrong.length > 0 || !c!.back!.length);
  const opening = title ? say.bun(title) : say.teach;
  const wait = !!heardByUm;
  const line = wait ? "" : ask ?? (at === "ask" ? opening : at === "back" ? (c!.back!.length ? `${c!.tip ? `${c!.tip} ` : ""}${say.got} ${c!.back!.join(" ")}` : say.lost) : "");
  useLine(t, line, at === "back" && c!.back!.length ? { lang } : { lang, then: "listen" });

  // What he got is small, what he asks is big.
  const q = ask?.match(/[^.!?।]+[?？]\s*$/)?.[0] ?? "", got = q && ask!.length > q.length + 3 ? ask!.slice(0, -q.length).trimEnd() : "";
  const kind = at === "ask" ? c?.turns.at(-1)?.kind : undefined;
  const busy = t.phase === "on" || t.phase === "chewing", n = c ? score(c.parts) : { clear: 0, of: 0 }, up = n.of ? 0.15 + (n.clear / n.of) * 0.85 : 0.5;
  const mood: Mood = wait ? "listening" : at === "done" ? (up >= 0.8 ? "happy" : "listening") : fix ? "lost" : at === "back" ? "happy" : at === "last" || busy || !ask ? "listening" : "lost";
  const place = { ask: { y: kind ? 345 : 230, scale: 0.92 }, last: { y: 300, scale: 0.92 }, back: { y: 640, scale: 0.92 }, done: { y: 40, scale: 0.62 } }[at];

  let body: ReactNode;
  if (wait) body = <>
    <div className="abs" style={{ left: 26, right: 24, top: u(72) }} aria-live="polite">
      <h1 style={{ fontSize: u(err ? 32 : 46), lineHeight: 1.05 }}><Said text={err || "Um told me what you said. Let me think."} /></h1>
      {!err && <p className="in" style={{ marginTop: 12, fontSize: 18 }}>No need to say it again. I’ll just ask what I didn’t get.</p>}
    </div>
    <Go disabled={!err} onClick={() => void begin()}>{err ? "Try again" : <Busy says="Bun is thinking" />}</Go>
  </>;
  else if (at === "done") body = <Done c={c!} gone={gone} play={async () => setGone(!(await replay(c!.id)))} again={() => { hush(); setLast(true); }} home={touring(state) ? undefined : home} exam={() => go({ name: "viva", from: s?.id, chat: c!.id })} />;
  else if (at === "last") body = <>
    <div className="abs scroll" style={{ left: 26, right: 24, top: u(72), height: u(270) }}>
      <h1 style={{ fontSize: u(46) }}><Said text="Tell me again, your way." /></h1>
      {!busy && c!.review && <div className="in" style={{ marginTop: 10, fontSize: 17 }}><Steps list={c!.review.plan} /></div>}
    </div>
    <Recorder t={t} ready label="Tell me" />
  </>;
  else if (at === "back") body = <>
    <div className="abs scroll" style={{ left: 0, right: 0, top: u(70), bottom: "calc(var(--u) * 110 + 30px)", padding: "0 24px 10px" }}>
      {c!.tip && <p className="in" style={{ ...NOTE, marginBottom: 14 }}><b style={{ display: "block", fontWeight: 650, color: "var(--green)" }}>One point to add</b><Own>{c!.tip}</Own></p>}
      <h1 style={{ fontSize: u(42), marginBottom: 6 }}><Said text={c!.back!.length ? say.got : say.lost} /></h1>
      {c!.back!.length > 0 && <p className="in" style={{ marginBottom: 14, fontSize: 17 }}>Tap anything I got wrong.</p>}
      <div style={{ display: "grid", gap: 7 }}>
        {c!.back!.map((l, i) => { const x = wrong.includes(i); return (
          <button key={l} aria-pressed={x} aria-label={`${l} Tap if this is wrong.`} onClick={() => { noise("tap"); setWrong(x ? wrong.filter((k) => k !== i) : [...wrong, i]); }} className="press in" style={{ animationDelay: `${0.5 + i * 0.35}s`, background: x ? "var(--ink)" : "#fff", color: x ? "var(--milk)" : "var(--ink)", borderRadius: 26, padding: "11px 12px 11px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", fontSize: 17.5, lineHeight: 1.2, letterSpacing: "-.02em", textDecoration: x ? "line-through" : "none" }}><Own>{l}</Own><span style={{ opacity: x ? 1 : 0.55, display: "flex" }}><Cross /></span></button>); })}
      </div>
      {!!c!.open?.length && <div className="in" style={{ ...NOTE, marginTop: 14 }}><b style={{ display: "block", fontWeight: 650, color: "var(--red)" }}>I’m not sure about this</b>{c!.open.map((x) => <p key={x} style={{ marginTop: 5 }}><Own>{x}</Own></p>)}<p style={{ marginTop: 7, fontSize: 15, opacity: 0.72 }}>Check it in your book.</p></div>}
      {err && !reading && <div role="alert" style={{ marginTop: 14 }}><p style={{ fontWeight: 600 }}>{err}</p><button className="link" onClick={() => go({ name: "viva", from: s?.id, chat: c!.id })}>Go on to the examiner</button></div>}
    </div>
    {fix || busy || t.phase === "error" ? <Recorder t={t} ready label="Let me fix that" /> : <Go onClick={finish} disabled={reading}>{reading ? <Busy says="Thinking about how you told it" /> : err ? "Try again" : "Yes, that’s it"}</Go>}
  </>;
  else body = <>
    <div className="abs scroll" style={{ left: 26, right: 24, top: u(72), maxHeight: u(kind ? 350 : 268), paddingBottom: 8 }} aria-live="polite">
      {got && (kind ? <p className="in" style={{ ...NOTE, marginBottom: 12 }}><b style={{ display: "block", fontWeight: 650, color: kind === "fix" ? "var(--red)" : "var(--green)" }}>{kind === "fix" ? "Wait, that’s not right" : "One point to add"}</b><Own>{got}</Own></p> : <p className="in" style={{ fontSize: 17, lineHeight: 1.25, marginBottom: 10 }}><Own>{got}</Own></p>)}
      <h1 key={line} style={{ fontSize: u(fit(line.slice(got.length), kind ? 29 : got ? 40 : 50)), lineHeight: 1.05 }}><Said text={line.slice(got.length).trim()} /></h1>
      {!busy && c && c.turns.length > 2 && <Heard text={ownPart(c.turns.at(-2)!.text)} />}
      {c?.word && !busy && <button className="in link" disabled={skipping} onClick={notMine}>{skipping ? "Oh, sorry!" : `I didn’t say “${c.word}”`}</button>}
    </div>
    <Recorder t={t} ready label={ask ? "Answer Bun" : "Explain it"} />
  </>;

  return (
    <main ref={t.box} {...t.mood} className="s" style={colours("yellow")}>
      <Bun up={up} mood={mood} y={place.y} scale={place.scale} className={at === "done" ? `stay ${up >= 0.8 ? "cheer" : ""}` : ""} />
      {body}
      <div className="top" style={{ right: 16 }}>
        {touring(state) ? <span className="round" /> : <button className="round" aria-label="Home" onClick={home}><Back /></button>}
        {at !== "done" && c && c.parts.length > 0 && <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15 }}><Dots parts={distinct(c.parts)} />{n.clear} of {n.of} clear</span>}
        {at !== "done" && line && !busy ? <button className="round" aria-label="Hear Bun again" onClick={() => void t.say(line, at === "back" ? { lang } : { lang, then: "listen" })}><Sound /></button> : at !== "done" && <span className="round" />}
      </div>
    </main>
  );
}

function Done({ c, home, again, exam, gone, play }: { c: Chat; home?: () => void; again: () => void; exam: () => void; gone: boolean; play: () => void }) {
  const r = c.review!, now = c.now ?? score(c.parts), share = now.of ? now.clear / now.of : 0, first = c.first;
  const cleared = clearedUp(c.start ?? [], c.parts, !!c.final), right = (c.slips ?? []).filter((x) => x.fixed);
  const slips = (c.slips ?? []).filter((x) => !x.fixed), off = slips.length, adds = r.add ?? [], extra = adds.filter((a) => !c.parts.some((p) => p.idea === a.idea));
  useEffect(() => { c.parts.forEach((p, i) => p.how === "clear" && noise("pop", "bun", 0.9 + i * 0.12)); }, [c.parts]);
  return (
    <>
      <div className="scroll up sheet" style={{ top: u(286) }}>
        <h1 style={{ fontSize: u(46) }}>{off ? (off > 1 ? `${off} things aren’t right yet.` : "One thing isn’t right yet.") : share >= 0.8 ? "Now I get it." : share >= 0.5 ? "I nearly get it." : "I’m still a bit lost."}</h1>
        <p style={{ marginTop: 10, fontSize: 18 }}>{first && first.of > 0 && now.clear > first.clear ? `At first, ${first.clear} of ${first.of} parts were clear. Now ${now.clear} of ${now.of}.` : `${now.clear} of ${now.of} parts are clear to me.`}</p>
        {cleared.length + right.length > 0 && <Block title="What got cleared up">
          {right.map((x) => <div key={x.said} style={{ margin: "12px 0", padding: "14px 18px 16px", borderRadius: 24, background: "var(--green)", color: "#fff" }}>
            <p style={{ fontSize: 15 }}>First you said</p>
            <p style={{ fontSize: 16.5, lineHeight: 1.25 }}><Own>{x.said}</Own></p>
            <p style={{ marginTop: 9, fontSize: 15 }}>Now you know</p>
            <p style={{ fontSize: 19, lineHeight: 1.25, fontWeight: 550, letterSpacing: "-.02em" }}><Own>{x.fact}</Own></p>
          </div>)}
          {cleared.filter((p) => !right.some((x) => x.idea === p.idea)).map((p) => <p key={p.idea} style={{ margin: "10px 0" }}><b style={{ fontWeight: 650 }}><Own>{p.idea}</Own></b><br /><span style={{ fontSize: 16 }}><Own>{p.why}</Own></span></p>)}
        </Block>}
        {slips.length > 0 && <Block title="Still not right">{slips.map((x) => <div key={x.said} style={{ margin: "12px 0", padding: "14px 18px 16px", borderRadius: 24, background: "#fff" }}>
          <p style={{ fontSize: 15, opacity: 0.72 }}>You said</p>
          <p style={{ fontSize: 17, lineHeight: 1.25, textDecoration: "line-through", textDecorationColor: "var(--red)" }}><Own>{x.said}</Own></p>
          <p style={{ marginTop: 9, fontSize: 19, lineHeight: 1.25, fontWeight: 550, letterSpacing: "-.02em" }}><Own>{x.fact}</Own></p>
        </div>)}</Block>}
        <Block title="Your explanation, part by part">
          {distinct(c.parts).map((p) => <div key={p.idea} style={{ display: "grid", gridTemplateColumns: "30px 1fr", gap: 12, padding: "11px 0", borderTop: "2px solid #17110f1f" }}>
            <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: 15, background: p.how === "clear" ? "var(--green)" : p.how === "wrong" ? "var(--red)" : p.how === "thin" ? "var(--yellow)" : "var(--pink)", color: p.how === "clear" || p.how === "wrong" ? "#fff" : "var(--ink)" }}>{p.how === "clear" ? <Check /> : p.how === "wrong" ? <Cross /> : <b>{p.how === "thin" ? "…" : "?"}</b>}</span>
            <span><b style={{ fontWeight: 650 }}><Own>{p.idea}</Own></b> <span style={{ fontSize: 15, opacity: 0.72 }}>{HOW[p.how]}</span><br /><span style={{ fontSize: 16 }}><Own>{p.why}</Own></span>{adds.filter((a) => a.idea === p.idea && p.how !== "wrong").map((a) => <span key={a.fact} style={{ display: "block", marginTop: 7, padding: "9px 13px", borderRadius: 16, background: "#fff", fontSize: 16 }}><b style={{ fontWeight: 650 }}>Add this: </b><Own>{a.fact}</Own></span>)}</span>
          </div>)}
        </Block>
        {r.good.length > 0 && <Block title="This made me get it">{r.good.map((g) => <Quote key={g.quote} {...g} />)}</Block>}
        {extra.length > 0 && <Block title="You didn’t mention this">{extra.map((a) => <p key={a.fact} style={{ margin: "10px 0" }}><Own>{a.fact}</Own></p>)}</Block>}
        <Block title="Tell it like this next time"><Steps list={r.plan} /></Block>
        {r.start && <section className="dark" style={{ borderRadius: 34, padding: 20, marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button className="round" aria-label="Hear this opening" onClick={() => void speak(r.start, { voice: "um", lang: c.lang })} style={{ width: 56, height: 56, borderRadius: 28, background: "var(--yellow)", color: "var(--ink)" }}><Sound /></button>
            <p style={{ fontSize: 21, fontWeight: 550, letterSpacing: "-.03em" }}>You could start with your own words</p>
          </div>
          <p style={{ marginTop: 14, lineHeight: 1.4 }}><Own>{r.start}</Own></p>
        </section>}
        {c.final && <section style={{ borderRadius: 34, padding: 20, marginTop: 14, background: "var(--yellow)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button className="round" aria-label="Play your last telling" onClick={play} style={{ width: 56, height: 56, borderRadius: 28, background: "var(--ink)", color: "var(--milk)" }}><Play /></button>
            <p style={{ fontSize: 21, fontWeight: 550, letterSpacing: "-.03em" }}>{gone ? "This recording is not on this phone" : "Your last telling"}</p>
          </div>
          <p style={{ marginTop: 14, lineHeight: 1.4 }}><Own>{c.final.text}</Own></p>
        </section>}
        <button className="link" onClick={again} style={{ marginTop: 14 }}>{c.final ? "Tell it once more" : "Try telling it this way"}</button>{home && <><br /><button className="link" onClick={home}>Done for today</button></>}
      </div>
      <div className="veil" style={{ background: "linear-gradient(transparent, var(--paper) 34%)" }} />
      <Go onClick={exam}>Now face the examiner</Go>
    </>
  );
}
