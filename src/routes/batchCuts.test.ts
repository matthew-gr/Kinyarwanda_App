import { describe, expect, it } from 'vitest';
import { MIN_CLIP, pushCuts } from './batchCuts';

const w = (start: number, end: number, fromTake = true) => ({ start, end, fromTake });

describe('moving cuts in a batch (decision 306)', () => {
  const words = [w(0.2, 0.8), w(1.0, 1.6), w(2.0, 2.5)];

  it('the next start is glued to an end moved, keeping the gap (decision 317)', () => {
    const out = pushCuts(words, 0, 'end', 0.9, 3);
    expect(out[0]!.end).toBe(0.9);
    expect(out[1]!.start).toBeCloseTo(1.1);
    expect(pushCuts(words, 1, 'start', 0.9, 3)[0]!.end).toBeCloseTo(0.7);
  });

  it('a neighbour marked right doesn’t move, and stops the cut', () => {
    const locked = (k: number) => k === 1;
    const out = pushCuts(words, 0, 'end', 1.3, 3, locked);
    expect(out[0]!.end).toBe(1.0);
    expect(out[1]).toEqual(words[1]);
    expect(pushCuts(words, 2, 'start', 1.0, 3, locked)[2]!.start).toBe(1.6);
  });

  it('an end moved past the next start takes it along: one cut fixes both', () => {
    const out = pushCuts(words, 0, 'end', 1.2, 3);
    expect(out[0]!.end).toBe(1.2);
    expect(out[1]!.start).toBeCloseTo(1.4);
  });

  it('a start before the last end pulls it back', () => {
    const out = pushCuts(words, 2, 'start', 1.4, 3);
    expect(out[2]!.start).toBe(1.4);
    // Moved by as much (0.6 s earlier), but keeping that word MIN_CLIP long.
    expect(out[1]!.end).toBeCloseTo(1.0 + MIN_CLIP);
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
