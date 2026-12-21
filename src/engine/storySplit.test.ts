import { describe, expect, it } from 'vitest';
import {
  estimateSplits,
  findPauses,
  sentenceAtShare,
  snapToPauses,
  span,
  validSplits,
} from './storySplit';

describe('where a story splits into sentences', () => {
  it('judges the splits by length', () => {
    expect(estimateSplits(['ab', 'cd', 'efgh'])).toEqual([0.25, 0.5]);
    expect(estimateSplits(['one'])).toEqual([]);
  });
  it('checks splits fit the story', () => {
    expect(validSplits([0.3, 0.6], 3)).toBe(true);
    expect(validSplits([0.6, 0.3], 3)).toBe(false);
    expect(validSplits([0.3], 3)).toBe(false);
    expect(validSplits(null, 3)).toBe(false);
  });
  it('gives each sentence its span, and the sentence at a point', () => {
    expect(span([0.3, 0.6], 0)).toEqual([0, 0.3]);
    expect(span([0.3, 0.6], 2)).toEqual([0.6, 1]);
    expect(sentenceAtShare([0.3, 0.6], 0.1)).toBe(0);
    expect(sentenceAtShare([0.3, 0.6], 0.45)).toBe(1);
    expect(sentenceAtShare([0.3, 0.6], 0.9)).toBe(2);
  });
  it('finds the pauses between the sound, not before or after it', () => {
    const rate = 1000;
    // sound 0–1 s, pause 1–1.4 s, sound 1.4–2 s, pause 2–2.05 s (too short), sound to 3 s.
    const s = new Float32Array(3 * rate);
    for (let i = 0; i < s.length; i++) {
      const t = i / rate;
      if (t < 1 || (t >= 1.4 && t < 2) || t >= 2.05) s[i] = 0.5 * Math.sin(i);
    }
    const pauses = findPauses(s, rate);
    expect(pauses).toHaveLength(1);
    expect(pauses[0]).toBeCloseTo(1.2, 1);
  });
  it('moves splits onto pauses in order, the least way in all', () => {
    expect(snapToPauses([0.3, 0.6], [3.2, 6.5], 10)).toEqual([0.32, 0.65]);
    // Far off still goes to its pause: by length can be far from where the voice pauses.
    const far = snapToPauses([0.17, 0.85], [3.1, 6.9], 10);
    expect(far[0]).toBeCloseTo(0.31);
    expect(far[1]).toBeCloseTo(0.69);
    // More pauses than splits: the nearest in order.
    expect(snapToPauses([0.3, 0.6], [1, 3.1, 5, 6.2, 9], 10)).toEqual([0.31, 0.62]);
    // Fewer: the pause goes to the split it fits; the other stays.
    expect(snapToPauses([0.3, 0.6], [5.8], 10)).toEqual([0.3, 0.58]);
    expect(snapToPauses([0.3, 0.6], [], 10)).toEqual([0.3, 0.6]);
    // Never two splits on pauses close together (decision 303): the second stays.
    expect(snapToPauses([0.3, 0.6], [3.1, 3.4], 10)).toEqual([0.31, 0.6]);
    // Of many pauses near each other, each split takes one far enough from the last.
    const near = snapToPauses([0.5, 0.75, 0.9], [8.6, 8.7, 8.8, 8.9, 9.0], 10);
    for (let i = 1; i < near.length; i++) expect(near[i]! - near[i - 1]!).toBeGreaterThan(0.05);
  });
});
