"use client";
import { useId, type CSSProperties, type ReactNode } from "react";

export const u = (n: number) => `calc(var(--u) * ${n})`;
export const INK = "#17110f";

function Eye({ x, y, rx, ry, px = 0, py = 0 }: { x: number; y: number; rx: number; ry: number; px?: number; py?: number }) {
  const id = useId();
  return (
    <g className="lids">
      <clipPath id={id}><ellipse cx={x} cy={y} rx={rx} ry={ry} /></clipPath>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <g className="pupil" style={{ "--r": rx } as CSSProperties}>
          <ellipse cx={x + px} cy={y + py} rx={rx * 0.56} ry={ry * 0.56} fill={INK} />
          <circle cx={x + px + rx * 0.18} cy={y + py - ry * 0.2} r={rx * 0.15} fill="#fff" />
        </g>
      </g>
    </g>
  );
}
export const Line = ({ d, w = 7 }: { d: string; w?: number }) => <path d={d} stroke={INK} strokeWidth={w} strokeLinecap="round" fill="none" />;

type Size = [number, number];
const SIZE = {
  big: [494, 700], talk: [550, 800], push: [270, 188], tiny: [108, 92], peek: [150, 170],
  plug: [112, 41], plugwide: [214, 41], sheet: [340, 700], ears: [440, 700], bun: [440, 1000], ear: [130, 330], earswhite: [170, 200], examiner: [340, 1000],
} satisfies Record<string, Size>;
export type Body = keyof typeof SIZE;

/** A drawn body with a live face on top. */
export function Cast({ body, face, style, className = "", scale = 1 }: { body: Body; face?: ReactNode; style?: CSSProperties; className?: string; scale?: number }) {
  const [w, h] = SIZE[body];
  return (
    <div className={`cast ${className}`} aria-hidden="true" data-body={body} style={{ width: u(w * scale), height: u(h * scale), backgroundImage: `url(/um/${body}.webp)`, ...style }}>
      <svg viewBox={`0 0 ${w} ${h}`} fill="none">{face}</svg>
    </div>
  );
}

export const Worried = () => <>
  <Eye x={158} y={118} rx={47} ry={55} px={9} py={-17} /><Eye x={300} y={112} rx={54} ry={63} px={2} py={-22} />
  <Line d="M196 214c10-9 19 8 30 0s18-8 29 1" /><Line w={8} d="M104 44q32-24 66-14M280 22q38-14 72 8" />
</>;

/** Um once it is out. */
export const Relieved = () => <>
  <Line w={10} d="M112 122q44-48 90 0M250 118q48-52 98 0" /><path d="M176 196Q230 210 284 194Q280 254 230 256T176 196Z" fill={INK} /><ellipse cx="230" cy="240" rx="26" ry="11" fill="#e8365d" />
</>;

export const Pushing = () => <>
  <Line w={8} d="M6 104C-34 92-44 40-24 6M264 104c40-12 50-64 30-98" />
  <g fill={INK}><circle cx="-23" cy="2" r="15" /><ellipse cx="-9" cy="8" rx="8" ry="5" transform="rotate(30 -9 8)" /><circle cx="293" cy="2" r="15" /><ellipse cx="279" cy="8" rx="8" ry="5" transform="rotate(-30 279 8)" /></g>
  <Eye x={94} y={64} rx={25} ry={29} px={8} py={7} /><Eye x={172} y={62} rx={25} ry={29} px={-8} py={7} />
  <Line d="M108 116q25-16 50 0" /><Line w={7.5} d="M62 26l38 10M204 24l-38 10" />
</>;

export const Listening = () => <>
  <ellipse cx="114" cy="152" rx="27" ry="112" transform="rotate(-13 114 152)" fill="#5f79ec" /><ellipse cx="328" cy="152" rx="27" ry="112" transform="rotate(15 328 152)" fill="#5f79ec" />
  <Eye x={148} y={356} rx={37} ry={42} px={9} py={-20} /><Eye x={278} y={356} rx={37} ry={42} px={-9} py={-20} />
  <Line w={8} d="M186 424q27 30 56 0" /><g fill="#ff6a86" opacity=".85"><ellipse cx="92" cy="412" rx="22" ry="13" /><ellipse cx="336" cy="412" rx="22" ry="13" /></g>
</>;

