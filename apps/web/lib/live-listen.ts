// Live highlighting for browsers whose own recogniser cannot run next to a recording (Safari, iOS) or does not exist (Firefox):
// while the student reads, the newest seconds of sound go to our API, which answers with the words read so far.
import { encodeWav } from "./wav";
import type { LiveMark } from "./live-align";

export type Heard = { i: number; status: "ok" | "mispronounced"; start: number | null; end: number | null };
const RATE = 16000;
const MIN_NEW = RATE * 0.5;     // send again once this much new sound has arrived
const MAX_PIECE = RATE * 8;
const TRIM_FROM = RATE * 2.5;   // a piece this long drops the words that are surely finished
const KEEP = 1;                 // seconds always kept, because the newest words may still change

function join(a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> {
  const all = new Float32Array(a.length + b.length);
  all.set(a); all.set(b, a.length);
  return all;
}

/** Follows the reading: `send` gets a short piece of sound and the number of the first word it may contain. */
export function followReading(total: number, send: (wav: Blob, from: number) => Promise<Heard[]>, onMarks: (marks: LiveMark[]) => void, onFail: () => void) {
  const found = new Map<number, "ok" | "mispronounced">();
  let sound: Float32Array = new Float32Array(0), sent = 0, from = 0, busy = false, failures = 0, closed = false;

  function marks(): LiveMark[] {
    const last = Math.max(-1, ...found.keys());
    return Array.from({ length: total }, (_, i) => ({ status: found.get(i) ?? (i < last ? "missed" : "idle"), heard: "" }));
  }
  async function step() {
    if (busy || closed || from >= total || (sound.length - sent < MIN_NEW && sound.length < MAX_PIECE)) return;
    busy = true;
    const length = Math.min(sound.length, MAX_PIECE);
    try {
      const words = await send(encodeWav(sound.slice(0, length), RATE), from);
      if (closed) return;
      failures = 0; sent = length;
      // This answer covers everything from `from` on, so it replaces earlier guesses about those words.
      if (words.length) { for (const i of [...found.keys()]) if (i >= from) found.delete(i); }
      for (const word of words) found.set(word.i, word.status);
      if (words.length) onMarks(marks());
      const settled = words.filter(word => word.end !== null && word.end < length / RATE - KEEP).at(-1);
      const drop = length < TRIM_FROM ? 0 : settled ? Math.floor(settled.end! * RATE) : length === MAX_PIECE ? RATE * 3 : 0;
      if (settled && drop) from = settled.i + 1;
      sound = sound.slice(drop); sent -= drop;
    } catch {
      sent = length; // wait for new sound before trying again
      if (++failures >= 3 && !closed) { closed = true; onFail(); }
    } finally { busy = false; }
    void step();
  }
  return {
    add(samples: Float32Array) { if (!closed) { sound = join(sound, samples); void step(); } },
    stop() { closed = true; },
  };
}

/** Feeds the microphone into `followReading`. The context must come from the click that started the recording (Safari). */
export function listenLive(stream: MediaStream, context: AudioContext, ...rest: Parameters<typeof followReading>) {
  const reading = followReading(...rest);
  const source = context.createMediaStreamSource(stream);
  const tap = context.createScriptProcessor(4096, 1, 1);
  const step = context.sampleRate / RATE;
  tap.onaudioprocess = event => {
    const input = event.inputBuffer.getChannelData(0);
    // Averaging the samples in between is a good enough low-pass filter for speech.
    reading.add(Float32Array.from({ length: Math.floor(input.length / step) }, (_, n) => {
      const start = Math.floor(n * step), end = Math.max(start + 1, Math.floor((n + 1) * step));
      let sum = 0;
      for (let i = start; i < end; i++) sum += input[i];
      return sum / (end - start);
    }));
  };
  source.connect(tap); tap.connect(context.destination); // the tap outputs silence, but only runs when connected
  void context.resume();
  return { stop() { reading.stop(); tap.onaudioprocess = null; source.disconnect(); tap.disconnect(); void context.close(); } };
}
