// Live transcription for browsers whose own recogniser cannot run next to a recording (Safari, iOS) or does not exist (Firefox):
// while the student reads, the newest seconds of sound go to our API, which answers with the words it hears.
import { encodeWav } from "./wav";

const RATE = 16000;
const MIN_NEW = RATE * 1.2;      // send again once this much new sound has arrived
const CLOSE_AFTER = RATE * 7;    // a piece this long is cut at a quiet spot and its text settled
const MAX_PIECE = RATE * 8;
const FRAME = RATE / 10;
const QUIET = 0.006;

export function loudness(samples: Float32Array, start: number, end: number): number {
  let sum = 0;
  for (let i = start; i < end; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, end - start));
}
/** The middle of the quietest tenth of a second between `from` and `to`, so a cut rarely splits a word. */
export function quietSpot(samples: Float32Array, from: number, to: number): number {
  let best = to, lowest = Infinity;
  for (let at = from; at + FRAME <= to; at += FRAME / 2) {
    const level = loudness(samples, at, at + FRAME);
    if (level < lowest) { lowest = level; best = at + FRAME / 2; }
  }
  return Math.floor(best);
}
const silent = (samples: Float32Array) => {
  for (let at = 0; at < samples.length; at += FRAME) if (loudness(samples, at, Math.min(samples.length, at + FRAME)) > QUIET) return false;
  return true;
};
function join(a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> {
  const all = new Float32Array(a.length + b.length);
  all.set(a); all.set(b, a.length);
  return all;
}

/** Turns a growing sound into a growing text. `send` transcribes one piece; `onText` gets everything heard so far. */
export function liveText(send: (wav: Blob) => Promise<string>, onText: (text: string) => void, onFail: () => void) {
  let settled = "", piece: Float32Array = new Float32Array(0), sent = 0, busy = false, failures = 0, closed = false;
  const hear = async (samples: Float32Array) => samples.length < RATE * 0.3 || silent(samples) ? "" : send(encodeWav(samples, RATE));

  async function step() {
    if (busy || closed || piece.length - sent < MIN_NEW) return;
    busy = true;
    try {
      if (silent(piece)) { piece = piece.slice(-RATE * 0.3); sent = piece.length; return; }
      const long = piece.length >= CLOSE_AFTER;
      const cut = long ? quietSpot(piece, RATE * 4.5, Math.min(piece.length, MAX_PIECE)) : 0;
      const end = Math.min(piece.length, cut + MAX_PIECE);
      const [closing, open] = await Promise.all([long ? hear(piece.slice(0, cut)) : "", hear(piece.slice(cut, end))]);
      if (closed) return;
      settled = `${settled} ${closing}`.trim();
      piece = piece.slice(cut); sent = end - cut; failures = 0;
      onText(`${settled} ${open}`.trim());
    } catch {
      sent = piece.length; // wait for new sound before trying again
      if (++failures >= 3 && !closed) { closed = true; onFail(); }
    } finally { busy = false; }
    void step();
  }
  return {
    add(samples: Float32Array) { if (!closed) { piece = join(piece, samples); void step(); } },
    stop() { closed = true; },
  };
}

/** Feeds the microphone into `liveText`. The context must come from the click that started the recording (Safari). */
export function listenLive(stream: MediaStream, context: AudioContext, ...callbacks: Parameters<typeof liveText>) {
  const text = liveText(...callbacks);
  const source = context.createMediaStreamSource(stream);
  const tap = context.createScriptProcessor(4096, 1, 1);
  const step = context.sampleRate / RATE;
  let position = 0;
  tap.onaudioprocess = event => {
    const input = event.inputBuffer.getChannelData(0);
    const output: number[] = [];
    // Averaging the samples in between is a good enough low-pass filter for speech.
    for (; position + step <= input.length; position += step) {
      const from = Math.floor(position), to = Math.max(from + 1, Math.floor(position + step));
      let sum = 0;
      for (let i = from; i < to; i++) sum += input[i];
      output.push(sum / (to - from));
    }
    position = Math.max(0, position - input.length);
    text.add(Float32Array.from(output));
  };
  source.connect(tap); tap.connect(context.destination); // the tap outputs silence, but only runs when connected
  void context.resume();
  return { stop() { text.stop(); tap.onaudioprocess = null; source.disconnect(); tap.disconnect(); void context.close(); } };
}