export const Whispering = () => <>
  <Eye x={40} y={32} rx={11} ry={13} px={-4} py={2} /><Eye x={70} y={32} rx={11} ry={13} px={-4} py={2} />
  <ellipse cx="54" cy="58" rx="9" ry="7" fill={INK} /><Line w={5} d="M6 50c-14-2-20-10-22-20" />
</>;

export const Bye = () => <>
  <Line w={5} d="M30 34q9 8 18 0M60 34q9 8 18 0" /><Line w={4.5} d="M46 54q8 6 16 0" /><Line w={5.5} d="M104 50c16 0 24-14 22-30" />
</>;

export const Peeking = () => <>
  <Eye x={52} y={48} rx={17} ry={20} px={-6} py={3} /><Eye x={94} y={48} rx={17} ry={20} px={-6} py={3} /><Line w={5} d="M62 84q11-7 22 0" />
</>;

/** Um with ideas coming out. */
export const Spitting = () => <>
  <Eye x={52} y={48} rx={17} ry={20} px={-4} py={-6} /><Eye x={94} y={48} rx={17} ry={20} px={-4} py={-6} /><ellipse cx="73" cy="94" rx="22" ry="18" fill={INK} /><ellipse cx="73" cy="104" rx="13" ry="8" fill="#e8365d" />
</>;

export const Pleased = () => <><Line w={5} d="M52 104q9-10 19 0M96 104q9-10 19 0" /><Line w={5} d="M72 122q12 12 24 0" /></>;

const Cheeks = () => <g fill="#ff6a86" opacity=".85"><ellipse cx="92" cy="412" rx="22" ry="13" /><ellipse cx="336" cy="412" rx="22" ry="13" /></g>;
/** A closed mouth, and the open one that moves with the voice. */
const Lips = ({ x, y, rx, ry, children }: { x: number; y: number; rx: number; ry: number; children: ReactNode }) => <>
  <g className="shut">{children}</g>
  <g className="lip" style={{ transformOrigin: `${x}px ${y}px` }}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={INK} /><ellipse cx={x} cy={y + ry * 0.55} rx={rx * 0.6} ry={ry * 0.4} fill="#e8365d" /></g>
</>;

export type Mood = "listening" | "lost" | "happy";
const BUNFACE: Record<Mood, ReactNode> = {
  listening: <><Eye x={148} y={356} rx={37} ry={42} px={6} py={-14} /><Eye x={278} y={356} rx={37} ry={42} px={-6} py={-14} /><Lips x={214} y={434} rx={24} ry={20}><Line w={8} d="M196 428q17 14 36 0" /></Lips><Cheeks /></>,
  lost: <><Eye x={148} y={360} rx={34} ry={38} px={-8} py={-8} /><Eye x={278} y={352} rx={42} ry={48} px={-10} py={-10} /><g className="brow"><Line w={8} d="M112 302q30-10 58 8M244 284q34-22 66-6" /></g><Lips x={216} y={436} rx={24} ry={20}><ellipse cx="216" cy="436" rx="17" ry="13" fill={INK} /></Lips></>,
  happy: <><Line w={10} d="M112 362q34-38 70 0M244 362q34-38 70 0" /><Lips x={214} y={432} rx={34} ry={26}><path d="M172 410Q214 422 256 410Q252 458 214 458T172 410Z" fill={INK} /></Lips><Cheeks /></>,
};

/** Bun. His ears stand up as he understands more, and flop when he is lost. */
export function Bun({ up, mood, x = -24, y = 0, scale = 1, className = "" }: { up: number; mood: Mood; x?: number; y?: number; scale?: number; className?: string }) {
  const ear = (ex: number, ey: number, rest: number, flop: number, i: number) =>
    <div className="ear abs" style={{ left: u(ex - 65), top: u(ey - 303), width: u(130), height: u(330), rotate: `${rest + (flop - rest) * (1 - up)}deg`, transitionDelay: `${i * 70}ms`, "--side": i ? 1 : -1 } as CSSProperties}>
      <Cast body="ear" className="flick" face={<ellipse cx="65" cy="159" rx="27" ry="112" fill="#5f79ec" />} style={{ left: 0, top: 0 }} />
    </div>;
  return (
    <div className={`abs who who-bun ${className}`} aria-hidden="true" style={{ width: u(440), height: u(700), left: `calc(50% + var(--u) * ${x - 195})`, top: 0, transform: `translateY(${u(y)}) scale(${scale})` }}>
      <div className="lean">{ear(143, 292, -12, -98, 0)}{ear(294, 291, 14, 84, 1)}
        <Cast body="bun" className="breathe" face={BUNFACE[mood]} style={{ left: 0, top: 0 }} /></div>
    </div>
  );
}

