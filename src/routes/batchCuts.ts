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
 * long. The neighbour's edge across the cut is glued to it (decision 317): it moves by as
 * much, keeping the gap between the two words, and never overlaps. A neighbour marked right
 * (`locked`) doesn't move: its edge stops the one moved instead. Words no longer from this
 * take don't move or block.
 */
export function pushCuts<W extends Cut>(
  words: readonly W[],
  i: number,
  edge: 'start' | 'end',
  t: number,
  length: number,
  locked: (k: number) => boolean = () => false,
): W[] {
  const out = words.map((w) => ({ ...w }));
  const w = out[i]!;
  const live = (k: number) => out[k]?.fromTake;
  let next = i + 1;
  while (next < out.length && !live(next)) next++;
  let prev = i - 1;
  while (prev >= 0 && !live(prev)) prev--;
  if (edge === 'end') {
    const n = next < out.length ? out[next]! : null;
    const fixed = n !== null && locked(next);
    const max = !n ? length : fixed ? n.start : n.end - MIN_CLIP;
    const before = w.end;
    w.end = Math.min(Math.max(t, w.start + MIN_CLIP), max);
    if (n && !fixed)
      n.start = Math.min(Math.max(n.start + (w.end - before), w.end), n.end - MIN_CLIP);
  } else {
    const p = prev >= 0 ? out[prev]! : null;
    const fixed = p !== null && locked(prev);
    const min = !p ? 0 : fixed ? p.end : p.start + MIN_CLIP;
    const before = w.start;
    w.start = Math.max(Math.min(t, w.end - MIN_CLIP), min);
    if (p && !fixed)
      p.end = Math.max(Math.min(p.end + (w.start - before), w.start), p.start + MIN_CLIP);
  }
  return out;
}
