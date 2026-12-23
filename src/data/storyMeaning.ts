// The language a story's meanings are shown in (decision 314): English, or for a Swahili learner
// who learns from Kinyarwanda, Kinyarwanda. It follows the learn-from choice on Profile
// (learnFrom.ts, decision 313), the same one the cards follow, so cards and stories are always
// read from one language.
//
// A story keeps English for every line and word, and a Swahili story written for a learner who
// learns from Kinyarwanda has each one's Kinyarwanda too (`kin`). Shown in Kinyarwanda, a story
// without it (written before the choice was made) falls back to its English.

import type { StoryRow } from './db';
import { learnsFromKinyarwanda } from './learnFrom';

export type StoryMeaning = 'en' | 'rw';

/** The language new stories' meanings are asked for in, and old ones shown in. */
export const storyMeaning = (): StoryMeaning => (learnsFromKinyarwanda ? 'rw' : 'en');

/** "English" or "Kinyarwanda". */
export const meaningName = (m: StoryMeaning) => (m === 'rw' ? 'Kinyarwanda' : 'English');

/** The BCP 47 tag of the meanings' language, for `lang` attributes. */
export const meaningTag = (m: StoryMeaning) => (m === 'rw' ? 'rw' : 'en');

/** What this story's meanings are shown in: the choice, if the story has them in it. */
export function shownMeaning(story: Pick<StoryRow, 'sentences'>, m = storyMeaning()): StoryMeaning {
  return m === 'rw' && story.sentences.some((s) => s.kin) ? 'rw' : 'en';
}

/** A line's meaning, in the language shown. */
export const lineMeaning = (s: { en: string; kin?: string }, m: StoryMeaning) =>
  (m === 'rw' && s.kin) || s.en;

/** The story's title's meaning, in the language shown. */
export function titleMeaning(story: Pick<StoryRow, 'title_en' | 'settings'>, m: StoryMeaning) {
  const kin = story.settings?.title_kin;
  return m === 'rw' && typeof kin === 'string' && kin ? kin : story.title_en;
}

/**
 * The language the story's questions were written in: Kinyarwanda for a story written for a
 * learner who learns from Kinyarwanda, else English. Fixed when the story was written.
 */
export const questionsTag = (story: Pick<StoryRow, 'settings'>) =>
  story.settings?.meaning === 'rw' ? 'rw' : 'en';
