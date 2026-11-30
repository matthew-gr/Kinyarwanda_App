import { describe, expect, it } from 'vitest';
import { buildElisionSession, join, OF, type ElisionNoun } from './elision';
import { createSeededRng } from './random';

const NOUNS: ElisionNoun[] = [
  { text: 'inzu', en: 'house', nounClass: '9' },
  { text: 'amazu', en: 'houses', nounClass: '6' },
  { text: 'igitabo', en: 'book', nounClass: '7' },
  { text: 'ibitabo', en: 'books', nounClass: '8' },
  { text: 'urugo', en: 'home, household', nounClass: '11' },
  { text: 'amata', en: 'milk', nounClass: '6' },
];
const OWNERS = [
  { text: 'umwana', en: 'the child’s' },
  { text: 'mama', en: 'mum’s' },
];
const PEOPLE = [{ text: 'mama', en: 'mum' }];

describe('elision (decision 221)', () => {
  it('drops the -a before a vowel, and keeps it before a consonant', () => {
    expect(join('ya', 'umwana')).toBe('y’umwana');
    expect(join('cya', 'Imana')).toBe('cy’Imana');
    expect(join('rya', 'amakara')).toBe('ry’amakara');
    expect(join('ya', 'mama')).toBe('ya mama');
    expect(join('na', 'amata')).toBe('n’amata');
  });

  it('agrees the link word with the owned noun’s class', () => {
    expect(OF['9']).toBe('ya');
    expect(OF['7']).toBe('cya');
    expect(OF['11']).toBe('rwa');
  });

  it('asks "of" and "and" questions with one right answer each', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = buildElisionSession(NOUNS, OWNERS, PEOPLE, createSeededRng(seed));
      expect(s).toHaveLength(10);
      expect(new Set(s.map((q) => q.kind))).toEqual(new Set(['of', 'and']));
      for (const q of s) {
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
      }
      const house = s.find((q) => q.kind === 'of' && q.answer.startsWith('inzu '));
      if (house) expect(['inzu y’umwana', 'inzu ya mama']).toContain(house.answer);
    }
  });
});
