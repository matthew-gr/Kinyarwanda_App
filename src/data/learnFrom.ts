// The language a learner learns from (decision 313): the meanings on cards, in drills and in
// every other section. Kinyarwanda is learned from English. Swahili is learned from English or
// from Kinyarwanda, chosen on Profile and kept on this device. Every section reads this one
// setting, so cards, stories and the rest always agree.
//
// Like the course language, it is read once, when the app starts; changing it reloads the app.

import { courseLanguage, type CourseLanguage } from './language';

export type LearnFrom = 'en' | 'rw';

export const LEARN_FROM_NAMES: Readonly<Record<LearnFrom, string>> = {
  en: 'English',
  rw: 'Kinyarwanda',
};

/** The languages a course can be learned from; the first is the default. */
export function learnFromChoices(lang: CourseLanguage = courseLanguage): LearnFrom[] {
  return lang === 'sw' ? ['en', 'rw'] : ['en'];
}

const KEY = 'kinyarwanda.learn-from';
const keyFor = (lang: CourseLanguage) => `${KEY}.${lang}`;

/** The saved choice for a course, or its default when none is saved or it isn't offered. */
export function readLearnFrom(lang: CourseLanguage = courseLanguage): LearnFrom {
  const choices = learnFromChoices(lang);
  try {
    const saved = localStorage.getItem(keyFor(lang));
    return choices.includes(saved as LearnFrom) ? (saved as LearnFrom) : choices[0]!;
  } catch {
    return choices[0]!;
  }
}

/** The language this session learns from. Fixed until the app reloads. */
export const learnFrom: LearnFrom = readLearnFrom();

/** "English" or "Kinyarwanda". */
export const learnFromName = LEARN_FROM_NAMES[learnFrom];

/** True when meanings show in Kinyarwanda (the Swahili course, learned from Kinyarwanda). */
export const learnsFromKinyarwanda = learnFrom === 'rw';

/**
 * Saves the choice and reloads the app where it is, so every section shows the new meanings. The
 * reload is skipped where there is nothing to reload (the unit tests).
 */
export function setLearnFrom(
  next: LearnFrom,
  lang: CourseLanguage = courseLanguage,
  reload = true,
): void {
  if (!learnFromChoices(lang).includes(next)) return;
  try {
    localStorage.setItem(keyFor(lang), next);
  } catch {
    return;
  }
  if (reload && next !== learnFrom && typeof location !== 'undefined') location.reload();
}
