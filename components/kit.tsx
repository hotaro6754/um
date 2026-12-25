"use client";
import type { CSSProperties, ReactNode } from "react";
import { Arrow, u } from "@/components/faces";
import type { Session, State, Subject, TakeKind } from "@/lib/types";

export type View =
  | { name: "intro"; step: 0 | 1 | 2 } | { name: "setup" } | { name: "home" } | { name: "stories" } | { name: "pick"; subject: Subject }
  | { name: "tell"; question?: string } | { name: "talk"; id: string; kind: TakeKind } | { name: "bring" } | { name: "report"; report: string } | { name: "defend"; report: string; n: number }
  | { name: "between" | "story" | "examiner"; id: string }
  | { name: "ears" } | { name: "bun"; id?: string; from?: string; question?: string };
export type Go = (v: View, replace?: boolean) => void;
export type Change = (fn: (s: State) => State) => void;
export type P = { state: State; go: Go; change: Change };

/** Positions are written on a 390-wide sketch and follow the screen's own unit. */
export const at = (x: number, y: number): CSSProperties => ({ left: `calc(50% + var(--u) * ${x - 195})`, top: u(y) });
export const colours = (bg: string, fg = "ink") => ({ "--bg": `var(--${bg})`, "--fg": `var(--${fg})` }) as CSSProperties;
export const patch = (id: string, fn: (s: Session) => Session) => (st: State): State => ({ ...st, sessions: st.sessions.map((s) => (s.id === id ? fn(s) : s)) });

export const Go = ({ children, onClick, style, dark = true, icon = <Arrow />, disabled, label }: { children: ReactNode; onClick: () => void; style?: CSSProperties; dark?: boolean; icon?: ReactNode; disabled?: boolean; label?: string }) =>
  <button className={`go ${dark ? "dark" : ""}`} style={style} onClick={onClick} disabled={disabled} aria-label={label}>{children}{icon}</button>;
export const Letters = ({ text, tilt = [], from = 0 }: { text: string; tilt?: [number, number][]; from?: number }) =>
  <><span className="sr" style={{ animation: "none" }}>{text}</span>{[...text].map((c, i) => <span key={i} aria-hidden="true" style={{ "--i": from + i, "--rot": `${tilt[i]?.[0] ?? 0}deg`, "--dy": tilt[i]?.[1] ?? 0 } as CSSProperties}>{c === " " ? "\u00a0" : c}</span>)}</>;

export const newId = () => crypto.randomUUID?.() ?? String(Date.now());

/** Words that arrive one by one, the way they are spoken. */
export const Said = ({ text, from = 0 }: { text: string; from?: number }) =>
  <span key={text}>{text.split(" ").map((w, i) => <span key={i}><span className="w" style={{ "--i": i + from } as CSSProperties}>{w}</span>{" "}</span>)}</span>;
