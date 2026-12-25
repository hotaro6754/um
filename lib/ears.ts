/**
 * Knows when the student is talking and when they have stopped.
 * `frame` is the good way: a trained voice detector says whether 32 ms of sound is a voice, and
 * loudness says whether it is this voice and not someone across the room.
 * `level` is the spare: plain loudness above the room, for the moment before the detector has loaded.
 */
const NEAR = 12; // dB. The person holding the phone is much louder than the people behind them.
const STEP = 0.032;

export function ears() {
  let voiced = 0, last = 0, now = 0;
  let near = -Infinity;
  let room = 1, before = 0, smart = false;
  const state = () => { const spoke = voiced > 0.35; return { spoke, silent: spoke ? Math.max(0, now - last) : 0, last }; };
  return {
    state,
    frame(voice: number, db: number, seconds: number) {
      smart = true; now = seconds;
      if (voice > 0.5 && db > near - NEAR) {
        voiced += STEP; last = seconds;
        // Follows their usual loudness, up quickly and down slowly.
        near = near === -Infinity ? db : db > near ? near + 0.15 * (db - near) : near - 0.02;
      }
      return state();
    },
    level(level: number, seconds: number) {
      if (smart) return state();
      const dt = Math.max(0, seconds - before);
      before = now = seconds;
      room = Math.min(level, room + 0.015 * dt);
      if (level > 0.06 && level > room + 0.07) { voiced += dt; last = seconds; }
      return state();
    },
  };
}

/** Loudness of a slice of sound, in decibels. */
export const loud = (x: Float32Array) => { let s = 0; for (const v of x) s += v * v; return 20 * Math.log10(Math.sqrt(s / x.length) + 1e-5); };
