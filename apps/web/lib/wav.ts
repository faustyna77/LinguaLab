/** Mono samples (-1…1) as a 16-bit WAV file. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true));
  return new Blob([buffer], { type: "audio/wav" });
}

// Converts a recorded browser blob (webm/ogg/mp4) to 16 kHz mono 16-bit WAV, the format the API accepts.
export async function blobToWav(blob: Blob, sampleRate = 16000): Promise<Blob> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * sampleRate)), sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    return encodeWav(samples, sampleRate);
  } finally { void context.close(); }
}

/** Cuts a stretch (in seconds) out of a WAV made by `blobToWav`. */
export async function sliceWav(wav: Blob, start: number, end: number): Promise<Blob> {
  const header = await wav.slice(0, 44).arrayBuffer();
  const view = new DataView(header);
  const rate = view.getUint32(28, true), size = wav.size - 44;
  const at = (seconds: number) => Math.min(size, Math.max(0, Math.floor(seconds * rate / 2) * 2));
  const length = Math.max(0, at(end) - at(start));
  view.setUint32(4, 36 + length, true); view.setUint32(40, length, true);
  return new Blob([header, wav.slice(44 + at(start), 44 + at(start) + length)], { type: "audio/wav" });
}
