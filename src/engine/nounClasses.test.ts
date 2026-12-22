import { describe, expect, it } from 'vitest';
import {
  buildClassSession,
  classOf,
  COUNT,
  misleads,
  MY,
  prefixLabel,
  typedRight,
  type ClassQuestion,
  type ClassNoun,
} from './nounClasses';
import { createSeededRng } from './random';

const noun = (
  base: string,
  en: string,
  nounClass: string,
  plural: string | null,
  pluralEn: string | null = null,
): ClassNoun => ({ itemId: base, base, en, nounClass, plural, pluralEn });

const NOUNS = [
  noun('igitabo', 'book', '7/8', 'ibitabo', 'books'),
  noun('umuntu', 'person', '1/2', 'abantu', 'people'),
  noun('umusozi', 'hill', '3/4', 'imisozi', 'hills'),
  noun('ijambo', 'word', '5/6', 'amagambo', 'words'),
  noun('inka', 'cow', '9/10', 'inka', 'cows'),
  noun('urugo', 'home', '11/10', 'ingo', 'homes'),
  noun('akazi', 'work', '12', null),
  noun('ubuntu', 'kindness', '14', null),
  noun('isoni', 'shyness', '10', null),
];

describe('Noun Classes (decisions 212 and 246)', () => {
  it('asks about different nouns: agreement, counting, building, and plural or singular', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 20; seed++) {
      const s = buildClassSession(NOUNS, createSeededRng(seed));
      expect(s.length).toBeGreaterThanOrEqual(8);
      expect(new Set(s.map((q) => q.noun.itemId)).size).toBe(s.length);
      for (const q of s) {
        kinds.add(q.kind);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
      }
    }
    expect(kinds).toEqual(new Set(['agree', 'number', 'build', 'plural', 'singular']));
  });

  it('asks for "my" by the class of the noun used, not by its prefix', () => {
    for (let seed = 1; seed < 40; seed++)
      for (const q of buildClassSession(NOUNS, createSeededRng(seed))) {
        if (q.kind !== 'agree') continue;
        if (q.full.startsWith('igitabo ')) expect(q.answer).toBe('cyanjye');
        if (q.full.startsWith('ibitabo ')) expect(q.answer).toBe('byanjye');
        if (q.full.startsWith('ingo ')) expect(q.answer).toBe('zanjye');
        if (q.full.startsWith('urugo ')) expect(q.answer).toBe('rwanjye');
        expect(q.prompt.startsWith('my ')).toBe(true);
      }
    expect(MY['7']).toBe('cyanjye');
  });

  it('counts by the plural’s class', () => {
    let seen = 0;
    for (let seed = 1; seed < 40; seed++)
      for (const q of buildClassSession(NOUNS, createSeededRng(seed))) {
        if (q.kind !== 'number') continue;
        seen++;
        const n = ['two', 'three', 'four', 'five'].indexOf(q.prompt.split(' ')[0]!);
        if (q.noun.base === 'ijambo') expect(q.answer).toBe(COUNT['6']![n]);
        if (q.noun.base === 'inka') expect(q.answer).toBe(COUNT['10']![n]);
        if (q.noun.base === 'igitabo') expect(q.full).toBe(`ibitabo ${COUNT['8']![n]}`);
      }
    expect(seen).toBeGreaterThan(5);
  });

  it('builds a word from its English: the prefix on the stem', () => {
    let seen = 0;
    for (let seed = 1; seed < 40; seed++)
      for (const q of buildClassSession(NOUNS, createSeededRng(seed))) {
        if (q.kind !== 'build') continue;
        seen++;
        expect(q.options.every((o) => o.endsWith('-'))).toBe(true);
        expect(q.answer.slice(0, -1) + q.shown.slice(3)).toBe(q.full);
        expect(q.prompt.startsWith('the ')).toBe(true);
      }
    expect(seen).toBeGreaterThan(5);
  });

  it('asks about nouns whose prefix misleads more often', () => {
    expect(misleads(NOUNS[4]!)).toBe(true); // inka, 9/10
    expect(misleads(NOUNS[5]!)).toBe(true); // urugo, 11/10
    expect(misleads(NOUNS[3]!)).toBe(true); // ijambo, 5/6
    expect(misleads(NOUNS[0]!)).toBe(false); // igitabo, 7/8
    let first = 0;
    for (let seed = 1; seed < 200; seed++) {
      const s = buildClassSession(NOUNS, createSeededRng(seed), 1);
      if (misleads(s[0]!.noun)) first++;
    }
    // 5 of 9 nouns mislead; with two tickets each, they come first about 10 times in 14.
    expect(first).toBeGreaterThan(110);
  });

  it('makes wrong plurals and singulars from other classes’ prefixes on the same stem', () => {
    let seen = 0;
    for (let seed = 1; seed < 40; seed++) {
      for (const q of buildClassSession(NOUNS, createSeededRng(seed))) {
        if (q.kind !== 'plural' && q.kind !== 'singular') continue;
        seen++;
        expect(q.options.every((o) => o.endsWith(q.answerShape.stem))).toBe(true);
        expect(q.options).not.toContain(q.shown);
        if (q.noun.base === 'igitabo' && q.kind === 'plural') expect(q.answer).toBe('ibitabo');
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('never offers a second class with the same prefix, in the old class question', () => {
    for (let seed = 1; seed < 40; seed++) {
      const rng = createSeededRng(seed);
      const umuntu = classOf(NOUNS[1]!, rng);
      if (umuntu?.kind === 'class') expect(umuntu.options).not.toContain('3');
    }
  });

  it('labels a class by its prefixes', () => {
    expect(prefixLabel('7')).toBe('iki-, igi-, icy-');
    expect(prefixLabel('9')).toBe('in-, im-, i-');
  });
});

describe('typed answers (decision 311)', () => {
  const noun: ClassNoun = {
    itemId: 'inyana',
    base: 'inyana',
    en: 'calf',
    nounClass: '9/10',
    plural: 'inyana',
    pluralEn: 'calves',
  };
  const agree: ClassQuestion = {
    kind: 'agree',
    noun,
    prompt: 'my calf',
    shown: 'inyana ___',
    options: [],
    answer: 'yanjye',
    full: 'inyana yanjye',
    shape: { parts: [], stem: 'nyana', nounClass: '9', colour: null },
  };
  it('takes the missing word or the whole answer, without minding case or spaces', () => {
    expect(typedRight(agree, 'Yanjye')).toBe(true);
    expect(typedRight(agree, 'inyana  yanjye')).toBe(true);
    expect(typedRight(agree, 'zanjye')).toBe(false);
    expect(typedRight(agree, '')).toBe(false);
  });
  it('takes a prefix with or without its hyphen', () => {
    const build = { ...agree, kind: 'build' as const, answer: 'ibi-', full: 'ibitabo' };
    expect(typedRight(build, 'ibi')).toBe(true);
    expect(typedRight(build, 'ibi-')).toBe(true);
    expect(typedRight(build, 'ibitabo')).toBe(true);
    expect(typedRight(build, 'ama')).toBe(false);
  });
});
