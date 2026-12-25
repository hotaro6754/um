type Shape = { required?: string[]; properties?: Record<string, { type?: string }> };

/**
 * The model sometimes writes everything and then gets stuck just before the last small number.
 * That has a safe default, so the answer is closed by hand. If any words are missing it is not used.
 */
export function mend<T>(content: string, shape: object): T | null {
  const read = (s: string) => { try { return JSON.parse(s); } catch { return null; } };
  const whole = read(content);
  if (whole) return whole;
  const s = content.trimEnd().replace(/,$/, ""), { required = [], properties = {} } = shape as Shape;
  const out = read(s + "}") ?? read(s.replace(/,?\s*"\w*"?\s*:?$/, "") + "}");
  if (!out || typeof out !== "object") return null;
  for (const k of required) if (!(k in out)) {
    const type = properties[k]?.type;
    if (type !== "integer") return null;
    out[k] = 0;
  }
  return out;
}
