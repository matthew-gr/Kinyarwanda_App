// Noun Classes (decision 212; learner feedback: a noun-class exercise). Pure functions: no
// React, no storage, no clock.
//
// Questions about the learner's own nouns (decision 246; learner feedback of 1 December: picking
// the class by its prefix was too easy). Each needs the class, not just the prefix seen:
//   - agreement: "my book", igitabo ___: cyanjye, not byanjye, ryanjye or yanjye;
//   - number: "three books", ibitabo ___: bitatu, not atatu, itatu or batatu;
//   - building: from the English and the stem, the prefix: "the books" → ___tabo: ibi-;
//   - the plural or singular from four, where the wrong ones put other classes' prefixes on the
//     same stem (igitabo: ibitabo, not imitabo, amatabo or abatabo).
// Nouns whose prefix misleads (classes 9 and 10, 11, 5 with its plural in 6, 14, and those with
// no prefix) come twice as often.

import { PREFIXES, wordShape, type WordShape } from './morphology';
import { pickOne, shuffle, type Rng } from './random';

export interface ClassNoun {
  itemId: string;
  base: string;
  en: string;
  nounClass: string;
  /** The plural form, when it is a different word. */
  plural: string | null;
  /** The plural's English: "books". */
  pluralEn?: string | null;
}

export type ClassQuestion =
  | {
      kind: 'class';
      noun: ClassNoun;
      shape: WordShape;
      /** Class numbers, such as "7". */
      options: string[];
      answer: string;
    }
  | {
      kind: 'plural' | 'singular';
      noun: ClassNoun;
      /** The form shown. */
      shown: string;
      shownShape: WordShape;
      /** Forms to choose from. */
      options: string[];
      answer: string;
      answerShape: WordShape;
    }
  | {
      /** Agreement ("my"), a number, or the prefix built from the English (decision 246). */
      kind: 'agree' | 'number' | 'build';
      noun: ClassNoun;
      /** What to say, in English: "my book", "three books", "the books". */
      prompt: string;
      /** The Kinyarwanda with a gap: "igitabo ___", "___tabo". */
      shown: string;
      options: string[];
      answer: string;
      /** The whole answer: "igitabo cyanjye", "ibitabo". */
      full: string;
      /** The noun as used, in its pieces. */
      shape: WordShape;
    };

export const SESSION_QUESTIONS = 10;
/** Learned nouns the drill needs before it opens. */
export const MIN_NOUNS = 8;

/** Classes with a prefix to ask about, in number order. */
const CLASSES = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  '16',
];
const PLURAL_CLASSES = ['2', '4', '6', '8', '10', '13'];
const SINGULAR_CLASSES = ['1', '3', '5', '7', '9', '11', '12', '14', '15'];

/** A class's prefixes as a label: "iki-, igi-, icy-". */
export const prefixLabel = (cls: string) =>
  (PREFIXES[cls] ?? [])
    .filter((p) => p.length > 1 || cls === '5' || cls === '9' || cls === '10')
    .slice(0, 3)
    .map((p) => `${p}-`)
    .join(', ');

const shapeOf = (text: string, n: ClassNoun, number: 'singular' | 'plural' | null) =>
  wordShape({ text, base: n.base, wordType: 'noun', nounClass: n.nounClass, number });

const isVowel = (c: string | undefined) => c !== undefined && 'aeiou'.includes(c);

/** The stem with one of the class's prefixes that fits its first letter. */
function withPrefix(cls: string, stem: string): string | null {
  const vowel = isVowel(stem[0]);
  const fit = (PREFIXES[cls] ?? []).find((p) => {
    if (p.length < 2 || p === 'mu' || p === 'mw' || p === 'ba') return false;
    // Class 9 and 10's nasal: im- before b, p, f, v, m; in- before d, t, z, s, g, k, j, c.
    if (p === 'im') return /^[bpfvm]/.test(stem);
    if (p === 'in') return /^[dtzsgkjc]/.test(stem);
    return isVowel(p.at(-1)) !== vowel;
  });
  return fit ? fit + stem : null;
}

/** Whether a class has this prefix too: offering it would make a second right answer. */
const sharesPrefix = (cls: string, prefix: string) => (PREFIXES[cls] ?? []).includes(prefix);

