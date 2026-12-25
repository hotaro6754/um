import type { Metadata } from "next";

export const metadata: Metadata = { title: "Um: start talking" };

/** The app lives in a phone. On a small screen the phone is yours, on a big one it is drawn. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>
    <div className="wall" aria-hidden="true"><span>um um</span><span>um um</span></div>
    <div className="phone">{children}</div>
  </>;
}