/** A report that knows it is about to be questioned. */
export const Sheet = () => <>
  <path d="M246 6V62Q246 94 278 94H334Z" fill="#ffd23f" />
  <Eye x={112} y={150} rx={40} ry={47} px={6} py={-10} /><Eye x={222} y={150} rx={40} ry={47} px={6} py={-10} />
  <Line w={8} d="M70 88q22-20 48-14M264 88q-22-20-48-14" /><Line d="M138 236c10-9 19 8 30 0s18-8 29 1" />
  <g stroke="#8ea6ff" strokeWidth="13" strokeLinecap="round"><path d="M52 296h236M52 334h196M52 372h220M52 410h150M52 448h236M52 486h180" /></g>
</>;

export const PlugFace = ({ w }: { w: number }) => <><Eye x={w / 2 - 11} y={16} rx={8.5} ry={10} py={2} /><Eye x={w / 2 + 11} y={16} rx={8.5} ry={10} py={2} /></>;

export type Verdict = "asking" | "impressed" | "unmoved";
const Specs = ({ fill }: { fill: string }) => <g stroke={INK} strokeWidth="12"><circle cx="108" cy="142" r="52" fill={fill} /><circle cx="232" cy="142" r="52" fill={fill} /><path d="M160 138q10-9 20 0" /></g>;
export const Strict = ({ look = "unmoved" }: { look?: Verdict }) => <>
  {look !== "impressed" && <g className="specs"><Specs fill="#fff" /></g>}
  <Eye x={108} y={look === "impressed" ? 128 : 142} rx={46} ry={46} px={-6} py={6} /><Eye x={232} y={look === "impressed" ? 128 : 142} rx={46} ry={46} px={-6} py={6} />
  {look === "impressed" && <g transform="translate(0 25)"><Specs fill="none" /></g>}
  <g className="brow">{look === "impressed" ? <Line w={16} d="M66 58q36-26 74-8M274 58q-36-26-74-8" /> : <Line w={16} d="M68 66l70 16M272 66l-70 16" />}</g>
  <Lips x={170} y={246} rx={27} ry={21}>{look === "impressed" ? <Line w={13} d="M138 240q32 20 64 0" /> : look === "asking" ? <Line w={13} d="M142 248q28-12 56 0" /> : <Line w={13} d="M136 244h68" />}</Lips>
</>;

export const MOUTH = "M122 226Q275 188 428 226C446 232 450 250 448 280C440 460 380 604 275 604S110 460 102 280C100 250 104 232 122 226Z";
export const BigMouth = () => {
  const id = useId();
  return <>
    <Eye x={196} y={112} rx={50} ry={58} px={4} py={12} /><Eye x={354} y={108} rx={56} ry={65} px={-4} py={12} />
    <g className="jaw"><path d={MOUTH} fill={INK} /><clipPath id={id}><path d={MOUTH} /></clipPath><ellipse cx="275" cy="560" rx="150" ry="112" fill="#e8365d" clipPath={`url(#${id})`} /></g>
  </>;
};

const I = ({ children, size = 26, w = 2.2 }: { children: ReactNode; size?: number; w?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>{children}</svg>;
export const Arrow = () => <I><path d="M5 12h14M13 6l6 6-6 6" /></I>;
export const Back = () => <I><path d="M19 12H5M11 6l-6 6 6 6" /></I>;
export const Mic = ({ size = 26 }: { size?: number }) => <I size={size}><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" stroke="none" /><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500v3" /></I>;
export const Check = () => <I size={22} w={3.2}><path d="M5 12.500l5 5L19 7" /></I>;
export const Cross = () => <I size={22} w={2.6}><path d="M6 6l12 12M18 6L6 18" /></I>;
export const Home = () => <I><path d="M4 11l8-7 8 7v9H4z" /></I>;
export const Pages = () => <I><path d="M4 6h16M4 12h16M4 18h9" /></I>;
export const Sound = () => <I><path d="M4 10v4h4l5 4V6l-5 4zM17 9a4 4 0 0 1 0 6" /></I>;
export const Play = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l13-7.500z" fill="currentColor" /></svg>;
export const Pause = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor" /></svg>;
