"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Arrow, Back, Bun, Check, Cross, Home, Mic, Play, Sound, u, type Mood } from "@/components/faces";
import { Go, Said, colours, newId, type P, type View } from "@/components/kit";
import { hush, keepAudio, post, prepare, replay } from "@/lib/client";
import { lang } from "@/lib/languages";
import { click, following } from "@/lib/logic";
import { isQuiet, noise } from "@/lib/noise";
import { QUESTIONS } from "@/lib/questions";
import type { Ask, Chat, Moves, Point, State, Verdicts } from "@/lib/types";
import { useLine, useTake } from "@/lib/useTake";
import { listenFor } from "@/lib/words";
import { Recorder } from "./report";

const change1 = (id: string, fn: (c: Chat) => Chat) => (st: State): State => ({ ...st, chats: st.chats.map((c) => (c.id === id ? fn(c) : c)) });
/** What do you want to explain? */
export function Ears({ state, go }: P) {
  const stories = state.sessions.filter((s) => s.topic === "project");
  const subject = state.profile!.subject;
  return (
    <main className="s" style={colours("yellow")}>
      <Bun up={0.95} mood="listening" y={640} scale={0.92} />
      <div className="abs scroll" style={{ left: 0, right: 0, top: 0, bottom: "calc(var(--u) * 100 + 60px)", padding: "calc(max(12px, env(safe-area-inset-top)) + 58px) 24px 20px" }}>
        <h1 style={{ fontSize: u(50) }}>What do you want to explain?</h1>
        <p style={{ fontSize: 19, margin: "12px 40px 24px 2px" }}>Bun knows nothing. Tell him whatever is on your mind, or pick one.</p>
        {stories.map((s) => <button key={s.id} className="row" onClick={() => { noise("hello", "bun"); go({ name: "bun", from: s.id }); }}><b>{s.title}</b><Arrow /></button>)}
        {QUESTIONS.filter((q) => q.subject === subject).slice(0, stories.length ? 3 : 5).map((q) => <button key={q.id} className="row" onClick={() => go({ name: "bun", question: q.id })}><b>{q.title}</b><Arrow /></button>)}
      </div>
      <div className="top"><button className="round" aria-label="Home" onClick={() => go({ name: "home" })} style={{ background: "var(--yellow)" }}><Back /></button></div>
      <Go onClick={() => go({ name: "bun" })} icon={<Mic />}>Something else</Go>
    </main>
  );
}

type Reply = { moves: Moves; title?: string; lines?: string[] } & Partial<Ask>;
const START: Moves = { what: false, reason: false, example: false, matters: false, words: [] };

/** "Fish pond alarm" becomes "What’s your fish pond alarm?" */
const opening = (title: string | undefined, theirs: boolean) => {
  if (!title) return "Teach me something.";
  const name = /^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title;
  return `What’s ${!theirs || /^(the|a|an|your|my)\b/i.test(title) ? "" : "your "}${name}?`;
};

