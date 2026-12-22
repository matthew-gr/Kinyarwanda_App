import { describe, expect, it } from 'vitest';
import { MIN_CLIP, pushCuts } from './batchCuts';

const w = (start: number, end: number, fromTake = true) => ({ start, end, fromTake });

describe('moving cuts in a batch (decision 306)', () => {
  const words = [w(0.2, 0.8), w(1.0, 1.6), w(2.0, 2.5)];

  it('moves one edge within its gap', () => {
    expect(pushCuts(words, 0, 'end', 0.9, 3)[0]!.end).toBe(0.9);
    expect(pushCuts(words, 0, 'end', 0.9, 3)[1]!.start).toBe(1.0);
  });

  it('an end past the next start pushes it along: one cut fixes both', () => {
    const out = pushCuts(words, 0, 'end', 1.2, 3);
    expect(out[0]!.end).toBe(1.2);
    expect(out[1]!.start).toBe(1.2);
  });

  it('a start before the last end pulls it back', () => {
    const out = pushCuts(words, 2, 'start', 1.4, 3);
    expect(out[2]!.start).toBe(1.4);
    expect(out[1]!.end).toBe(1.4);
  });

  it('keeps every word at least MIN_CLIP long, and inside the take', () => {
    const out = pushCuts(words, 0, 'end', 2.0, 3);
    expect(out[0]!.end).toBeCloseTo(1.6 - MIN_CLIP);
    expect(pushCuts(words, 2, 'end', 9, 3)[2]!.end).toBe(3);
    expect(pushCuts(words, 0, 'start', -1, 3)[0]!.start).toBe(0);
  });

  it('words re-recorded since neither move nor block', () => {
    const gone = [w(0.2, 0.8), w(0.9, 1.6, false), w(2.0, 2.5)];
    const out = pushCuts(gone, 0, 'end', 1.5, 3);
    expect(out[0]!.end).toBe(1.5);
    expect(out[1]).toEqual(gone[1]);
  });
});
