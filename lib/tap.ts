/**
 * The small program that takes the sound from the microphone. It ships inside the app, so a tap on the microphone never waits for the network.
 * public/mic-1.js is the same text, for a browser that does not take it from here. tests/pack.test.ts checks that they are the same.
 */
export const TAP = `/** Hands over the microphone as plain 16 kHz sound, 512 samples at a time. */
class Mic16 extends AudioWorkletProcessor {
  constructor() {
    super();
    const step = sampleRate / 16000, n = 31, cut = Math.min(0.45 / step, 0.45);
    // Low-pass first, so high hiss does not fold down into the voice.
    this.taps = Float32Array.from({ length: n }, (_, i) => { const x = i - (n - 1) / 2; return (x ? Math.sin(2 * Math.PI * cut * x) / (Math.PI * x) : 2 * cut) * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1))); });
    const sum = this.taps.reduce((a, b) => a + b); this.taps = this.taps.map((v) => v / sum);
    this.tail = new Float32Array(n); this.step = step; this.pos = 0; this.prev = 0; this.seen = 0;
    this.out = new Float32Array(512); this.n = 0;
  }
  process([input]) {
    const x = input[0];
    if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      let v = x[i];
      if (this.step !== 1) {
        this.tail.copyWithin(0, 1); this.tail[this.tail.length - 1] = v;
        v = 0; for (let k = 0; k < this.taps.length; k++) v += this.taps[k] * this.tail[k];
      }
      while (this.pos <= this.seen) {
        const f = this.pos - (this.seen - 1);
        this.out[this.n++] = this.prev + (v - this.prev) * f;
        this.pos += this.step;
        if (this.n === 512) { this.port.postMessage(this.out.slice()); this.n = 0; }
      }
      this.prev = v; this.seen++;
    }
    return true;
  }
}
registerProcessor("mic16", Mic16);
`;
