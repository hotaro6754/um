"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Arrow, u } from "@/components/faces";
import { SPARE } from "@/lib/intime";
import type { Chat, LangCode, Part, Session, State, TakeKind, Viva } from "@/lib/types";

export type View =
  | { name: "intro"; step: 0 | 1 | 2 } | { name: "setup" } | { name: "show" } | { name: "home" } | { name: "stories" }
  | { name: "tell"; id?: string; /** All of it once more, not only something new. */ again?: true } | { name: "know" | "story"; id: string } | { name: "talk"; id: string; kind: TakeKind; idea?: string }
  | { name: "remember"; /** Only this topic. */ id?: string; /** Before the day has come, as practice. */ now?: boolean }
  | { name: "ears" } | { name: "bun"; id?: string; from?: string }
  | { name: "pick" } | { name: "bring" } | { name: "report"; report: string } | { name: "viva"; id?: string; from?: string; chat?: string; report?: string };
export type Go = (v: View, replace?: boolean) => void;
export type Change = (fn: (s: State) => State) => void;
export type P = { state: State; go: Go; change: Change };

/** Positions are written on a 390-wide sketch and follow the screen's own unit. */
export const at = (x: number, y: number): CSSProperties => ({ left: `calc(50% + var(--u) * ${x - 195})`, top: u(y) });
export const colours = (bg: string, fg = "ink") => ({ "--bg": `var(--${bg})`, "--fg": `var(--${fg})` }) as CSSProperties;
export const patch = (id: string, fn: (s: Session) => Session) => (st: State): State => ({ ...st, sessions: st.sessions.map((s) => (s.id === id ? fn(s) : s)) });

/** Remember what they spoke, so the next talk starts in it. */
export const spokeIn = (lang: LangCode) => (st: State): State => (st.profile && st.profile.spoke !== lang ? { ...st, profile: { ...st.profile, spoke: lang } } : st);
export const patchChat = (id: string, fn: (c: Chat) => Chat) => (st: State): State => ({ ...st, chats: st.chats.map((c) => (c.id === id ? fn(c) : c)) });
export const patchViva = (id: string, fn: (v: Viva) => Viva) => (st: State): State => ({ ...st, vivas: st.vivas.map((v) => (v.id === id ? fn(v) : v)) });

export const Go = ({ children, onClick, style, dark = true, icon = <Arrow />, disabled, label }: { children: ReactNode; onClick: () => void; style?: CSSProperties; dark?: boolean; icon?: ReactNode; disabled?: boolean; label?: string }) =>
  <button className={`go ${dark ? "dark" : ""}`} style={style} onClick={onClick} disabled={disabled} aria-label={label}>{children}{icon}</button>;
export const Letters = ({ text, tilt = [], from = 0 }: { text: string; tilt?: [number, number][]; from?: number }) =>
  <><span className="sr" style={{ animation: "none" }}>{text}</span>{[...text].map((c, i) => <span key={i} aria-hidden="true" style={{ "--i": from + i, "--rot": `${tilt[i]?.[0] ?? 0}deg`, "--dy": tilt[i]?.[1] ?? 0 } as CSSProperties}>{c === " " ? "\u00a0" : c}</span>)}</>;

export const newId = () => crypto.randomUUID?.() ?? String(Date.now());

const INDIC = /[\u0900-\u0D7F]/;
/** Indian scripts need more room above and below than English letters do. */
export const Own = ({ children }: { children: string }) => <span className={INDIC.test(children) ? "ind" : undefined}>{children}</span>;
/** A size that fits: long lines and tall scripts get smaller. */
export const fit = (text: string, big = 50) => { const n = text.length * (INDIC.test(text) ? 1.12 : 1); return Math.min(big, n > 150 ? 21 : n > 110 ? 24 : n > 80 ? 28 : n > 55 ? 33 : n > 30 ? 40 : 50); };

/** Words that arrive one by one, the way they are spoken. */
export const Said = ({ text, from = 0 }: { text: string; from?: number }) =>
  <span key={text} className={INDIC.test(text) ? "ind" : undefined}>{text.split(" ").map((w, i) => <span key={i}><span className="w" style={{ "--i": Math.min(i, 24) + from } as CSSProperties}>{w}</span>{" "}</span>)}</span>;

/** Which Sarvam model is at work right now. */
export const By = ({ children }: { children: string }) => <small className="by">{children}</small>;
/** What speech recognition wrote down from their last answer, so they can see it before he goes on. */
/** Says that it is still going when an answer takes long, so a slow line does not look like a dead one. */
export function Busy({ says }: { says: string }) {
  const [long, setLong] = useState("");
  useEffect(() => { const t = [setTimeout(() => setLong("Still thinking"), 8000), setTimeout(() => setLong("Slow line. Trying again"), SPARE + 1000)]; return () => t.forEach(clearTimeout); }, []);
  return <>{long || says}</>;
}
/** Indian scripts need more room for the same words, and a long line would run onto his face. */
export const Heard = ({ text }: { text?: string }) => { const n = /[\u0900-\u0DFF]/.test(text ?? "") ? 56 : 90; return text ? <p className="in heard">I heard: “<Own>{text.length > n ? `${text.slice(0, n).replace(/\s+\S*$/, "")}…` : text}</Own>”</p> : null; };

export const HOW: Record<Part["how"], string> = { clear: "Clear", thin: "Named, not explained", lost: "Lost me", wrong: "Not right" };
/** One dot for each part of what they explained: full when Bun gets it. */
export const Dots = ({ parts }: { parts: Part[] }) => <span role="img" aria-label={`${parts.filter((p) => p.how === "clear").length} of ${parts.length} parts clear`} style={{ display: "flex", gap: 6 }}>{parts.map((p, i) => <i key={i} className={`dot ${p.how}`} />)}</span>;

/** A part of a result: a heading, and what is under it. */
export const Block = ({ title, children }: { title: string; children: ReactNode }) => <section style={{ marginTop: 28 }}><h2 style={{ fontSize: 22, fontWeight: 650, letterSpacing: "-.03em", marginBottom: 6 }}>{title}</h2>{children}</section>;
/** Their words, then what they did. */
export const Quote = ({ quote, why }: { quote: string; why: string }) => <div style={{ margin: "12px 0" }}><p style={{ fontSize: 20, lineHeight: 1.2, letterSpacing: "-.02em" }}>“<Own>{quote}</Own>”</p>{why && <p style={{ marginTop: 4, fontSize: 16, opacity: 0.78 }}><Own>{why}</Own></p>}</div>;
export const Steps = ({ list }: { list: string[] }) => <ol style={{ listStyle: "none" }}>{list.map((s, i) => <li key={i} style={{ display: "flex", gap: 14, padding: "9px 0", borderTop: i ? "2px solid #17110f1f" : 0 }}><b style={{ fontFamily: "Fat", fontWeight: 400, fontSize: 26, lineHeight: 1, width: 22, flex: "none" }}>{i + 1}</b><Own>{s}</Own></li>)}</ol>;
