import { describe, expect, it } from 'vitest';
import { estimate, groups, LETTERS_PER_CALL } from './myWordVoice';

const words = (n: number, text = 'amazi') => Array.from({ length: n }, () => ({ text, rw: text }));

describe('own words from the course’s voice (decision 307)', () => {
  it('sends up to 15 words a call', () => {
    expect(groups(words(40)).map((g) => g.length)).toEqual([15, 15, 10]);
  });

  it('sends fewer long phrases a call, but never fewer than five', () => {
    const phrase = 'Ndashaka kujya ku isoko kugura imboga n’imbuto nziza cyane'; // 49 letters
    const g = groups(words(12, phrase));
    expect(g[0]!.length).toBeGreaterThanOrEqual(5);
    for (const c of g)
      expect(
        c.reduce((n, x) => n + x.text.replace(/[^\p{L}]/gu, '').length, 0),
      ).toBeLessThanOrEqual(LETTERS_PER_CALL);
  });

  it('estimates a third more requests than batches, at $0.12 each', () => {
    // 213 short words: 15 batches, about 21 requests.
    expect(estimate(words(213))).toEqual({ requests: 21, dollars: 2.52 });
    expect(estimate([])).toEqual({ requests: 0, dollars: 0 });
  });
});
