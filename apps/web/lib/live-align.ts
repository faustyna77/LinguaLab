// Live reading feedback: aligns what the browser's speech recogniser has heard so far with the passage.
// Dependency-free so it can be unit-tested directly.
export type LiveMark = { status: "idle" | "ok" | "wrong" | "missed" | "mispronounced" | "skip"; heard: string };

export const wordsOf = (value: string): string[] =>
  value.toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];

/** Pairs of equal words (expected index, heard index), taking each match as early as an optimal alignment allows. */
function matches(expected: string[], heard: string[]): [number, number][] {
  const n = expected.length, m = heard.length;
  const best = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    best[i][j] = expected[i] === heard[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const pairs: [number, number][] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (expected[i] === heard[j] && best[i][j] === best[i + 1][j + 1] + 1) { pairs.push([i, j]); i++; j++; }
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

/**
 * One mark per token. Words up to the last recognised one are right, mispronounced (paired with what was heard)
 * or skipped; words not reached yet stay idle. While the recogniser is still settling (`final` false) the newest
 * unmatched word is left undecided, because interim results are often corrected a moment later.
 */
export function liveMarks(tokens: string[], heardText: string, final = false): LiveMark[] {
  const spans = tokens.map(wordsOf);
  const expected = spans.flat();
  const heard = wordsOf(heardText);
  const marks: LiveMark[] = expected.map(() => ({ status: "idle", heard: "" }));
  const pairs = matches(expected, heard);
  let r = 0, h = 0;
  const fill = (refEnd: number, heardEnd: number, settled: number) => {
    // Between two matches (or after the last one): pair words in order, the rest of the passage words were skipped.
    for (let k = 0; r + k < refEnd; k++) {
      if (h + k < heardEnd) marks[r + k] = k < settled ? { status: "wrong", heard: heard[h + k] } : { status: "idle", heard: "" };
      else marks[r + k] = { status: "missed", heard: "" };
    }
  };
  for (const [ri, hj] of pairs) {
    fill(ri, hj, hj - h);
    marks[ri] = { status: "ok", heard: "" };
    r = ri + 1; h = hj + 1;
  }
  const trailing = Math.min(heard.length - h, expected.length - r);
  for (let k = 0; k < trailing; k++)
    marks[r + k] = k < trailing - (final ? 0 : 1) ? { status: "wrong", heard: heard[h + k] } : { status: "idle", heard: "" };
  let cursor = 0;
  return spans.map(span => {
    const own = marks.slice(cursor, cursor + span.length);
    cursor += span.length;
    if (!own.length) return { status: "skip", heard: "" };
    const wrong = own.filter(m => m.status === "wrong");
    if (wrong.length) return { status: "wrong", heard: wrong.map(m => m.heard).join(" ") };
    if (own.some(m => m.status === "missed")) return { status: "missed", heard: "" };
    return own.every(m => m.status === "ok") ? { status: "ok", heard: "" } : { status: "idle", heard: "" };
  });
}
