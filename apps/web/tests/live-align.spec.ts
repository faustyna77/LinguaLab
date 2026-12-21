import { test, expect } from "@playwright/test";
import { liveMarks } from "../lib/live-align";

const tokens = "Practice every day to improve your skills. Reading builds vocabulary.".split(" ");
const statuses = (heard: string, final = false) => liveMarks(tokens, heard, final).map(m => m.status);

test("nic jeszcze nie przeczytano", () => {
  expect(statuses("")).toEqual(Array(tokens.length).fill("idle"));
});

test("przeczytane słowa świecą się na zielono, reszta czeka", () => {
  expect(statuses("practice every day")).toEqual(["ok", "ok", "ok", ...Array(tokens.length - 3).fill("idle")]);
});

test("źle usłyszane słowo między poprawnymi jest czerwone i pokazuje, co usłyszano", () => {
  const marks = liveMarks(tokens, "practice every dey to improve");
  expect(marks.slice(0, 5).map(m => m.status)).toEqual(["ok", "ok", "wrong", "ok", "ok"]);
  expect(marks[2].heard).toBe("dey");
});

test("pominięte słowo jest czerwone jako niewypowiedziane", () => {
  expect(statuses("practice every to improve your").slice(0, 5)).toEqual(["ok", "ok", "missed", "ok", "ok"]);
});

test("ostatnie niedopasowane słowo czeka na rozstrzygnięcie, a po zakończeniu jest czerwone", () => {
  expect(statuses("practice every dey").slice(0, 4)).toEqual(["ok", "ok", "idle", "idle"]);
  expect(statuses("practice every dey", true).slice(0, 4)).toEqual(["ok", "ok", "wrong", "idle"]);
});

test("interpunkcja, wielkość liter i myślniki nie przeszkadzają", () => {
  const result = liveMarks(["Well-known", "facts,", "—", "aren't", "boring."], "WELL KNOWN facts aren't boring");
  expect(result.map(m => m.status)).toEqual(["ok", "ok", "skip", "ok", "ok"]);
});
