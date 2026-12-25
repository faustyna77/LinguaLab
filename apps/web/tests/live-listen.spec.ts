import { test, expect } from "@playwright/test";
import { followReading, type Heard } from "../lib/live-listen";

const RATE = 16000;
const sound = (seconds: number) => new Float32Array(seconds * RATE).fill(0.1);
const seconds = (wav: Blob) => (wav.size - 44) / 2 / RATE;
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const word = (i: number, start: number, end: number, status: Heard["status"] = "ok"): Heard => ({ i, status, start, end });

test("słowa podświetlają się po kolei, a wysyłane fragmenty pozostają krótkie", async () => {
  // The pretend reader says one word per second; the server knows only the piece it gets.
  const sent: [number, number][] = []; let latest = "";
  const live = followReading(30, async (wav, from) => {
    sent.push([from, seconds(wav)]);
    return Array.from({ length: Math.floor(seconds(wav)) }, (_, k) => word(from + k, k, k + 1));
  }, marks => { latest = marks.map(m => m.status === "ok" ? "x" : "-").join(""); }, () => undefined);
  for (let i = 0; i < 40; i++) { live.add(sound(0.5)); await settle(); }
  expect(latest).toBe("x".repeat(20) + "-".repeat(10));
  expect(Math.max(...sent.map(s => s[1]))).toBeLessThan(5);
  live.stop(); const count = sent.length;
  live.add(sound(3)); await settle();
  expect(sent).toHaveLength(count);
});

test("pominięte i źle wymówione słowa są czerwone, a nowsza odpowiedź poprawia starszą", async () => {
  const answers: Heard[][] = [[word(0, 0, .5, "mispronounced")], [word(0, 0, .5), word(3, .6, 1, "mispronounced")]]; const seen: string[][] = [];
  const live = followReading(5, async () => answers.shift() ?? [], marks => seen.push(marks.map(m => m.status)), () => undefined);
  live.add(sound(1)); await settle(); live.add(sound(1)); await settle();
  expect(seen).toEqual([["mispronounced", "idle", "idle", "idle", "idle"], ["ok", "missed", "missed", "mispronounced", "idle"]]);
});

test("trzy błędy z rzędu wyłączają podgląd", async () => {
  let failed = 0;
  const live = followReading(5, async () => { throw new Error("down"); }, () => undefined, () => failed++);
  for (let i = 0; i < 6; i++) { live.add(sound(1)); await settle(); }
  expect(failed).toBe(1);
});
