// Elision (decision 221; learner feedback of 30 November: an elision exercise). Pure functions:
// no React, no storage, no clock.
//
// In writing, a short word ending in -a loses the -a before a word that starts with a vowel,
// and an apostrophe takes its place. The exercise practises the two most common cases:
//   - "of": the link word agrees with the owned noun's class (ya for inzu, class 9; cya for
//     igitabo, class 7) and drops its -a before a vowel: inzu y’umwana, igitabo cy’umwarimu,
//     but inzu ya mama and igitabo cya Yesu;
//   - "and": na drops its -a the same way: amazi n’amata, but amazi na mama.
// And, from learner feedback of 17 December (decision 294; AI DRAFT, not yet checked by a
// native speaker), when a vowel disappears and when it doesn't:
//   - "like": nka drops its -a too: nk’umwana;
//   - "in", "on": after mu and ku a noun loses its first vowel: mu gitondo, mu nzu, ku meza;
//     a class 5 noun keeps it, as its i is the class's own: mu ishuri;
//   - words that aren't nouns keep their vowel after mu and ku: mu iki, ku iki;
//   - a verb keeps its -a in writing, though fast speech runs it into the next word:
//     Ndashaka amazi, Ndabona ari byiza.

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
  /**
   * Kept out of the mu and ku questions until a speaker checks them: a class 9 noun whose plural
   * is ama- (isakoshi, amasakoshi; class 9/6) may not drop its vowel there (decision 301).
   */
  unsureAfterLocative?: boolean;
}

export interface Owner {
  text: string;
  /** The English owner, possessive: "the child’s", "God’s". */
  en: string;
}

/** What a question practises: the rules in RULES, by their key. */
export type ElisionKind = 'of' | 'and' | 'like' | 'in' | 'ni' | 'keep' | 'verb';

export type ElisionQuestion = {
  kind: ElisionKind;
  /** What to say, in English: "the child’s house", "water and milk". */
  en: string;
  answer: string;
  options: string[];
  /** Why, in a line: "ya (inzu, class 9) + umwana: before a vowel, ya drops its a." */
  why: string;
};

/** The rules, for the start screen's explanation (decision 294), each with examples. */
export const RULES: readonly {
  kind: ElisionKind;
  title: string;
  text: string;
  examples: string[];
}[] = [
  {
    kind: 'of',
    title: 'Of: ya, cya, rya, wa… drop their a',
    text: 'The “of” word agrees with the thing owned. Before a word starting with a vowel it drops its a, and an apostrophe takes its place; before a consonant it stays.',
    examples: ['inzu y’umwana', 'igitabo cy’umwarimu', 'inzu ya mama'],
  },
  {
    kind: 'and',
    title: 'And, with: na drops its a',
    text: 'na does the same before a vowel.',
    examples: ['na + igitondo → n’igitondo', 'amazi n’amata', 'amazi na mama'],
  },
  {
    kind: 'like',
    title: 'Like: nka drops its a',
    text: 'nka (like, as) does the same before a vowel.',
    examples: ['nk’umwana', 'nka mama'],
  },
  {
    kind: 'in',
    title: 'In, on, at: after mu and ku the noun loses its first vowel',
    text: 'mu (in) and ku (on, at) keep their u; the noun after them drops its first vowel, with no apostrophe. A class 5 noun keeps it, because its i is the class prefix itself.',
    examples: [
      'mu + igitondo → mu gitondo',
      'mu + inzu → mu nzu',
      'ku + ameza → ku meza',
      'mu + ishuri → mu ishuri',
    ],
  },
  {
    kind: 'ni',
    title: 'Is: ni keeps its i in writing',
    text: 'ni (is, it is) is written whole before a vowel, though fast speech runs it into the next word (you hear “n’amafaranga”).',
    examples: ['Ni iki? (What is it?)', 'Ni amafaranga.', 'Ni umwana.'],
  },
  {
    kind: 'keep',
    title: 'Not a noun: the vowel stays after mu and ku',
    text: 'Only nouns lose their first vowel. Words like iki (what) keep it.',
    examples: ['mu iki? (in what?)', 'ku iki? (on what?)'],
  },
  {
    kind: 'verb',
    title: 'Verbs keep their a in writing',
    text: 'Only the short words above drop a vowel in writing. A verb is written whole, even though in fast speech its a runs into the next word (you hear “ndashakamazi”).',
    examples: ['Ndashaka amazi.', 'Ndabona ari byiza.'],
  },
];

