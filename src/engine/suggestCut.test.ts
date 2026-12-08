import { describe, expect, it } from 'vitest';
import { MARGIN_S, suggestCut } from './suggestCut';

const RATE = 8000;
/** Silence with tones (speech) at the given seconds. */
function take(length: number, ...speech: [number, number][]): Float32Array {
  const s = new Float32Array(Math.round(length * RATE));
  for (const [a, b] of speech)
    for (let i = Math.round(a * RATE); i < Math.round(b * RATE); i++)
      s[i] = 0.5 * Math.sin((2 * Math.PI * 200 * i) / RATE);
  return s;
}

describe('a suggested cut (decision 262)', () => {
  it('takes back a start that was cut off, with the margin of recordings marked right', () => {
    // The word runs 1.0 to 1.6 s; the clip was cut at 1.2 to 1.7.
    const c = suggestCut(take(3, [1, 1.6]), RATE, 1.2, 1.7);
    expect(c.start).toBeCloseTo(1 - MARGIN_S, 1);
    expect(c.end).toBeCloseTo(1.6 + MARGIN_S, 1);
  });

  it('follows a short pause inside the word, not a long one to the next word', () => {
    // A stop of 0.1 s inside the word, then the next word after 0.5 s of silence.
    const c = suggestCut(take(4, [1, 1.3], [1.4, 1.7], [2.2, 2.8]), RATE, 1.05, 1.35);
    expect(c.end).toBeCloseTo(1.7 + MARGIN_S, 1);
    expect(c.end).toBeLessThan(2.2);
  });

  it('leaves a span without speech as it was', () => {
    expect(suggestCut(take(2), RATE, 0.5, 1)).toEqual({ start: 0.5, end: 1 });
  });
});
