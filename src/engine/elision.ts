// Elision (decision 221; learner feedback of 30 November: an elision exercise). Pure functions:
// no React, no storage, no clock.
//
// In writing, a short word ending in -a loses the -a before a word that starts with a vowel,
// and an apostrophe takes its place. The exercise practises the two most common cases:
//   - "of": the link word agrees with the owned noun's class (ya for inzu, class 9; cya for
//     igitabo, class 7) and drops its -a before a vowel: inzu y’umwana, igitabo cy’umwarimu,
//     but inzu ya mama and igitabo cya Yesu;
//   - "and": na drops its -a the same way: amazi n’amata, but amazi na mama.

import { pickOne, shuffle, type Rng } from './random';

/** The "of" link word for each class of the owned noun. */
export const OF: Readonly<Record<string, string>> = {
  '1': 'wa',
  '1a': 'wa',
  '2': 'ba',
  '2a': 'ba',
  '3': 'wa',
  '4': 'ya',
  '5': 'rya',
  '6': 'ya',
  '7': 'cya',
  '8': 'bya',
  '9': 'ya',
  '10': 'za',
  '11': 'rwa',
  '12': 'ka',
  '13': 'twa',
  '14': 'bwa',
  '15': 'kwa',
  '16': 'ha',
};

const isVowel = (c: string | undefined) => c !== undefined && 'aeiou'.includes(c.toLowerCase());

/** A short word joined to the next: its -a dropped before a vowel, with an apostrophe. */
export const join = (short: string, next: string) =>
  isVowel(next[0]) ? `${short.slice(0, -1)}’${next}` : `${short} ${next}`;

export interface ElisionNoun {
  /** The form used, such as "inzu" or "amazu". */
  text: string;
  /** Its English, such as "house" or "houses". */
  en: string;
  /** Its class, from its prefix (morphology.ts), such as "9". */
  nounClass: string;
}

export interface Owner {
  text: string;
  /** The English owner, possessive: "the child’s", "God’s". */
  en: string;
}

export type ElisionQuestion = {
  kind: 'of' | 'and';
  /** What to say, in English: "the child’s house", "water and milk". */
  en: string;
  answer: string;
  options: string[];
  /** Why, in a line: "ya (inzu, class 9) + umwana: before a vowel, ya drops its a." */
  why: string;
};

export const SESSION_QUESTIONS = 10;
/** Learned nouns with a class the exercise needs before it opens. */
export const MIN_NOUNS = 6;

/** The first sense of an English meaning: "man, husband" → "man". */
export const firstSense = (en: string) => en.split(/[,;(]/)[0]!.trim();

function ofQuestion(owned: ElisionNoun, owner: Owner, rng: Rng): ElisionQuestion | null {
  const link = OF[owned.nounClass];
  if (!link) return null;
  const answer = `${owned.text} ${join(link, owner.text)}`;
  // The usual slips: not dropping the a, dropping it before a consonant, and the link word of
  // another class.
  const otherLink = pickOne(
    [...new Set(Object.values(OF))].filter((l) => l !== link),
    rng,
  );
  const wrong = new Set<string>([
    isVowel(owner.text[0])
      ? `${owned.text} ${link} ${owner.text}`
      : `${owned.text} ${link.slice(0, -1)}’${owner.text}`,
    `${owned.text} ${join(otherLink, owner.text)}`,
    `${owned.text} ${join(
      pickOne(
        [...new Set(Object.values(OF))].filter((l) => l !== link && l !== otherLink),
        rng,
      ),
      owner.text,
    )}`,
  ]);
  wrong.delete(answer);
  const options = shuffle([answer, ...[...wrong].slice(0, 3)], rng);
  const why = isVowel(owner.text[0])
    ? `${link} goes with ${owned.text} (class ${owned.nounClass}). Before a vowel, it drops its a: ${link} + ${owner.text} → ${join(link, owner.text)}.`
    : `${link} goes with ${owned.text} (class ${owned.nounClass}). ${owner.text} starts with a consonant, so ${link} keeps its a.`;
  return { kind: 'of', en: `${owner.en} ${firstSense(owned.en)}`, answer, options, why };
}

function andQuestion(a: ElisionNoun, b: { text: string; en: string }, rng: Rng): ElisionQuestion {
  const answer = `${a.text} ${join('na', b.text)}`;
  const other = isVowel(b.text[0]) ? `${a.text} na ${b.text}` : `${a.text} n’${b.text}`;
  const options = shuffle([answer, other, `${a.text} ${join('nka', b.text)}`], rng);
  const why = isVowel(b.text[0])
    ? `Before a vowel, na drops its a: na + ${b.text} → n’${b.text}.`
    : `${b.text} starts with a consonant, so na keeps its a.`;
  return { kind: 'and', en: `${firstSense(a.en)} and ${firstSense(b.en)}`, answer, options, why };
}

/**
 * A session: mostly "of" questions about the learner's nouns, owned by the people in `owners`,
 * and some "and" questions joining two of the nouns, or a noun and a person.
 */
export function buildElisionSession(
  nouns: readonly ElisionNoun[],
  owners: readonly Owner[],
  people: readonly { text: string; en: string }[],
  rng: Rng,
  count = SESSION_QUESTIONS,
): ElisionQuestion[] {
  const out: ElisionQuestion[] = [];
  const pool = shuffle(nouns, rng);
  for (let i = 0; out.length < count && i < pool.length * 2; i++) {
    const noun = pool[i % pool.length]!;
    if (out.length % 3 === 2) {
      const others = [...nouns.filter((n) => n.text !== noun.text), ...people];
      if (others.length) out.push(andQuestion(noun, pickOne(others, rng), rng));
      continue;
    }
    const owner = pickOne(
      owners.filter((o) => o.text !== noun.text),
      rng,
    );
    const q = ofQuestion(noun, owner, rng);
    if (q) out.push(q);
  }
  return out;
}
