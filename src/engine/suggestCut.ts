// A suggested cut for a recording cut off at its start or end (decision 262): the word's speech
// is found around where the clip was cut, followed over short pauses inside it, and kept with
// the margin the recordings marked right have. Pure.

/** Loudness is measured over 10 ms. */
const FRAME_S = 0.01;
/** Speech is louder than this share of the word's loudest frame. */
const SPEECH_SHARE = 0.06;
/** A quieter stretch shorter than this is inside the word (a stop like k or t), not after it. */
const GAP_S = 0.15;
/** How far beyond the clip's cut the word may reach. */
const REACH_S = 1;
/**
 * Silence kept before and after the word: the median of 40 recordings learners marked right,
 * measured on 8 December 2026 (60 ms each side; of 60 marked wrong, 28 had speech within 20 ms
 * of an edge, against 4 of the 40 marked right).
 */
export const MARGIN_S = 0.06;

function loudness(samples: Float32Array, rate: number): number[] {
  const n = Math.max(1, Math.round(rate * FRAME_S));
  const out: number[] = [];
  for (let i = 0; i + n <= samples.length; i += n) {
    let sum = 0;
    for (let j = i; j < i + n; j++) sum += samples[j]! * samples[j]!;
    out.push(Math.sqrt(sum / n));
  }
  return out;
}

/**
 * Where to cut the source (a take, or a clip with its neighbours) for the word cut at
 * [start, end] seconds: the speech in that span, extended over pauses shorter than GAP_S up to
 * REACH_S beyond it, plus MARGIN_S each side. The span unchanged when it holds no speech.
 */
export function suggestCut(
  samples: Float32Array,
  rate: number,
  start: number,
  end: number,
): { start: number; end: number } {
  const frames = loudness(samples, rate);
  const at = (t: number) => Math.max(0, Math.min(frames.length - 1, Math.floor(t / FRAME_S)));
  const a = at(start);
  const b = at(end);
  const peak = Math.max(0, ...frames.slice(a, b + 1));
  if (peak === 0) return { start, end };
  const loud = (i: number) => frames[i]! > peak * SPEECH_SHARE;
  const inside = frames.map((_, i) => i).filter((i) => i >= a && i <= b && loud(i));
  if (inside.length === 0) return { start, end };
  const gap = Math.round(GAP_S / FRAME_S);
  const reach = Math.round(REACH_S / FRAME_S);
  let first = inside[0]!;
  let last = inside.at(-1)!;
  // Back from the first speech: on while more speech comes within a short pause.
  for (let i = first - 1; i >= Math.max(0, a - reach) && first - i <= gap; i--)
    if (loud(i)) first = i;
  for (let i = last + 1; i <= Math.min(frames.length - 1, b + reach) && i - last <= gap; i++)
    if (loud(i)) last = i;
  const length = samples.length / rate;
  return {
    start: Math.max(0, first * FRAME_S - MARGIN_S),
    end: Math.min(length, (last + 1) * FRAME_S + MARGIN_S),
  };
}
