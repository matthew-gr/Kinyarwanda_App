// The walk's conversations (decision 231): rules the learner builds, "when I say this, they
// answer that", picked with a tolerant match. Pure: no React, no storage.

import type { Period } from './walk';

export interface WalkRule {
  id: string;
  /** What the learner says. */
  when: string;
  /** What the people answer. */
  reply: string;
  /** Only at this time of day; any when unset. */
  period?: Period;
  /** A draft from the app, not yet checked by the learner or a native speaker. */
  draft?: boolean;
}

/** Lower case, without accents or punctuation, one space between words. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** How many letters to change, add or drop to turn one word into the other. */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j]!;
      row[j] = Math.min(up + 1, row[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return row[b.length]!;
}

/** Two words are the same with a typo's leeway: one letter off in words of four or more. */
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && editDistance(a, b) <= 1);

/**
 * How well a rule fits what was said; 0 when it doesn't. The same words (3), every word of the
 * rule among those said, as "mwiriwe" in "mwiriwe neza" (2, longer rules first), or the whole
 * with a few typos (1). A rule for this time of day beats one for any time.
 */
export function fit(rule: WalkRule, said: string, period: Period): number {
  if (rule.period && rule.period !== period) return 0;
  const r = normalise(rule.when);
  const s = normalise(said);
  if (!r || !s) return 0;
  const bonus = rule.period ? 0.5 : 0;
  if (r === s) return 3 + bonus;
  const rw = r.split(' ');
  const sw = s.split(' ');
  if (rw.every((w) => sw.some((x) => sameWord(w, x)))) return 2 + rw.length / 100 + bonus;
  if (editDistance(r, s) <= Math.max(1, Math.floor(r.length / 8))) return 1 + bonus;
  return 0;
}

/** The rule that answers what was said, or null when none fits. */
export function findRule(
  rules: readonly WalkRule[],
  said: string,
  period: Period,
): WalkRule | null {
  let best: WalkRule | null = null;
  let bestFit = 0;
  for (const r of rules) {
    const f = fit(r, said, period);
    if (f > bestFit) {
      best = r;
      bestFit = f;
    }
  }
  return best;
}

/**
 * The rules a first walk starts with, so it doesn't stop at every turn (decision 231). AI
 * drafts, to be checked by a native speaker; the learner can change or remove each.
 */
export const DEFAULT_RULES: readonly Omit<WalkRule, 'id'>[] = [
  { when: 'Mwaramutse', reply: 'Mwaramutse! Amakuru?', period: 'morning' },
  { when: 'Mwaramutse', reply: 'Mwiriwe! Ubu ni ku gicamunsi.', period: 'afternoon' },
  { when: 'Mwaramutse', reply: 'Mwiriwe! Ubu ni nimugoroba.', period: 'evening' },
  { when: 'Mwiriwe', reply: 'Mwiriwe neza! Amakuru?' },
  { when: 'Muraho', reply: 'Muraho! Amakuru yawe?' },
  { when: 'Amakuru?', reply: 'Ni meza. Nawe se?' },
  { when: 'Ni meza', reply: 'Ni byiza. Ugiye he?' },
  { when: 'Ni meza cyane', reply: 'Imana ishimwe! Ugiye he?' },
  { when: 'Ngiye ku isoko', reply: 'Ugende amahoro.' },
  { when: 'Ngiye mu rugo', reply: 'Ugende amahoro.' },
  { when: 'Isoko riri he?', reply: 'Riri hafi. Komeza imbere.' },
  { when: 'Umusigiti uri he?', reply: 'Uri hafi, ku muhanda munini.' },
  { when: 'Witwa nde?', reply: 'Nitwa Habimana. Nawe witwa nde?' },
  { when: 'Nitwa', reply: 'Nishimiye kukumenya.' },
  { when: 'Uvuga Icyongereza?', reply: 'Gato gusa. Tuvuge Ikinyarwanda!' },
  { when: 'Urakoze', reply: 'Nta kibazo.' },
  { when: 'Murakoze', reply: 'Nta kibazo.' },
  { when: 'Murabeho', reply: 'Murabeho! Ugende amahoro.' },
];
