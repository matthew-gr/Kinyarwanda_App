// Moving cuts in a batch (decision 306): pure, so it can be tested.

/** What the admin says about a batch word: right, or to be recorded again. */
export type Verdict = 'ok' | 'rerecord';

/** Shortest a word's clip can get, in seconds. */
export const MIN_CLIP = 0.05;

interface Cut {
  start: number;
  end: number;
  fromTake: boolean;
}

/**
 * Moves one edge of word `i` to `t`, within the take and keeping the word at least MIN_CLIP
 * long. Words don't overlap: an end moved past the next word's start pushes that start along,
 * and a start moved before the last word's end pulls that end back, so the cut between two
 * words fixes both (decision 306). A pushed word keeps at least MIN_CLIP too, and words no
 * longer from this take don't move or block.
 */
export function pushCuts<W extends Cut>(
  words: readonly W[],
  i: number,
  edge: 'start' | 'end',
  t: number,
  length: number,
): W[] {
  const out = words.map((w) => ({ ...w }));
  const w = out[i]!;
  const live = (k: number) => out[k]?.fromTake;
  let next = i + 1;
  while (next < out.length && !live(next)) next++;
  let prev = i - 1;
  while (prev >= 0 && !live(prev)) prev--;
  if (edge === 'end') {
    const max = next < out.length ? out[next]!.end - MIN_CLIP : length;
    w.end = Math.min(Math.max(t, w.start + MIN_CLIP), max);
    if (next < out.length && out[next]!.start < w.end) out[next]!.start = w.end;
  } else {
    const min = prev >= 0 ? out[prev]!.start + MIN_CLIP : 0;
    w.start = Math.max(Math.min(t, w.end - MIN_CLIP), min);
    if (prev >= 0 && out[prev]!.end > w.start) out[prev]!.end = w.start;
  }
  return out;
}