function classQuestion(n: ClassNoun, rng: Rng): ClassQuestion | null {
  const shape = shapeOf(n.base, n, 'singular');
  if (!shape?.nounClass || !shape.parts.some((p) => p.role === 'prefix')) return null;
  const answer = shape.nounClass;
  const prefix = shape.parts.find((p) => p.role === 'prefix')!.text.toLowerCase();
  // umu- is class 1 and 3, in- is 9 and 10, i- is 5, 9 and 10: none of those is offered beside it.
  const others = CLASSES.filter((c) => c !== answer && !sharesPrefix(c, prefix));
  if (others.length < 3) return null;
  return {
    kind: 'class',
    noun: n,
    shape,
    answer,
    options: shuffle([answer, ...shuffle(others, rng).slice(0, 3)], rng),
  };
}

function formQuestion(n: ClassNoun, kind: 'plural' | 'singular', rng: Rng): ClassQuestion | null {
  if (!n.plural || n.plural === n.base) return null;
  const [shown, answer] = kind === 'plural' ? [n.base, n.plural] : [n.plural, n.base];
  const shownShape = shapeOf(shown, n, kind === 'plural' ? 'singular' : 'plural');
  const answerShape = shapeOf(answer, n, kind === 'plural' ? 'plural' : 'singular');
  if (!shownShape || !answerShape?.nounClass) return null;
  const stem = answerShape.stem;
  const pool = kind === 'plural' ? PLURAL_CLASSES : SINGULAR_CLASSES;
  const wrong = [
    ...new Set(
      pool
        .filter((c) => c !== answerShape.nounClass)
        .map((c) => withPrefix(c, stem))
        .filter(
          (w): w is string => w !== null && w !== answer.toLowerCase() && w !== shown.toLowerCase(),
        ),
    ),
  ];
  if (wrong.length < 3) return null;
  return {
    kind,
    noun: n,
    shown,
    shownShape,
    answer,
    answerShape,
    options: shuffle([answer, ...shuffle(wrong, rng).slice(0, 3)], rng),
  };
}

/** "my", by the class of the thing owned (umwana wanjye, igitabo cyanjye, inka yanjye). */
export const MY: Readonly<Record<string, string>> = {
  '1': 'wanjye',
  '1a': 'wanjye',
  '2': 'banjye',
  '2a': 'banjye',
  '3': 'wanjye',
  '4': 'yanjye',
  '5': 'ryanjye',
  '6': 'yanjye',
  '7': 'cyanjye',
  '8': 'byanjye',
  '9': 'yanjye',
  '10': 'zanjye',
  '11': 'rwanjye',
  '12': 'kanjye',
  '13': 'twanjye',
  '14': 'bwanjye',
  '15': 'kwanjye',
  '16': 'hanjye',
};

/** Two to five, by the class of what is counted, for the common plural classes. */
export const COUNT: Readonly<Record<string, readonly string[]>> = {
  '2': ['babiri', 'batatu', 'bane', 'batanu'],
  '4': ['ibiri', 'itatu', 'ine', 'itanu'],
  '6': ['abiri', 'atatu', 'ane', 'atanu'],
  '8': ['bibiri', 'bitatu', 'bine', 'bitanu'],
  '10': ['ebyiri', 'eshatu', 'enye', 'eshanu'],
};
const COUNT_EN = ['two', 'three', 'four', 'five'];

/** The singular's and the plural's class: "7/8" → 7 and 8; "14" → 14 and none. */
export function classesOf(n: ClassNoun): { singular: string; plural: string | null } {
  const [s, p] = n.nounClass.split('/');
  return { singular: s!, plural: p ?? null };
}

/** Nouns whose prefix misleads: asked twice as often (decision 246). */
export function misleads(n: ClassNoun): boolean {
  const { singular, plural } = classesOf(n);
  return (
    ['9', '10', '11', '14', '1a', '2a'].includes(singular) ||
    plural === '10' ||
    plural === '6' ||
    (singular === '5' && plural !== null)
  );
}

/** Whether to ask about the plural: when there is one with its own English. */
const pickPlural = (n: ClassNoun, rng: Rng) =>
  !!n.plural && !!n.pluralEn && classesOf(n).plural !== null && rng.next() < 0.5;

function agreeQuestion(n: ClassNoun, rng: Rng): ClassQuestion | null {
  const plural = pickPlural(n, rng);
  const cls = plural ? classesOf(n).plural! : classesOf(n).singular;
  const word = plural ? n.plural! : n.base;
  const answer = MY[cls];
  const shape = shapeOf(word, n, plural ? 'plural' : 'singular');
  if (!answer || !shape) return null;
  const wrong = [...new Set(Object.values(MY))].filter((x) => x !== answer);
  return {
    kind: 'agree',
    noun: n,
    prompt: `my ${plural ? n.pluralEn : n.en}`,
    shown: `${word} ___`,
    options: shuffle([answer, ...shuffle(wrong, rng).slice(0, 3)], rng),
    answer,
    full: `${word} ${answer}`,
    shape,
  };
}

