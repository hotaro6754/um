/** A line cut into short pieces, so the first words come out while the rest is on its way. */
export function pieces(text: string): string[] {
  const out: string[] = [];
  for (const s of text.match(/[^.?!।]+[.?!।]*["”’]?\s*/g) ?? [text]) {
    const t = s.trim();
    if (!t) continue;
    // A very short piece sounds chopped alone, so it joins the next one.
    if (out.length && out.at(-1)!.length < 14) out[out.length - 1] += ` ${t}`;
    else out.push(t);
  }
  return out.map((s) => s.slice(0, 395));
}
