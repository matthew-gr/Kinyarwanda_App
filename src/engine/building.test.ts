import { describe, expect, it } from 'vitest';
import {
  cutMarks,
  typedCuts,
  buildSession,
  cutsOf,
  letterChanges,
  rightCuts,
  rightJoin,
  type JoinQuestion,
  type SplitQuestion,
} from './building';
import { createSeededRng } from './random';

const split = (id: string, ...texts: string[]): SplitQuestion => ({
  kind: 'split',
  id,
  word: texts.join(''),
  en: id,
  pieces: texts.map((text) => ({ text, meaning: '' })),
});
const join = (id: string, word: string, ...texts: string[]): JoinQuestion => ({
  kind: 'join',
  id,
  word,
  en: id,
  pieces: texts.map((text) => ({ text, meaning: '' })),
});

describe('Word Building (decision 255)', () => {
  it('grades a split by where the pieces meet, and a word of one piece by no cut', () => {
    const q = split('person', 'umu', 'ntu');
    expect(cutsOf(q)).toEqual([3]);
    expect(rightCuts(q, [3])).toBe(true);
    expect(rightCuts(q, [2])).toBe(false);
    expect(rightCuts(q, [])).toBe(false);
    const verb = split('they cry', 'ba', 'ra', 'rir', 'a');
    expect(rightCuts(verb, [7, 2, 4])).toBe(true);
    expect(rightCuts(split('yes', 'yego'), [])).toBe(true);
  });

  it('grades a join by the stored word, ignoring capitals and spaces around it', () => {
    const q = join('I play', 'ndakina', 'n', 'ra', 'kin', 'a');
    expect(rightJoin(q, ' Ndakina ')).toBe(true);
    expect(rightJoin(q, 'nrakina')).toBe(false);
  });

  it('names the sound change where the pieces meet', () => {
    expect(letterChanges(['n', 'ra', 'kin', 'a'], 'ndakina')[0]).toMatch(/^n before r becomes nd/);
    expect(letterChanges(['ra', 'iruka'], 'riruka')[0]).toMatch(/vowel before another vowel drops/);
    expect(letterChanges(['a', 'ka', 'kin', 'a'], 'agakina')[0]).toMatch(
      /^Dahl's law: ka becomes ga/,
    );
    expect(letterChanges(['tu', 'kin', 'e'], 'dukine')[0]).toMatch(/tu becomes du/);
    expect(letterChanges(['n', 'bon', 'e'], 'mbone')[0]).toMatch(
      /^n before b, f, h or p becomes m/,
    );
    expect(letterChanges(['a', 'a', 'kin', 'nye'], 'yakinnye')[0]).toMatch(/^a \(he or she\)/);
    expect(letterChanges(['ba', 'ra', 'rir', 'a'], 'bararira')).toEqual([]);
  });

  it('splits learned words before Verb Builder forms', () => {
    const verbs = Array.from({ length: 50 }, (_, i) => ({
      ...split(`v${i}`, 'ba', `r${i}`),
      fromVerbs: true,
    }));
    for (let seed = 1; seed < 10; seed++) {
      const s = buildSession([split('w', 'umu', 'ntu'), ...verbs], [], createSeededRng(seed));
      expect(s.map((q) => q.id)).toContain('w');
    }
  });

  it('takes split and join questions in turns, with at most two words of one piece', () => {
    const splits = [
      split('a', 'yego'),
      split('b', 'oya'),
      split('c', 'ariko'),
      ...Array.from({ length: 8 }, (_, i) => split(`s${i}`, 'umu', `nt${i}`)),
    ];
    const joins = Array.from({ length: 8 }, (_, i) => join(`j${i}`, `w${i}`, 'w', `${i}`));
    for (let seed = 1; seed < 20; seed++) {
      const s = buildSession(splits, joins, createSeededRng(seed));
      expect(s).toHaveLength(10);
      expect(s.map((q) => q.kind)).toEqual(
        Array.from({ length: 10 }, (_, i) => (i % 2 ? 'join' : 'split')),
      );
      expect(s.filter((q) => q.pieces.length === 1).length).toBeLessThanOrEqual(2);
      expect(new Set(s.map((q) => q.id)).size).toBe(10);
    }
  });
});

describe('typing a split (decision 305)', () => {
  const pieces = [{ text: 'a' }, { text: 'ra' }, { text: 'tek' }, { text: 'er' }, { text: 'a' }];

  it('reads the hyphens as cuts, or null for other letters', () => {
    expect(typedCuts('aratekera', 'a-ra-tek-er-a')).toEqual([1, 3, 6, 8]);
    expect(typedCuts('aratekera', ' A-ra-tekera ')).toEqual([1, 3]);
    expect(typedCuts('aratekera', 'a-ra-tek-ra')).toBeNull();
    // A hyphen at the start or doubled is no cut.
    expect(typedCuts('umuntu', '-umu--ntu')).toEqual([3]);
  });

  it('marks each hyphen and counts the missing cuts', () => {
    const marks = cutMarks(pieces, [1, 3, 7]);
    expect(marks.map((m) => m.right)).toEqual([true, true, false]);
    expect(marks.missing).toBe(2);
    expect(cutMarks(pieces, [1, 3, 6, 8]).missing).toBe(0);
  });
});
