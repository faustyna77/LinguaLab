import { test, expect } from "@playwright/test";
import { liveText, quietSpot } from "../lib/live-listen";

const RATE = 16000;
const tone = (seconds: number, level = 0.3) => Float32Array.from({ length: seconds * RATE }, (_, i) => level * Math.sin(i / 5));
const seconds = (wav: Blob) => (wav.size - 44) / 2 / RATE;
const settle = () => new Promise(resolve => setTimeout(resolve, 10));

test("cięcie wypada w ciszy między słowami", () => {
  const sound = new Float32Array(3 * RATE);
  sound.set(tone(1.5)); sound.set(tone(1.3), 1.7 * RATE);
  const cut = quietSpot(sound, 0, sound.length) / RATE;
  expect(cut).toBeGreaterThan(1.5);
  expect(cut).toBeLessThan(1.7);
});

test("tekst narasta, a wysyłane fragmenty pozostają krótkie", async () => {
  const sent: number[] = [], texts: string[] = [];
  const live = liveText(async wav => { sent.push(seconds(wav)); return `f${sent.length}`; }, text => texts.push(text), () => undefined);
  for (let i = 0; i < 40; i++) { live.add(tone(0.5)); await settle(); }
  expect(Math.max(...sent)).toBeLessThanOrEqual(8);
  expect(texts.at(-1)!.split(" ").length).toBeGreaterThanOrEqual(3); // earlier pieces are kept
  live.stop();
  const count = sent.length;
  live.add(tone(3)); await settle();
  expect(sent).toHaveLength(count);
});

test("cisza nie jest wysyłana, a trzy błędy z rzędu wyłączają podgląd", async () => {
  let calls = 0, failed = 0;
  const live = liveText(async () => { calls++; throw new Error("down"); }, () => undefined, () => failed++);
  live.add(new Float32Array(5 * RATE)); await settle();
  expect(calls).toBe(0);
  for (let i = 0; i < 6; i++) { live.add(tone(1.5)); await settle(); }
  expect(failed).toBe(1);
  expect(calls).toBeLessThanOrEqual(6);
});
