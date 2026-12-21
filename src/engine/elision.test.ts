import { describe, expect, it } from 'vitest';
import { afterLocative, buildElisionSession, join, OF, RULES, type ElisionNoun } from './elision';
import { createSeededRng } from './random';

const NOUNS: ElisionNoun[] = [
  { text: 'inzu', en: 'house', nounClass: '9' },
  { text: 'amazu', en: 'houses', nounClass: '6' },
  { text: 'igitabo', en: 'book', nounClass: '7' },
  { text: 'ibitabo', en: 'books', nounClass: '8' },
  { text: 'urugo', en: 'home, household', nounClass: '11' },
  { text: 'amata', en: 'milk', nounClass: '6' },
  { text: 'isakoshi', en: 'bag', nounClass: '9', unsureAfterLocative: true },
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
      // With "like", "in", verbs and set phrases too since decision 294.
      expect(s.map((q) => q.kind)).toEqual(expect.arrayContaining(['of', 'and']));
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

describe('when a vowel disappears (decision 294)', () => {
  const nouns: ElisionNoun[] = [
    ...NOUNS,
    { text: 'ishuri', en: 'school', nounClass: '5' },
    { text: 'igitondo', en: 'morning', nounClass: '7' },
    { text: 'ameza', en: 'table', nounClass: '6' },
  ];

  it('drops a noun’s first vowel after mu and ku, but not a class 5 noun’s', () => {
    expect(afterLocative({ text: 'igitondo', en: '', nounClass: '7' })).toBe('gitondo');
    expect(afterLocative({ text: 'inzu', en: '', nounClass: '9' })).toBe('nzu');
    expect(afterLocative({ text: 'ishuri', en: '', nounClass: '5' })).toBe('ishuri');
    expect(join('nka', 'umwana')).toBe('nk’umwana');
  });

  it('asks every kind, each with one right answer that follows its rule', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      const s = buildElisionSession(nouns, OWNERS, PEOPLE, createSeededRng(seed));
      expect(s).toHaveLength(10);
      for (const q of s) {
        kinds.add(q.kind);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        if (q.kind === 'in') {
          expect(q.answer).toMatch(/^(mu|ku) /);
          if (q.answer.endsWith('shuri')) expect(q.answer).toMatch(/ ishuri$/);
          expect(q.answer).not.toMatch(/ (igitondo|ameza)$/);
        }
        if (q.kind === 'verb') expect(q.answer).toMatch(/^Nda\w+a [aeiou]/);
        // Kept out until a speaker checks it (decision 301).
        if (q.kind === 'in') expect(q.answer).not.toMatch(/sakoshi$/);
        if (q.kind === 'ni') {
          expect(q.answer).toMatch(/^Ni [aeiou]/);
          expect(q.options.some((o) => o.startsWith('N’'))).toBe(true);
        }
      }
    }
    expect(kinds).toEqual(new Set(['of', 'and', 'like', 'in', 'ni', 'verb', 'keep']));
  });

  it('has a rule, with examples, for every kind', () => {
    expect(new Set(RULES.map((r) => r.kind))).toEqual(
      new Set(['of', 'and', 'like', 'in', 'ni', 'verb', 'keep']),
    );
    for (const r of RULES) expect(r.examples.length).toBeGreaterThan(0);
  });
});
