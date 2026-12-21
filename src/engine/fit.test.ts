import { describe, expect, it } from 'vitest';
import { agreeing, fitCuts } from '../../supabase/functions/_shared/fit';
import type { Pcm } from '../../supabase/functions/_shared/split';

const RATE = 16000;

/** Tones (words) and silences, in milliseconds: [tone, gap, tone, …]. */
function recording(parts: number[], lead = 200): Pcm {
  const ms = (n: number) => Math.round((RATE * n) / 1000);
  const total = ms(lead) + parts.reduce((n, p) => n + ms(p), 0) + ms(lead);
  const samples = new Int16Array(total);
  let at = ms(lead);
  parts.forEach((p, i) => {
    if (i % 2 === 0) {
      for (let j = 0; j < ms(p); j++) samples[at + j] = Math.round(8000 * Math.sin(j / 4));
    }
    at += ms(p);
  });
  return { rate: RATE, samples };
}

describe('fitting cuts to the expected word lengths', () => {
  it('cuts where the lengths fit, even when a break inside a word is as long as a pause', () => {
    // Words of 4, 8 and 4 letters; the long one has an 80 ms break, like the pauses between.
    const fit = fitCuts(recording([300, 80, 280, 80, 280, 80, 300]), [4, 8, 4], 0);
    expect('reason' in fit).toBe(false);
    if ('reason' in fit) return;
    // Where each clip sits in the take, in seconds (decision 247): in order, inside the take.
    expect(fit.spans).toHaveLength(3);
    expect(fit.spans[0]![0]).toBeCloseTo(0.2, 1);
    for (let i = 1; i < 3; i++) expect(fit.spans[i]![0]).toBeGreaterThan(fit.spans[i - 1]![1]);
    // In 10 ms frames from the start of speech: 300 | 80 | 280 80 280 | 80 | 300.
    expect(fit.bounds.map(([a, b]) => (b - a) * 10)).toEqual([300, 640, 300]);
    expect(fit.doubtful).toEqual([]);
  });

  it('keeps a fading last vowel and a soft first one, short of the neighbour', () => {
    // Three words, each with a soft 100 ms start and a 120 ms fading end, 250 ms apart. The soft
    // parts fall under the quiet threshold, so the cuts are placed without them (decision 301).
    const ms = (n: number) => Math.round((RATE * n) / 1000);
    const samples = new Int16Array(ms(2400));
    const word = (at: number) => {
      for (let j = 0; j < ms(100); j++) samples[ms(at) + j] = Math.round(300 * Math.sin(j / 4));
      for (let j = 0; j < ms(300); j++)
        samples[ms(at + 100) + j] = Math.round(8000 * Math.sin(j / 4));
      for (let j = 0; j < ms(120); j++)
        samples[ms(at + 400) + j] = Math.round(300 * Math.sin(j / 4));
    };
    for (const at of [100, 870, 1640]) word(at);
    const fit = fitCuts({ rate: RATE, samples }, [4, 4, 4], 0);
    if ('reason' in fit) throw new Error(fit.reason);
    // The middle word runs 870 ms to 1390 ms with its soft parts.
    expect(fit.spans[1]![0]).toBeCloseTo(0.87, 1);
    expect(fit.spans[1]![1]).toBeGreaterThanOrEqual(1.38);
    // Never past the middle of the pause beside it.
    expect(fit.spans[0]![1]).toBeLessThanOrEqual(fit.spans[1]![0]);
    expect(fit.spans[1]![1]).toBeLessThanOrEqual(fit.spans[2]![0]);
  });

  it('flags a clip far from its expected length', () => {
    const fit = fitCuts(recording([300, 100, 300, 100, 1500]), [4, 4, 4], 0);
    if ('reason' in fit) throw new Error(fit.reason);
    expect(fit.doubtful).toContain(2);
  });

  it('gives up when there are fewer pauses than words', () => {
    expect('reason' in fitCuts(recording([400, 100, 400]), [4, 4, 4])).toBe(true);
  });
});

describe('checking two takes against each other', () => {
  const fit = (ratios: number[], doubtful: number[] = []) => ({
    bounds: [],
    clips: [],
    spans: [],
    ratios,
    doubtful,
  });

  it('keeps the items whose clips are about as long in both takes', () => {
    // The second take says the items in reverse: its k-th clip is item 2 - k.
    const first = fit([1, 1.1, 0.9]);
    const second = fit([0.92, 1.6, 1]);
    expect(agreeing(first, second, [2, 1, 0])).toEqual([0, 2]);
  });

  it('drops an item either take doubts', () => {
    expect(agreeing(fit([1, 1, 1], [1]), fit([1, 1, 1]), [0, 1, 2])).toEqual([0, 2]);
    expect(agreeing(fit([1, 1, 1]), fit([1, 1, 1], [0]), [2, 1, 0])).toEqual([0, 1]);
  });
});
