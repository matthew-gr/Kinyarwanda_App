// Speed Speaking's answer with its noun class prefixes marked (learner feedback of 10 December):
// the noun's prefix, from its course class, and the number's agreeing prefix, ba- in babiri.
// Pure functions: no React, no storage.

import { wordShape, type ClassColour, type WordPart } from './morphology';

/** The number stems that agree with their noun: 1 to 5, as they are said after each class. */
const NUMBER_STEMS = ['shanu', 'tanu', 'shatu', 'tatu', 'byiri', 'biri', 'nye', 'mwe', 'ne'];

/** A number word split into its agreeing prefix and stem (ba + biri), or null (gatandatu). */
export function agreementSplit(word: string): [string, string] | null {
  const lower = word.toLowerCase();
  const stem = NUMBER_STEMS.find((s) => lower.endsWith(s));
  if (!stem) return null;
  const prefix = word.slice(0, word.length - stem.length);
  // Only a short prefix agrees: the 6 to 10 words aren't split.
  return prefix.length >= 1 && prefix.length <= 3 ? [prefix, word.slice(prefix.length)] : null;
}

export interface PhraseWord {
  parts: WordPart[];
  colour: ClassColour | null;
}

/**
 * A noun phrase's words with their class prefixes as parts: the noun split by its class, the
 * number by its agreement, in the noun's class colour. Null when the noun can't be split.
 */
export function phraseParts(
  text: string,
  noun: { shown: string; base: string; nounClass: string | null },
): PhraseWord[] | null {
  const shape = wordShape({
    text: noun.shown,
    base: noun.base,
    wordType: 'noun',
    nounClass: noun.nounClass,
    number: noun.shown === noun.base ? 'singular' : 'plural',
  });
  if (!shape) return null;
  return text.split(' ').map((w) => {
    if (w === noun.shown) return { parts: shape.parts, colour: shape.colour };
    const split = agreementSplit(w);
    return split
      ? {
          parts: [
            { text: split[0], role: 'prefix' },
            { text: split[1], role: 'other' },
          ],
          colour: shape.colour,
        }
      : { parts: [{ text: w, role: 'other' }], colour: null };
  });
}
