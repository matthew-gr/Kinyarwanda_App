import { describe, expect, it } from 'vitest';
import { sameSentence } from './typeExample';

describe('typing the example after a miss (decision 252)', () => {
  it('ignores capitals, punctuation, accents and spaces', () => {
    expect(sameSentence('igiti kirapfa nta mazi', 'Igiti kirapfa nta mazi.')).toBe(true);
    expect(sameSentence('  Nywa  nibura amazi!', 'Nywa nibura amazi.')).toBe(true);
    expect(sameSentence('Ndi i Kigali', 'Ndi i Kigali.')).toBe(true);
    expect(sameSentence('Nywa amazi', 'Nywa nibura amazi.')).toBe(false);
    expect(sameSentence('', '')).toBe(false);
  });
});
