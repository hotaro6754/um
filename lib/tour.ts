import type { State } from "./types.ts";
import type { View } from "../components/kit.tsx";
import { topics } from "./topic.ts";

/** The first time, the app leads them: Um, then Bun, then the examiner. true takes the skip away, so all three open only after one full round. */
export const LOCKED = false;

/** Only somebody new gets it, and only until the examiner's first last page. */
export const touring = (s: State): boolean => !!s.profile?.tour;
export const free = (s: State): State => (s.profile?.tour ? { ...s, profile: { ...s.profile, tour: undefined } } : s);
/** One full round is done. After that nothing brings it back. */
export const finished = (s: State): State => (s.vivas.some((v) => v.result) ? free(s) : s);

/** Where they were, from what is saved. A refresh in the middle opens this. */
export function where(s: State): View {
  const last = topics(s)[0], viva = s.vivas.find((v) => !v.result);
  if (viva) return { name: "viva", id: viva.id };
  if (last?.chat) return { name: "bun", id: last.chat };
  return last?.from ? { name: "know", id: last.from } : { name: "tell" };
}

/** Whose turn it is on this screen. 0: before the start. */
export const stepOf = (v: View): 0 | 1 | 2 | 3 => (["intro", "setup", "show"].includes(v.name) ? 0 : v.name === "bun" || v.name === "ears" ? 2 : ["viva", "pick", "bring", "report"].includes(v.name) ? 3 : 1);