/** Verbs for "verb" questions: written whole before a noun (decision 294). */
const VERBS = [
  { text: 'Ndashaka', en: 'I want' },
  { text: 'Ndabona', en: 'I see' },
  { text: 'Ndakunda', en: 'I like' },
];

/** Set phrases for the rules that don't take the learner's nouns (decision 294). */
const KEEP: readonly { en: string; answer: string; wrong: string[]; why: string }[] = [
  {
    en: 'in what?',
    answer: 'mu iki?',
    wrong: ['m’iki?', 'mw’iki?'],
    why: 'iki (what) isn’t a noun, so it keeps its i after mu: mu iki. mu never takes an apostrophe.',
  },
  {
    en: 'on what?',
    answer: 'ku iki?',
    wrong: ['k’iki?', 'kw’iki?'],
    why: 'iki (what) isn’t a noun, so it keeps its i after ku: ku iki. ku never takes an apostrophe.',
  },
  {
    en: 'What is it?',
    answer: 'Ni iki?',
    wrong: ['N’iki?', 'Ni ki?'],
    why: 'ni keeps its i in writing, and iki keeps its i too: Ni iki? Fast speech runs them together.',
  },
  {
    en: 'I see that it’s good',
    answer: 'Ndabona ari byiza',
    wrong: ['Ndabon’ari byiza', 'Ndabona ri byiza'],
    why: 'Ndabona is a verb: it keeps its a in writing, though fast speech runs it into ari.',
  },
];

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

/** Starts with a vowel: the nouns "like" and "in" ask about mostly do. */
const vowelFirst = (n: { text: string }) => isVowel(n.text[0]);

function likeQuestion(b: { text: string; en: string }, rng: Rng): ElisionQuestion {
  const answer = join('nka', b.text);
  const wrong = isVowel(b.text[0])
    ? [`nka ${b.text}`, `n’${b.text}`]
    : [`nk’${b.text}`, `na ${b.text}`];
  const why = isVowel(b.text[0])
    ? `Before a vowel, nka drops its a: nka + ${b.text} → nk’${b.text}.`
    : `${b.text} starts with a consonant, so nka keeps its a.`;
  return {
    kind: 'like',
    en: `like ${/^(the|a|an|mum|dad)\b/i.test(firstSense(b.en)) ? '' : 'the '}${firstSense(b.en)}`,
    answer,
    options: shuffle([answer, ...wrong], rng),
    why,
  };
}

/** The noun after mu or ku: its first vowel dropped, unless it's class 5 (mu ishuri). */
export const afterLocative = (n: ElisionNoun) =>
  n.nounClass === '5' || !isVowel(n.text[0]) ? n.text : n.text.slice(1);

function inQuestion(n: ElisionNoun, rng: Rng): ElisionQuestion {
  const loc = rng.next() < 0.6 ? { w: 'mu', en: 'in' } : { w: 'ku', en: 'on' };
  const kept = afterLocative(n);
  const answer = `${loc.w} ${kept}`;
  const wrong = new Set(
    kept === n.text
      ? [`${loc.w} ${n.text.slice(1)}`, `${loc.w[0]}’${n.text}`]
      : [`${loc.w} ${n.text}`, `${loc.w[0]}’${n.text}`],
  );
  wrong.delete(answer);
  const why =
    n.nounClass === '5'
      ? `${n.text} is class 5: its i is the class prefix itself, so it stays after ${loc.w}: ${answer}.`
      : kept === n.text
        ? `${n.text} starts with a consonant, so nothing drops: ${answer}.`
        : `After ${loc.w}, a noun drops its first vowel: ${loc.w} + ${n.text} → ${answer}.`;
  return {
    kind: 'in',
    en: `${loc.en} ${/^(the|a|an) /i.test(firstSense(n.en)) ? '' : 'the '}${firstSense(n.en)}`,
    answer,
    options: shuffle([answer, ...wrong], rng),
    why,
  };
}

