type Shape = { required?: string[]; properties?: Record<string, { type?: string; minLength?: number; maxLength?: number; enum?: string[] }> };
const mayBeEmpty = (f?: { type?: string; minLength?: number; maxLength?: number; enum?: string[] }) => f?.type === "string" && !!f.maxLength && !f.minLength && !f.enum;

/**
 * The model sometimes writes everything and then gets stuck just before the last small number, or the last line that may be empty.
 * Those have a safe default, so the answer is closed by hand. If any words are missing that must be there, it is not used.
 */
export function mend<T>(content: string, shape: object): T | null {
  const read = (s: string) => { try { return JSON.parse(s); } catch { return null; } };
  const whole = read(content);
  if (whole) return whole;
  const s = content.trimEnd().replace(/,$/, ""), { required = [], properties = {} } = shape as Shape;
  const out = read(s + "}") ?? read(s.replace(/,?\s*"\w*"?\s*:?$/, "") + "}");
  if (!out || typeof out !== "object") return null;
  for (const k of required) if (!(k in out)) {
    if (mayBeEmpty(properties[k])) { out[k] = ""; continue; }
    if (properties[k]?.type !== "integer") return null;
    out[k] = 0;
  }
  return out;
}

type Form = { type?: string; properties?: Record<string, Form>; required?: string[]; items?: Form; enum?: string[]; minLength?: number; maxLength?: number; minItems?: number; maxItems?: number };
/** Is this answer the right shape? What is too long is cut, and a missing or wrong part means no. */
function fit(x: unknown, f: Form): unknown {
  const no = undefined;
  if (f.enum) return f.enum.includes(x as string) ? x : no;
  if (f.type === "string") return typeof x === "string" && x.length >= (f.minLength ?? 0) ? x.slice(0, f.maxLength ?? 2000) : no;
  if (f.type === "integer" || f.type === "number") return Number.isFinite(Number(x)) && x !== null && x !== "" ? Number(x) : no;
  if (f.type === "boolean") return typeof x === "boolean" ? x : no;
  if (f.type === "array") {
    if (!Array.isArray(x)) return no;
    const all = x.slice(0, f.maxItems ?? 50).map((v) => fit(v, f.items ?? {})).filter((v) => v !== no);
    return all.length >= (f.minItems ?? 0) ? all : no;
  }
  if (f.type === "object") {
    if (!x || typeof x !== "object" || Array.isArray(x)) return no;
    const out: Record<string, unknown> = {};
    for (const [k, form] of Object.entries(f.properties ?? {})) {
      const v = fit((x as Record<string, unknown>)[k], form);
      if (v !== no) out[k] = v; else if (mayBeEmpty(form) && !(k in x)) out[k] = ""; else if (f.required?.includes(k)) return no;
    }
    return out;
  }
  return x;
}
/** Pieces of the model's own markup, like "<reply></arg_key>" or "<&spare&>", which it sometimes writes in place of an answer, or the rest of the form inside one field: "...the Sun.','field':'science'". A student's "<div>" is fine. */
export const junk = (x: unknown): boolean =>
  typeof x === "string" ? /<&|<\/?(?:arg_key|arg_value|tool_call|think|reply|question|spare|gap|follow|other|got|ask)\b|['"]\s*,\s*['"]\w+['"]\s*:/.test(x)
    : !!x && typeof x === "object" && Object.values(x).some(junk);

/** An answer written without the strict form: find the object in it and check it here. */
export function free<T>(content: string, shape: object): T | null {
  const a = content.indexOf("{"), b = content.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  const s = content.slice(a, b + 1), read = (x: string) => { try { return JSON.parse(x); } catch { return null; } };
  // It sometimes closes the object in the middle and goes on: {"parts": [...]} "got": "..." }. That is never real JSON, so the bracket was meant as a comma.
  // Or it closes the last line with "]} instead of "}, or forgets the comma at the end of a line. 10 of 28 last pages were lost to that.
  const comma = (x: string) => x.replace(/(["\]])\s*\n\s*(?="\w+"\s*:)/g, "$1,"), tail = (x: string) => x.replace(/"\s*\]\s*\}$/, '"}');
  const out = read(s) ?? read(s.replace(/\}\s*(?="\w+"\s*:)/g, ",")) ?? read(tail(s)) ?? read(comma(s)) ?? read(tail(comma(s)));
  return out ? ((fit(out, shape as Form) as T) ?? null) : null;
}
