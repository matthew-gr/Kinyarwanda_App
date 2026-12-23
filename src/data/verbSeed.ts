// The Verb Builder's verbs and stored forms, as drafted by scripts/draft-verbs.ts, or for the
// Swahili course by scripts/swahili/draft-verbs.ts (decision 296). AI drafts: every form carries
// a confidence until a native speaker checks it.

import { setVerbGrammar, SW_GRAMMAR, type Verb, type VerbForm } from '../engine/verbs';
import { courseLanguage } from './language';
import { verbFormWithMeaning, verbWithMeaning } from './meanings';
import seed from './seed/verbs.json';

// Swahili's table is its own file, fetched only on a Swahili device.
const chosen = (
  courseLanguage === 'sw' ? (await import('./seed/sw/verbs.json')).default : seed
) as {
  verbs: unknown[];
  verb_forms: unknown[];
};
// Meanings in the language the learner learns from (decision 312): English, or Kinyarwanda.
export const bundledVerbs = (chosen.verbs as Verb[]).map((v) => verbWithMeaning(v));
export const bundledVerbForms = (chosen.verb_forms as VerbForm[]).map((f) =>
  verbFormWithMeaning(f),
);

// The tiles teach the course language's pieces.
if (courseLanguage === 'sw') setVerbGrammar(SW_GRAMMAR);
