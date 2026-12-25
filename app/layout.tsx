import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Um",
  description: "You know the answer. And then, um. Say it messy, explain it simply, then defend it.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e4d3d", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wall" aria-hidden="true"><span>um um</span><span>um um</span></div>
        <div className="phone">{children}</div>
      </body>
    </html>
  );
}
