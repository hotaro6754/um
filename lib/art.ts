import { SHAPES } from "./shapes.ts";

export type Body = keyof typeof SHAPES;
const flat = Object.fromEntries(Object.entries(SHAPES).map(([name, [w, h, left, middle, right, d]]) => [name, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><linearGradient id='g'><stop stop-color='${left}'/><stop offset='.5' stop-color='${middle}'/><stop offset='1' stop-color='${right}'/></linearGradient><path fill='url(#g)' fill-rule='evenodd' d='${d}'/></svg>`)}")`]));

/** A body: the picture, and under it the same outline in plain colours, which is there from the first moment. */
export const art = (body: Body) => `var(--art-${body}, url(/um/${body}.webp)), ${flat[body]}`;

const late = (ms: number) => new Promise<never>((_, no) => setTimeout(() => no(new Error("late")), ms));
/** The first try is the one the screen itself makes, so nothing is loaded twice. After that a new connection, because the old one may be dead. */
async function bring(body: Body) {
  const url = `/um/${body}.webp`, picture = new Image();
  picture.src = url;
  try { return void (await Promise.race([picture.decode(), late(12_000)])); } catch { /* it failed, or it hangs */ }
  for (const pause of [0, 3000, 10_000]) {
    await new Promise((ok) => setTimeout(ok, pause));
    try {
      const blob = await Promise.race([fetch(url, { credentials: "omit" }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url)))), late(20_000)]);
      return document.documentElement.style.setProperty(`--art-${body}`, `url(${URL.createObjectURL(blob)})`);
    } catch { /* the plain body stays */ }
  }
}
/** Everybody they are about to meet, one after the other, before their screen opens. */
export async function meet() { for (const body of ["big", "talk", "ear", "bun", "examiner", "peek", "ears", "push", "tiny", "plug", "plugwide"] as const) await bring(body); }
