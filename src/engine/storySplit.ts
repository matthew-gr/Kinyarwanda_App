// Where a story's one recording splits into its sentences (decision 233; learner feedback of
// 1 December: "in debug mode, allow adjusting where a story splits the audio"). The splits are
// shares of the recording, 0 to 1, one between each two sentences. Without set ones, they are
// judged by the sentences' lengths. Pure: no React, no audio.

/** Splits judged by length: a sentence takes its share of the letters. */
export function estimateSplits(sentences: readonly string[]): number[] {
  const total = sentences.reduce((n, s) => n + s.length, 0) || 1;
  let seen = 0;
  return sentences.slice(0, -1).map((s) => (seen += s.length) / total);
}

/** True when the splits fit a story of `n` sentences: n − 1 of them, in order, inside 0 to 1. */
export const validSplits = (splits: readonly number[] | null | undefined, n: number) =>
  !!splits &&
  splits.length === n - 1 &&
  splits.every((x, i) => x > 0 && x < 1 && (i === 0 || x > splits[i - 1]!));

/** A story's splits: the ones set, when they fit, or the estimate by length. */
export const storySplits = (
  sentences: readonly string[],
  set: readonly number[] | null | undefined,
) => (validSplits(set, sentences.length) ? [...set!] : estimateSplits(sentences));

/** Where sentence `i` starts and ends, as shares of the recording. */
export function span(splits: readonly number[], i: number): [number, number] {
  return [i === 0 ? 0 : splits[i - 1]!, i >= splits.length ? 1 : splits[i]!];
}

/** Which sentence is being read at a share of the recording. */
export function sentenceAtShare(splits: readonly number[], share: number): number {
  const i = splits.findIndex((x) => share < x);
  return i < 0 ? splits.length : i;
}

/** A pause this long, at least, can be where a sentence ends. */
const MIN_PAUSE_S = 0.12;
/** Quieter than this, against the loudest, is a pause. */
const QUIET = 0.05;
const FRAME_S = 0.01;

/** The middles of the pauses in a recording, in seconds. */
export function findPauses(samples: Float32Array, rate: number): number[] {
  const frame = Math.max(1, Math.round(FRAME_S * rate));
  const loudest = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0) || 1;
  const out: number[] = [];
  let quietFrom: number | null = null;
  for (let f = 0; f * frame < samples.length; f++) {
    let peak = 0;
    for (let i = f * frame; i < Math.min(samples.length, (f + 1) * frame); i++)
      peak = Math.max(peak, Math.abs(samples[i]!));
    const quiet = peak < loudest * QUIET;
    if (quiet && quietFrom === null) quietFrom = f;
    if ((!quiet || (f + 1) * frame >= samples.length) && quietFrom !== null) {
      const from = quietFrom * FRAME_S;
      const to = (quiet ? f + 1 : f) * FRAME_S;
      // Silence before the first word and after the last isn't between sentences.
      if (to - from >= MIN_PAUSE_S && quietFrom > 0 && quiet === false) out.push((from + to) / 2);
      quietFrom = null;
    }
  }
  return out;
}

/**
 * The splits moved onto pauses, in order, so the total distance moved is least. With as many
 * pauses as splits or more, each split gets one; with fewer, each pause takes the split it
 * fits best and the others stay where they were.
 */
export function snapToPauses(
  splits: readonly number[],
  pauses: readonly number[],
  length: number,
): number[] {
  const p = pauses.map((x) => x / length);
  const k = splits.length;
  const m = p.length;
  if (k === 0 || m === 0) return [...splits];
  // best[i][j]: least cost for the first i splits and first j pauses, matched in order, where
  // a split left unmatched (only when pauses run short) costs nothing but counts against using
  // pauses: every pause short is a split left where it was.
  const INF = Number.POSITIVE_INFINITY;
  const best = Array.from({ length: k + 1 }, () => new Array<number>(m + 1).fill(INF));
  const how = Array.from(
    { length: k + 1 },
    () => new Array<'match' | 'skipSplit' | 'skipPause'>(m + 1),
  );
  best[0]![0] = 0;
  for (let i = 0; i <= k; i++)
    for (let j = 0; j <= m; j++) {
      const here = best[i]![j]!;
      if (here === INF) continue;
      if (i < k && j < m && here + Math.abs(splits[i]! - p[j]!) < best[i + 1]![j + 1]!) {
        best[i + 1]![j + 1] = here + Math.abs(splits[i]! - p[j]!);
        how[i + 1]![j + 1] = 'match';
      }
      // A pause left over is free when there are more pauses than splits.
      if (j < m && m - j > k - i && here < best[i]![j + 1]!) {
        best[i]![j + 1] = here;
        how[i]![j + 1] = 'skipPause';
      }
      // A split left unmatched only when the pauses can't cover the rest.
      if (i < k && k - i > m - j && here + 1 < best[i + 1]![j]!) {
        best[i + 1]![j] = here + 1;
        how[i + 1]![j] = 'skipSplit';
      }
    }
  const out = [...splits];
  for (let i = k, j = m; i > 0 || j > 0;) {
    const step = how[i]![j];
    if (step === 'match') out[--i] = p[--j]!;
    else if (step === 'skipPause') j--;
    else i--;
  }
  // Keep them in order, apart: a kept split can sit past a moved one.
  for (let i = 1; i < k; i++)
    if (out[i]! <= out[i - 1]!)
      out[i] = splits[i]! > out[i - 1]! ? splits[i]! : out[i - 1]! + 0.001;
  return out;
}
