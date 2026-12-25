import type { MetadataRoute } from "next";

/** What a phone needs to put Um on the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Um",
    short_name: "Um",
    description: "You know the answer. And then, um. Say it messy, explain it simply, then defend it.",
    id: "/",
    start_url: "/talk",
    display: "standalone",
    background_color: "#0e4d3d",
    theme_color: "#0e4d3d",
    icons: [
      { src: "/icons/um-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/um-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/um-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