export function Explain({ state, go, change, view }: P & { view: Extract<View, { name: "bun" }> }) {
  const [id, setId] = useState(view.id);
  const c = state.chats.find((x) => x.id === id);
  const s = state.sessions.find((x) => x.id === (c?.from ?? view.from)), q = QUESTIONS.find((x) => x.id === view.question);
  const title = c?.title ?? s?.title ?? q?.title;
  const own = state.profile!.lang;
  const [tongue, setTongue] = useState<"english" | typeof own>("english");
  const [wrong, setWrong] = useState<number[]>([]);
  const [last, setLast] = useState(false);
  const [gone, setGone] = useState(false);
  const home = () => go({ name: "home" });

  /** One turn: hear it, let Bun think, and keep everything in one update. */
  const thought = useRef<{ text: string; reply: Promise<Reply> } | null>(null);
  /** He starts thinking as soon as an answer sounds finished, so the reply is ready when the turn ends. */
  const think = useCallback((text: string) => {
    if (thought.current?.text === text) return thought.current.reply;
    const reply = post<Reply>("/api/bun", { turns: [...(c?.turns ?? []), { who: "you", text }], asked: c?.asked ?? [], not: c?.misheard, name: !title, quiet: isQuiet(), do: c?.back ? "back" : undefined });
    thought.current = { text, reply };
    reply.then((r) => { if (r.ask) prepare(`${r.got ?? ""} ${r.ask}`.trim(), "bun"); }, () => { thought.current = null; });
    return reply;
  }, [c, title]);

  const t = useTake(useCallback(async (wav: Blob, text: string) => {
    if (c && last) {
      const [{ moves }, reached] = await Promise.all([
        post<{ moves: Moves }>("/api/bun", { do: "look", turns: [{ who: "you", text }] }),
        c.points && post<{ verdicts: Verdicts }>("/api/check", { points: c.points, question: c.question, text }).then((r) => r.verdicts),
      ]);
      await keepAudio(c.id, wav);
      change(change1(c.id, (x) => ({ ...x, reached, final: { text, moves, at: Date.now() } })));
      noise("happy", "bun");
      setLast(false);
      return;
    }
    const turns: Chat["turns"] = [...(c?.turns ?? []), { who: "you", text }];
    const r = await think(text);
    thought.current = null;
    const points: Point[] | undefined = c ? c.points : s?.points ?? q?.ideas.map((en, i) => ({ id: `p${i + 1}`, own: "", en }));
    const question = c?.question ?? s?.question ?? q?.text;
    const next: Chat = {
      ...(c ?? { id: newId(), createdAt: Date.now(), title: title ?? r.title ?? "Something new", from: s?.id, asked: [], first: r.moves, points, question }),
      turns, now: r.moves,
    };
    if (r.lines) {
      next.back = r.lines;
      // "What I never got" means what they never told him, not what he left out of his own short version.
      if (points && r.lines.length) next.reached = (await post<{ verdicts: Verdicts }>("/api/check", { points, question, text: turns.filter((x) => x.who === "you").map((x) => x.text).join(" ").slice(-2000) })).verdicts;
    } else {
      const ask = { gap: r.gap!, word: r.word, got: r.got ?? "", ask: r.ask! };
      next.asked = [...next.asked, ask];
      next.turns = [...turns, { who: "bun", text: `${ask.got} ${ask.ask}`.trim() }];
    }
    setWrong([]);
    change((st) => ({ ...st, chats: [next, ...st.chats.filter((x) => x.id !== next.id)] }));
    if (!c) { setId(next.id); history.replaceState({ view: { name: "bun", id: next.id } }, ""); }
  }, [c, s, q, title, think, last, change]), {
    who: "bun", lang: last ? "english" : tongue, words: listenFor(),
    // Only an answer to his question gets a quick reply. Nobody hurries a whole explanation.
    ...(last ? {} : { ahead: think }),
    ...(c && !last && !c.back ? { asks: c.asked.at(-1)?.ask } : { patience: last ? 4.5 : 3.5 }),
  });

  /** Speech recognition got a word wrong and he is asking about it. Forget the word and ask the next thing. */
  const [skipping, setSkipping] = useState(false);
  const notMine = async () => {
    if (!c) return;
    hush(); setSkipping(true);
    const misheard = [...(c.misheard ?? []), c.asked.at(-1)!.word!], asked = c.asked.slice(0, -1), turns = c.turns.slice(0, -1);
    try {
      const r = await post<Reply>("/api/bun", { turns, asked, not: misheard, quiet: isQuiet() });
      const next = r.ask ? { gap: r.gap!, word: r.word, got: r.got ?? "", ask: r.ask } : null;
      change(change1(c.id, (x) => ({ ...x, misheard, now: r.moves, ...(c.asked.length === 1 && { first: r.moves }), asked: next ? [...asked, next] : asked, turns: next ? [...turns, { who: "bun", text: `${next.got} ${next.ask}`.trim() }] : turns, ...(!next && { back: r.lines ?? [] }) })));
    } catch { noise("sad", "bun"); }
    setSkipping(false);
  };

  const at = c?.final && !last ? "done" : c && last ? "last" : c?.back ? "back" : "ask";
  const ask = c?.asked.at(-1);
  const fix = at === "back" && (wrong.length > 0 || !c!.back!.length);
  const said = at === "ask" ? (ask ? `${ask.got} ${ask.ask}`.trim() : `${opening(title, !q)} Tell me like I’ve never heard of it.`)
    : at === "last" ? "Now all of it. Start to end."
    : at === "back" ? (c!.back!.length ? `So here’s what I got. ${c!.back!.join(" ")}` : "I’m still lost. Can you start again, slowly?") : "";
  useLine(t, said, at === "back" && c!.back!.length ? {} : { then: "listen" });

  const missed = c?.points?.filter((p) => c.reached?.[p.id] !== "said") ?? [];
  const busy = t.phase === "on" || t.phase === "chewing";
  const up = at === "done" ? following(c!.final!.moves) : c ? following(c.now) * 0.9 + 0.05 : 0.5;
  const mood: Mood = at === "done" ? (up >= 0.8 ? "happy" : "listening") : fix ? "lost" : at === "back" ? "happy" : at === "last" || busy || !ask ? "listening" : "lost";
  const place = { ask: { y: 214, scale: 0.92 }, last: { y: 232, scale: 0.92 }, back: { y: (c?.back?.length ?? 0) + missed.length > 4 ? 662 : 548, scale: 0.92 }, done: { y: 40, scale: 0.62 } }[at];

  const swap = <button aria-label={`Speaking ${tongue === "english" ? "English" : lang(own).english}. Tap to change.`} onClick={() => setTongue(tongue === "english" ? own : "english")} style={{ minHeight: 46, padding: "0 18px", borderRadius: 24, background: "var(--ink)", color: "var(--milk)", fontWeight: 550, fontSize: 16 }}>{tongue === "english" ? "English" : lang(own).english}</button>;
  const again = said && !busy && <button className="round" aria-label="Hear Bun again" onClick={() => void t.say(said, at === "back" ? {} : { then: "listen" })}><Sound /></button>;

  let body: ReactNode;
  if (at === "done") body = <Done c={c!} missed={missed} home={home} gone={gone} play={async () => setGone(!(await replay(c!.id)))} again={() => setLast(true)} exam={s ? () => go({ name: "examiner", id: s.id }) : undefined} />;
  else if (at === "last") body = <>
    <h1 className="abs" style={{ left: 26, right: 20, top: u(74), fontSize: u(50) }}><Said text="Now all of it, start to end." /></h1>
    <p className="abs in" style={{ left: 28, right: 40, top: u(184), fontSize: 18 }}>I’ll keep this one for you.</p>
    <Recorder t={t} ready label="Tell me" />
  </>;
  else if (at === "back") body = <>
    <div className="abs scroll" style={{ left: 0, right: 0, top: u(70), bottom: "calc(var(--u) * 110 + 40px)", padding: "0 24px 10px" }}>
      <h1 style={{ fontSize: u(44), marginBottom: 16 }}><Said text={c!.back!.length ? "So here’s what I got." : "I’m still lost. Start again, slowly?"} /></h1>
      <div style={{ display: "grid", gap: 7 }}>
        {c!.back!.map((l, i) => { const x = wrong.includes(i); return (
          <button key={l} aria-pressed={x} aria-label={`${l} Tap if this is wrong.`} onClick={() => { noise("tap"); setWrong(x ? wrong.filter((n) => n !== i) : [...wrong, i]); }} className="press in" style={{ animationDelay: `${0.6 + i * 0.45}s`, background: x ? "var(--ink)" : "#fff", color: x ? "var(--milk)" : "var(--ink)", borderRadius: 26, padding: "11px 12px 11px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", fontSize: 18, lineHeight: 1.2, letterSpacing: "-.02em", textDecoration: x ? "line-through" : "none" }}>{l}<span style={{ opacity: x ? 1 : 0.55, display: "flex" }}><Cross /></span></button>); })}
      </div>
      {!fix && (missed.length > 0 || c!.now.words.length > 0) && <div className="in" style={{ margin: "20px 2px 0", animationDelay: `${0.8 + c!.back!.length * 0.45}s` }}>
        <p style={{ fontWeight: 650 }}>What I never got</p>
        {missed.map((p) => <p key={p.id} style={{ marginTop: 6 }}>{p.en}</p>)}
        {c!.now.words.map((w) => <p key={w} style={{ marginTop: 6 }}>What “{w}” means.</p>)}
      </div>}
    </div>
    {fix || busy ? <Recorder t={t} ready label="No, let me fix that" /> : <Go onClick={() => setLast(true)}>Yes, that’s it</Go>}
  </>;
  else { const line = ask?.ask ?? opening(title, !q); body = <>
    <div className="abs" style={{ left: 26, right: 24, top: u(72) }} aria-live="polite">
      {ask?.got && <p style={{ fontSize: 19, lineHeight: 1.2, marginBottom: 10 }}><Said text={ask.got} /></p>}
      <h1 style={{ fontSize: u(line.length > 52 ? 34 : line.length > 30 ? 41 : 50) }}><Said text={line} from={ask?.got ? ask.got.split(" ").length + 3 : 0} /></h1>
      {!ask && <p className="in" style={{ fontSize: 18, marginTop: 12, marginRight: 40 }}>Tell me like I’ve never heard of it.</p>}
      {ask?.word && !busy && <button className="in" disabled={skipping} onClick={notMine} style={{ minHeight: 46, marginTop: 6, fontSize: 17, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>{skipping ? "Oh, sorry!" : `I didn’t say “${ask.word}”`}</button>}
    </div>
    <Recorder t={t} ready label={ask ? "Answer Bun" : "Explain it"} />
  </>; }

  return (
    <main ref={t.box} {...t.mood} className="s" style={colours("yellow")}>
      <Bun up={up} mood={mood} y={place.y} scale={place.scale} className={at === "done" ? `stay ${up >= 0.8 ? "cheer" : ""}` : ""} />
      {body}
      <div className="top" style={{ right: 16 }}>
        <button className="round" aria-label="Home" onClick={home}><Back /></button>
        {at !== "done" && <span style={{ display: "flex", gap: 6 }}>{again}{!busy && (at === "ask" || fix) && swap}</span>}
      </div>
    </main>
  );
}

const MOVES: { key: keyof Omit<Moves, "words" | "what"> | "words"; label: string }[] = [
  { key: "words", label: "Easy words" }, { key: "matters", label: "Why it matters" }, { key: "reason", label: "A reason" }, { key: "example", label: "An example" },
];
const did = (m: Moves, k: (typeof MOVES)[number]["key"]) => (k === "words" ? !m.words.length : m[k]);

/** One thing to do next time. Never a list. */
function tip(m: Moves, missed: Point[]): string {
  if (m.words.length) return `Say what “${m.words[0]}” is before you use it.`;
  if (!m.matters) return "Start with who needs it. Then how it works.";
  if (missed.length) return `Don’t forget this part: ${missed[0].en}`;
  if (!m.reason) return "Add one “because”.";
  if (!m.example) return "Add one example from normal life.";
  return "Nothing. Say it to someone real.";
}

function Done({ c, missed, home, again, exam, gone, play }: { c: Chat; missed: Point[]; home: () => void; again: () => void; exam?: () => void; gone: boolean; play: () => void }) {
  const f = c.final!, up = following(f.moves), quote = click(c);
  useEffect(() => { MOVES.forEach((m, i) => did(f.moves, m.key) && noise("pop", "bun", 0.9 + i * 0.16)); }, [f]);
  return (
    <>
      <div className="abs scroll up" style={{ left: 0, right: 0, top: u(286), bottom: 0, background: "#fff", borderRadius: "44px 44px 0 0", padding: "26px 24px 116px" }}>
        <h1 style={{ fontSize: u(46) }}>{up >= 0.8 ? "Now I get it." : up >= 0.5 ? "I nearly get it." : "I’m still a bit lost."}</h1>
        <table style={{ width: "100%", borderCollapse: "collapse", margin: "18px 0 24px", fontSize: 18 }}>
          <thead><tr style={{ fontSize: 15 }}><th style={{ textAlign: "left", fontWeight: 500 }}><span className="sr" style={{ animation: "none" }}>What you did</span></th><th style={{ fontWeight: 500, width: 74 }}>First</th><th style={{ fontWeight: 500, width: 74 }}>Now</th></tr></thead>
          <tbody>{MOVES.map((m) => <tr key={m.key} style={{ borderTop: "2px solid var(--ink)" }}>
            <th scope="row" style={{ textAlign: "left", fontWeight: 550, padding: "11px 0" }}>{m.label}</th>
            {[c.first, f.moves].map((x, i) => <td key={i} style={{ textAlign: "center" }}>{did(x, m.key) ? <span role="img" aria-label="yes" className="plug" style={{ "--i": i ? MOVES.indexOf(m) + 5 : 0, margin: 0, display: "inline-grid", placeItems: "center", width: 34, height: 34, borderRadius: 17, background: i ? "var(--green)" : "var(--blue)", color: i ? "#fff" : "var(--ink)" } as CSSProperties}><Check /></span> : <span role="img" aria-label="not yet" style={{ display: "inline-block", width: 34, height: 34, borderRadius: 17, border: "2px solid #17110f55" }} />}</td>)}
          </tr>)}</tbody>
        </table>
        {quote && <><p style={{ fontWeight: 650 }}>This is what made me get it</p><p style={{ fontSize: 23, lineHeight: 1.15, letterSpacing: "-.03em", margin: "6px 0 24px" }}>“{quote.length > 150 ? `${quote.slice(0, 148)}…` : quote}”</p></>}
        <p style={{ fontWeight: 650 }}>One thing for next time</p>
        <p style={{ fontSize: 23, lineHeight: 1.15, letterSpacing: "-.03em", margin: "6px 0 24px" }}>{tip(f.moves, missed)}</p>
        <section className="dark" style={{ borderRadius: 34, padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button className="round" aria-label="Play your 30 seconds" onClick={play} style={{ width: 56, height: 56, borderRadius: 28, background: "var(--yellow)", color: "var(--ink)" }}><Play /></button>
            <p style={{ fontSize: 21, fontWeight: 550, letterSpacing: "-.03em" }}>{gone ? "This recording is not on this phone" : "Your 30 seconds, ready"}</p>
          </div>
          <p style={{ marginTop: 14, lineHeight: 1.4 }}>{f.text}</p>
        </section>
        <button onClick={again} style={{ minHeight: 50, marginTop: 10, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>Say it better</button>
      </div>
      <div className="veil" style={{ background: "linear-gradient(transparent, var(--paper) 34%)" }} />
      {exam ? <Go onClick={exam}>Now face the examiner</Go> : <Go onClick={home} icon={<Home />}>Done</Go>}
    </>
  );
}