function verbQuestion(n: ElisionNoun, rng: Rng): ElisionQuestion {
  const v = pickOne(VERBS, rng);
  const answer = `${v.text} ${n.text}`;
  const wrong = new Set([
    `${v.text.slice(0, -1)}’${n.text}`,
    isVowel(n.text[0]) ? `${v.text} ${n.text.slice(1)}` : `${v.text}${n.text}`,
  ]);
  return {
    kind: 'verb',
    en: `${v.en} ${firstSense(n.en)}`,
    answer,
    options: shuffle([answer, ...wrong], rng),
    why: `${v.text} is a verb: it keeps its a in writing, and the noun keeps its vowel, though fast speech runs them together.`,
  };
}

function niQuestion(n: ElisionNoun, rng: Rng): ElisionQuestion {
  const answer = `Ni ${n.text}`;
  const wrong = new Set([
    `N’${n.text}`,
    isVowel(n.text[0]) ? `Ni ${n.text.slice(1)}` : `Ni${n.text}`,
  ]);
  return {
    kind: 'ni',
    en: `It is ${/^(the|a|an) /i.test(firstSense(n.en)) ? '' : 'the '}${firstSense(n.en)}`,
    answer,
    options: shuffle([answer, ...wrong], rng),
    why: `ni keeps its i in writing, and ${n.text} keeps its first vowel: ${answer}. In fast speech you hear n’${n.text}.`,
  };
}

function keepQuestion(rng: Rng): ElisionQuestion {
  const k = pickOne(KEEP, rng);
  return {
    kind: 'keep',
    en: k.en,
    answer: k.answer,
    options: shuffle([k.answer, ...k.wrong], rng),
    why: k.why,
  };
}

/** The kinds of a session's questions, in turn (decision 294). */
const ORDER: readonly ElisionKind[] = [
  'of',
  'in',
  'and',
  'ni',
  'like',
  'in',
  'verb',
  'of',
  'and',
  'keep',
];

/**
 * A session: "of" questions about the learner's nouns, owned by the people in `owners`; "and"
 * joining two of the nouns, or a noun and a person; and, from decision 294, "like", "in" (mu,
 * ku), a verb before a noun, and the set phrases that keep their vowel; from decision 301, "ni".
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
  const vowelPool = pool.filter(vowelFirst);
  const inPool = vowelPool.filter((n) => !n.unsureAfterLocative);
  for (let i = 0; out.length < count && i < pool.length * 2 + count; i++) {
    const noun = pool[i % pool.length]!;
    const kind = ORDER[out.length % ORDER.length]!;
    // "like", "in" and "verb" are about a vowel meeting a vowel: mostly nouns that start with one.
    const vowelNoun = vowelPool.length ? vowelPool[i % vowelPool.length]! : noun;
    let q: ElisionQuestion | null = null;
    if (kind === 'and') {
      const others = [...nouns.filter((n) => n.text !== noun.text), ...people];
      if (others.length) q = andQuestion(noun, pickOne(others, rng), rng);
    } else if (kind === 'like') {
      q = likeQuestion(rng.next() < 0.8 ? vowelNoun : pickOne([...people, noun], rng), rng);
    } else if (kind === 'in') {
      const n = inPool.length ? inPool[i % inPool.length]! : noun;
      if (!n.unsureAfterLocative) q = inQuestion(n, rng);
    } else if (kind === 'ni') {
      q = niQuestion(vowelNoun, rng);
    } else if (kind === 'verb') {
      q = verbQuestion(vowelNoun, rng);
    } else if (kind === 'keep') {
      q = keepQuestion(rng);
    } else {
      const owner = pickOne(
        owners.filter((o) => o.text !== noun.text),
        rng,
      );
      q = ofQuestion(noun, owner, rng);
    }
    if (q && !out.some((o) => o.answer === q.answer)) out.push(q);
  }
  return out;
}