function numberQuestion(n: ClassNoun, rng: Rng): ClassQuestion | null {
  const cls = classesOf(n).plural;
  if (!cls || !COUNT[cls] || !n.plural || !n.pluralEn || (n.plural === n.base && cls !== '10'))
    return null;
  const i = Math.floor(rng.next() * 4);
  const answer = COUNT[cls][i]!;
  const shape = shapeOf(n.plural, n, 'plural');
  if (!shape) return null;
  const wrong = Object.entries(COUNT)
    .filter(([c]) => c !== cls)
    .map(([, forms]) => forms[i]!);
  return {
    kind: 'number',
    noun: n,
    prompt: `${COUNT_EN[i]} ${n.pluralEn}`,
    shown: `${n.plural} ___`,
    options: shuffle([answer, ...shuffle(wrong, rng).slice(0, 3)], rng),
    answer,
    full: `${n.plural} ${answer}`,
    shape,
  };
}

function buildQuestion(n: ClassNoun, rng: Rng): ClassQuestion | null {
  const plural = pickPlural(n, rng);
  const word = plural ? n.plural! : n.base;
  const shape = shapeOf(word, n, plural ? 'plural' : 'singular');
  const prefix = shape?.parts.find((p) => p.role === 'prefix')?.text.toLowerCase();
  if (!shape || !prefix) return null;
  const stem = word.slice(prefix.length);
  const pool = plural ? PLURAL_CLASSES : SINGULAR_CLASSES;
  const wrong = [
    ...new Set(
      pool
        .map((c) => withPrefix(c, stem))
        .filter((w): w is string => w !== null && w !== word.toLowerCase())
        .map((w) => w.slice(0, w.length - stem.length))
        .filter((p) => p !== prefix),
    ),
  ];
  if (wrong.length < 3) return null;
  return {
    kind: 'build',
    noun: n,
    prompt: `the ${plural ? n.pluralEn : n.en}`,
    shown: `___${stem}`,
    options: shuffle([prefix, ...shuffle(wrong, rng).slice(0, 3)], rng).map((p) => `${p}-`),
    answer: `${prefix}-`,
    full: word,
    shape,
  };
}

/** A session: different nouns, the question kinds taking turns where a noun allows them. */
export function buildClassSession(
  nouns: readonly ClassNoun[],
  rng: Rng,
  count = SESSION_QUESTIONS,
): ClassQuestion[] {
  // Those whose prefix misleads have two tickets in the draw (decision 246).
  const order: ClassNoun[] = [];
  for (const n of shuffle(
    nouns.flatMap((n) => (misleads(n) ? [n, n] : [n])),
    rng,
  ))
    if (!order.includes(n)) order.push(n);
  const out: ClassQuestion[] = [];
  const kinds = ['agree', 'number', 'build', 'form'] as const;
  const make = (kind: (typeof kinds)[number], n: ClassNoun) =>
    kind === 'agree'
      ? agreeQuestion(n, rng)
      : kind === 'number'
        ? numberQuestion(n, rng)
        : kind === 'build'
          ? buildQuestion(n, rng)
          : formQuestion(n, pickOne(['plural', 'singular'] as const, rng), rng);
  for (const n of order) {
    if (out.length >= count) break;
    const first = kinds[out.length % kinds.length]!;
    const q = [first, ...kinds.filter((k) => k !== first)].reduce<ClassQuestion | null>(
      (got, k) => got ?? make(k, n),
      null,
    );
    if (q) out.push(q);
  }
  return out;
}

/** The old question, which class a noun is in; kept for its tests, no longer asked. */
export const classOf = (n: ClassNoun, rng: Rng) => classQuestion(n, rng);

/** Nouns the drill can ask about: those it can make a question of. */
export const askable = (nouns: readonly ClassNoun[], rng: Rng) =>
  nouns.filter((n) => buildClassSession([n], rng, 1).length > 0);

/** Typed answers compared without case, spaces, hyphens, accents or punctuation. */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

/**
 * Whether a typed answer is right, for the typing level (decision 311): the missing word or
 * prefix ("yanjye", "ibi"), or the whole answer ("inyana yanjye", "ibitabo").
 */
export function typedRight(q: ClassQuestion, typed: string): boolean {
  const t = plain(typed);
  if (!t) return false;
  if (q.kind === 'class') return t === q.answer;
  const whole = 'full' in q ? q.full : q.answer;
  return t === plain(q.answer) || t === plain(whole);
}

/** A session this good, with choices, opens the typing level (decision 311). */
export const TYPING_OPENS_AT = 0.8;
