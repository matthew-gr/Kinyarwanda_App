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
 * A sentence keeps at least this share of the length its splits gave it: "Find pauses" put two
 * splits on pauses a breath apart (learner feedback of 21 December, decision 303).
 */
const MIN_SHARE = 0.4;

/**
 * The splits moved onto pauses, in order, so the total distance moved is least. Each split takes
 * a pause, or, where no pause fits, stays where it was (as costly as moving the whole recording).
 * No sentence gets shorter than MIN_SHARE of what the splits gave it, so two splits never land
 * on pauses close together.
 */
export function snapToPauses(
  splits: readonly number[],
  pauses: readonly number[],
  length: number,
): number[] {
  const k = splits.length;
  if (k === 0 || pauses.length === 0) return [...splits];
  const p = pauses.map((x) => x / length);
  // Each split's choices: where it is (cost 1), or a pause (the distance moved).
  const options = splits.map((x) => [
    { at: x, cost: 1 },
    ...p.map((at) => ({ at, cost: Math.abs(x - at) })),
  ]);
  const edges = [0, ...splits, 1];
  const room = (i: number) => MIN_SHARE * (edges[i + 1]! - edges[i]!);
  const INF = Number.POSITIVE_INFINITY;
  // best[i][c]: least cost for splits 0..i with split i at its option c.
  const best = options.map((o) => new Array<number>(o.length).fill(INF));
  const from = options.map((o) => new Array<number>(o.length).fill(-1));
  options[0]!.forEach((o, c) => {
    if (o.at >= room(0)) best[0]![c] = o.cost;
  });
  for (let i = 1; i < k; i++)
    options[i]!.forEach((o, c) => {
      options[i - 1]!.forEach((prev, b) => {
        const before = best[i - 1]![b]!;
        if (before === INF || o.at - prev.at < room(i)) return;
        if (before + o.cost < best[i]![c]!) {
          best[i]![c] = before + o.cost;
          from[i]![c] = b;
        }
      });
    });
  let end = -1;
  options[k - 1]!.forEach((o, c) => {
    if (1 - o.at >= room(k) && best[k - 1]![c]! < (end < 0 ? INF : best[k - 1]![end]!)) end = c;
  });
  // Nothing fits the rule (the splits themselves are too close): leave them.
  if (end < 0) return [...splits];
  const out = new Array<number>(k);
  for (let i = k - 1, c = end; i >= 0; c = from[i]![c]!, i--) out[i] = options[i]![c]!.at;
  return out;
}
