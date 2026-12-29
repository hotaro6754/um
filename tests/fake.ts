/** What Sarvam says when too many people talk at once. */
export const BUSY = Symbol("busy");

/**
 * Sarvam with the answers written by hand, so the rules around the model can be tested without a key.
 * write: what the big model returns for each form, by its name. sure: how likely Prism finds the answer "yes".
 * fair: how likely it finds that the English reading of a claim is what they said.
 * tail: how likely it finds a line wrong by itself, when an answer already has a mistake in it.
 */
export function sarvam(write: Record<string, unknown>, sure: (question: string, about: string) => number, fair = 0.9, tail = 0.9) {
  const calls: { name: string; prompt: string }[] = [], real = globalThis.fetch;
  const reply = (x: unknown) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
  const seen: string[] = [];
  globalThis.fetch = (async (url: string | URL, init: RequestInit) => {
    const path = new URL(String(url)).pathname, b = JSON.parse(String(init.body));
    if (path === "/v2/systemone") return reply({ answers: Object.fromEntries(Object.entries<{ instructions: string }>(b.questions).map(([id, q]) => [id, { noul: /^Is this a fair reading/.test(q.instructions) ? fair : /^Forget any|^Take only what/.test(q.instructions) ? tail : sure(q.instructions, b.state) }])) });
    // Every new text points its own way, so only the very same question counts as a repeat.
    if (path === "/v2/embeddings") return reply({ data: b.input.map((t: string, index: number) => {
      if (!seen.includes(t)) seen.push(t);
      return { index, embedding: Array.from({ length: 64 }, (_, i) => (i === seen.indexOf(t) ? 1 : 0)) };
    }) });
    const free = /in exactly this JSON schema: \{[^]*?"properties":\{"(hint|fact)"/.exec(b.messages[0].content)?.[1];
    const name = b.response_format?.json_schema.name ?? (free === "hint" ? "retry" : free === "fact" ? "fact" : "free"), prompt = b.messages[0].content;
    calls.push({ name, prompt });
    if (!(name in write)) return new Response("not written", { status: 400 });
    const out = write[name];
    if (out === BUSY) return new Response("rate limit", { status: 429, headers: { "retry-after": "0" } });
    return reply({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(typeof out === "function" ? out(prompt) : out) } }], usage: {} });
  }) as typeof fetch;
  return { calls, stop: () => { globalThis.fetch = real; } };
}
