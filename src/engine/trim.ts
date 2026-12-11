// Cutting a recording (decision 228; learner feedback of 30 November: "a place to fix broken
// audio clips, with an editor to cut them at the right places"). Pure functions on samples:
// no React, no audio APIs.

/** The loudest sample in each of `buckets` equal slices, 0 to 1, for drawing the waveform. */
export function peaks(samples: Float32Array, buckets: number): number[] {
  const out: number[] = [];
  const size = samples.length / buckets;
  for (let b = 0; b < buckets; b++) {
    let max = 0;
    const end = Math.min(samples.length, Math.floor((b + 1) * size));
    for (let i = Math.floor(b * size); i < end; i++) max = Math.max(max, Math.abs(samples[i]!));
    out.push(Math.min(1, max));
  }
  return out;
}

/** A sound this quiet, against the loudest, counts as silence when trimming. */
const SILENCE = 0.04;
/** Kept before and after the sound when trimming silence, so no syllable is clipped. */
const MARGIN_S = 0.08;

/** Where the sound starts and ends, in seconds, with a small margin: for "Trim silence". */
export function soundBounds(samples: Float32Array, rate: number): { start: number; end: number } {
  const loudest = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  const length = samples.length / rate;
  if (loudest === 0) return { start: 0, end: length };
  const floor = loudest * SILENCE;
  let first = samples.findIndex((s) => Math.abs(s) > floor);
  let last = samples.length - 1;
  while (last > 0 && Math.abs(samples[last]!) <= floor) last--;
  if (first < 0) first = 0;
  return {
    start: Math.max(0, first / rate - MARGIN_S),
    end: Math.min(length, (last + 1) / rate + MARGIN_S),
  };
}

/** Fade in and out over this long, so a cut doesn't click. */
const FADE_S = 0.01;

/** The part from `start` to `end` seconds, as 16-bit mono PCM with short fades at the cuts. */
export function cut(samples: Float32Array, rate: number, start: number, end: number): Int16Array {
  const from = Math.max(0, Math.floor(start * rate));
  const to = Math.min(samples.length, Math.ceil(end * rate));
  const n = Math.max(0, to - from);
  const fade = Math.min(Math.floor(FADE_S * rate), Math.floor(n / 2));
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const gain = fade > 0 ? Math.min(1, i / fade, (n - 1 - i) / fade) : 1;
    const v = Math.max(-1, Math.min(1, samples[from + i]! * gain));
    out[i] = Math.round(v * 0x7fff);
  }
  return out;
}

/**
 * The part from start to end with a piece from its middle taken out (learner feedback: some
 * clips have a stray word inside), each side faded at the join so it doesn't click.
 */
export function cutOut(
  samples: Float32Array,
  rate: number,
  start: number,
  end: number,
  gap: { start: number; end: number } | null,
): Int16Array {
  if (!gap || gap.start <= start || gap.end >= end || gap.end <= gap.start)
    return cut(samples, rate, start, end);
  const a = cut(samples, rate, start, gap.start);
  const b = cut(samples, rate, gap.end, end);
  const out = new Int16Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}

/** A WAV file of 16-bit mono PCM. */
export function wav(pcm: Int16Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length * 2);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i]!, true);
  return out;
}
