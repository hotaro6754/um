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
      {/* The big words and numbers are in this letter. Asked for late, they were a hole in the first screen on slow data. */}
      <head><link rel="preload" href="/fat.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>{children}</body>
    </html>
  );
}
