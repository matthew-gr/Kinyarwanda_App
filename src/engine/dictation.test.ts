import { describe, expect, it } from 'vitest';
import { freshPart, lineWords, matchedWords, MAX_TRIES, normWord, tryPart } from './dictation';

describe('typing a story line (decision 261)', () => {
  it('compares words without capitals, accents or punctuation', () => {
    expect(normWord('Mwiriwe,')).toBe('mwiriwe');
    expect(normWord('n’inyota.')).toBe("n'inyota");
    expect(lineWords('Ni meza , murakoze!').map((w) => w.norm)).toEqual(['ni', 'meza', 'murakoze']);
  });

  it('locks the words typed right, in order, even with a word missing or extra', () => {
    const t = ['umwana', 'arakina', 'mu', 'rugo'];
    expect(matchedWords(t, [0, 1, 2, 3], 'umwana akina mu rugo')).toEqual([0, 2, 3]);
    expect(matchedWords(t, [0, 1, 2, 3], 'umwana arakina cyane mu rugo')).toEqual([0, 1, 2, 3]);
    // Only the open words count on a retry.
    expect(matchedWords(t, [1], 'arakina')).toEqual([1]);
    expect(matchedWords(t, [1], 'rugo')).toEqual([]);
  });

  it('asks only for the rest after a try, and shows the line after three', () => {
    const line = 'Umwana arakina mu rugo.';
    let p = tryPart(freshPart(), line, 'umwana akina mu rugo');
    expect(p).toEqual({ locked: [0, 2, 3], tries: 1, done: false, revealed: false });
    p = tryPart(p, line, 'arakina');
    expect(p).toEqual({ locked: [0, 1, 2, 3], tries: 2, done: true, revealed: false });
    let q = freshPart();
    for (let i = 0; i < MAX_TRIES; i++) q = tryPart(q, line, 'oya');
    expect(q).toMatchObject({ done: true, revealed: true, tries: 3 });
    // An empty try isn't counted.
    expect(tryPart(freshPart(), line, '  ')).toEqual(freshPart());
  });
});
