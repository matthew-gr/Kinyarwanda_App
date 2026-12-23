// Which language the learner is studying (decisions 296 and 297): Kinyarwanda, or Swahili. It is
// chosen on Profile or the sign-in screen and kept on this device. Each language has its own course and its own progress, kept in
// its own IndexedDB database, so switching never mixes two courses; the server keeps them apart
// by a `language` column it fills in from a request header (see supabase.ts).
//
// The choice is read once, when the app starts: switching saves it and reloads the app, so every
// module opens the other language's database from the start.

export type CourseLanguage = 'rw' | 'sw';

export interface LanguageInfo {
  code: CourseLanguage;
  /** As the learner sees it: "Kinyarwanda". */
  name: string;
  /** The IndexedDB database. Kinyarwanda keeps the app's original one, so its progress stays. */
  dbName: string;
  /** The BCP 47 tag for `lang` attributes on course text. */
  tag: string;
}

export const LANGUAGES: Readonly<Record<CourseLanguage, LanguageInfo>> = {
  rw: { code: 'rw', name: 'Kinyarwanda', dbName: 'kinyarwanda', tag: 'rw' },
  sw: { code: 'sw', name: 'Swahili', dbName: 'kinyarwanda-sw', tag: 'sw' },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as CourseLanguage[];

const KEY = 'kinyarwanda.course-language';

const isLanguage = (v: unknown): v is CourseLanguage =>
  typeof v === 'string' && (LANGUAGE_CODES as string[]).includes(v);

function readLanguage(): CourseLanguage {
  try {
    const saved = localStorage.getItem(KEY);
    return isLanguage(saved) ? saved : 'rw';
  } catch {
    return 'rw';
  }
}

/** The language this session runs in. Fixed until the app reloads. */
export const courseLanguage: CourseLanguage = readLanguage();

export const language: LanguageInfo = LANGUAGES[courseLanguage];

/** "Kinyarwanda" or "Swahili". */
export const languageName = language.name;

export const isKinyarwanda = courseLanguage === 'rw';

/**
 * Saves the choice and reloads the app on Home, so it opens the other language's course. The
 * reload is skipped where there is nothing to reload (the unit tests).
 */
export function setCourseLanguage(next: CourseLanguage, reload = true): void {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Storage can be blocked; then the app stays in the language it is in.
    return;
  }
  if (reload && next !== courseLanguage && typeof location !== 'undefined') location.assign('/');
}

/**
 * A localStorage key for something kept per language, such as a repeat book or a round wall:
 * Kinyarwanda keeps the key it always had; another language adds its code.
 */
export const perLanguageKey = (key: string, lang: CourseLanguage = courseLanguage) =>
  lang === 'rw' ? key : `${key}.${lang}`;

/**
 * The modules a language has so far. Kinyarwanda has them all. Swahili starts with the ones that
 * work on any course: Learn, Review, Quick Recall, Topics, My words, Search, Dialogs and the
 * placement check, and the Verb Builder, whose slots are the same in both languages (only the
 * pieces differ), and Stories, written for the learner in Swahili from the words they know
 * (decision 314). The others are
 * built on Kinyarwanda's grammar (its noun classes, verb forms, numbers and sounds) or its own
 * content (conversations, the walk), and wait until Swahili has its own. Kinyarwanda
 * Cousins, which teaches Swahili through Kinyarwanda, is Swahili's alone (decision 315).
 */
export type Feature =
  | 'conversations'
  | 'stories'
  | 'verbs'
  | 'numberDrills'
  | 'soundPairs'
  | 'nounClasses'
  | 'wordFamilies'
  | 'connections'
  | 'elision'
  | 'wordBuilding'
  | 'walk'
  | 'placement'
  | 'wordNotes'
  | 'cousins';

/**
 * Swahili builds verbs like Kinyarwanda, from its own pieces (decision 296), has the placement
 * check, with its own made-up words (decision 312), and gets stories written in Swahili
 * (decision 314).
 */
const SWAHILI_FEATURES: ReadonlySet<Feature> = new Set<Feature>(['verbs', 'placement', 'stories']);

/** Kinyarwanda Cousins teaches Swahili through Kinyarwanda, so only Swahili has it (decision 315). */
const SWAHILI_ONLY: ReadonlySet<Feature> = new Set<Feature>(['cousins']);

export function hasFeature(feature: Feature, lang: CourseLanguage = courseLanguage): boolean {
  if (SWAHILI_ONLY.has(feature)) return lang === 'sw';
  return lang === 'rw' || SWAHILI_FEATURES.has(feature);
}

/**
 * Languages whose course a native speaker hasn't checked yet. The language choice says so
 * wherever it offers one (Profile, and the sign-in screen).
 */
export const DRAFT_LANGUAGES: ReadonlySet<CourseLanguage> = new Set<CourseLanguage>(['sw']);

/** The other languages a learner can switch to from this one. */
export const otherLanguages = (lang: CourseLanguage = courseLanguage): LanguageInfo[] =>
  LANGUAGE_CODES.filter((code) => code !== lang).map((code) => LANGUAGES[code]);

/** Home's module titles that need a feature; the rest work in every language. */
const MODULE_FEATURES: Readonly<Record<string, Feature>> = {
  Conversations: 'conversations',
  Stories: 'stories',
  'Verb Builder': 'verbs',
  'Speed Speaking': 'numberDrills',
  'Number Listening': 'numberDrills',
  'Sound Pairs': 'soundPairs',
  'Noun Classes': 'nounClasses',
  'Word Families': 'wordFamilies',
  Connections: 'connections',
  Elision: 'elision',
  'Word Building': 'wordBuilding',
  'Nyamirambo Walk': 'walk',
  'Kinyarwanda Cousins': 'cousins',
};

/** True when Home's module of this title is in the language's course. */
export function moduleAvailable(title: string, lang: CourseLanguage = courseLanguage): boolean {
  const feature = MODULE_FEATURES[title];
  return feature === undefined || hasFeature(feature, lang);
}
