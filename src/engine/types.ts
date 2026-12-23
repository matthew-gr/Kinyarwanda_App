// Content types shared by the engines and the data layer. Field names match the Supabase
// columns, so rows move between IndexedDB and Postgres without renaming.

export type ItemKind = 'word' | 'phrase';
export type WordType = 'noun' | 'verb' | 'other';
/** AI draft, then reviewed, then approved by a native speaker. `dev` was the unchecked test set. */
export type ContentStatus = 'dev' | 'ai_draft' | 'reviewed' | 'approved';
/**
 * Who made it: `dev`, `ai:<model or voice>`, `admin:<how>`, `native:<speaker>`, or `learner` for a
 * word on the learner's own list (decision 185).
 */
export type ContentSource =
  'dev' | 'learner' | `ai:${string}` | `admin:${string}` | `native:${string}`;

/**
 * A course line and its English. `rw` holds the course language's text: Kinyarwanda, or Swahili
 * in the Swahili course (decision 296), so rows keep one shape.
 */
export interface Gloss {
  rw: string;
  en: string;
}

export interface Item {
  id: string;
  kind: ItemKind;
  /** Dictionary form: the infinitive for a verb, the singular for a noun. */
  base: string;
  en: string;
  word_type: WordType;
  /** Singular and plural classes, such as "1/2", or one class for single-form nouns. */
  noun_class: string | null;
  /** Syllables joined with underscores, such as mu_ra_ko_ze. */
  pronunciation: string;
  /** An example sentence and its translation. Words have one; phrases need none. */
  example: Gloss | null;
  /** A phrase's words and their meanings, where that helps. */
  breakdown: Gloss[] | null;
  rank: number;
  /** The band (1 is Common 100), from the rank; see engine/vocabulary.ts. */
  tier: number;
  /** Topic tags; the first is the word's topic on its card. Missing on rows from before them. */
  tags?: string[];
  /** A concrete thing or action you can see. */
  picturable?: boolean;
  status: ContentStatus;
  /** Who drafted the text. */
  source: ContentSource;
  updated_at: string;
  /** Removed from the course. Kept as a row so every device learns that it is gone. */
  retired: boolean;
  /**
   * An emoji shown with the meaning: the learner's own choice on their words (decision 188), and
   * on course words where one clearly shows the meaning (decision 202).
   */
  emoji?: string | null;
  /** On the learner's own words only: a URL for the picture on this device. */
  picture?: string | null;
  /** The course language (decision 296); missing on Kinyarwanda rows from before it. */
  language?: string;
  /**
   * Set only as the row is read, when `en` shows the meaning in another learning language
   * (decision 313): the English it replaced. Never stored.
   */
  english?: string;
}

export interface ItemForm {
  id: string;
  item_id: string;
  text: string;
  /** English for this exact form. */
  en: string;
  /** The simplest form, shown on introduction. */
  is_base: boolean;
  number: 'singular' | 'plural' | null;
  /** 1sg, 2sg, 3sg, 1pl, 2pl or 3pl. */
  person: string | null;
  tense: string | null;
  /** The Verb Builder level a learner needs before seeing this form. Null means none needed. */
  verb_level: number | null;
  /** The clip's public URL, once audio has been made. */
  audio_path: string | null;
  /** Which voice made the clip: `ai:<voice>` or `native:<speaker>`. */
  audio_source: ContentSource | null;
  /** Who drafted the text. */
  source: ContentSource;
  status: ContentStatus;
  updated_at: string;
  retired: boolean;
  /** The course language (decision 296); missing on Kinyarwanda rows from before it. */
  language?: string;
  /** As on Item: the English that `en` replaced, set only as the row is read (decision 313). */
  english?: string;
}

/** How a number is read: counting, with a noun, as money, or as a phone number. */
export type NumberKind = 'count' | 'noun' | 'money' | 'phone';

/** A number as Speed Speaking and Number Listening use it: the digits, the words, the audio. */
export interface NumberPhrase {
  id: string;
  kind: NumberKind;
  /** The digits the learner types: "1500", "0788123456". */
  value: string;
  /** The Number Listening level it belongs to, 1 to 5. */
  level: number;
  /** A phone number's groups as read aloud, such as [3, 3, 2, 2]. */
  groups: number[] | null;
  /** For a noun phrase: the course noun, the form shown (abantu) and its English (people). */
  noun_item_id: string | null;
  noun: string | null;
  noun_en: string | null;
  /** The Kinyarwanda as said: abantu babiri. */
  text: string;
  /** The English: 2 people, 1,500 francs. */
  en: string;
  audio_path: string | null;
  audio_source: ContentSource | null;
  status: ContentStatus;
  source: ContentSource;
  updated_at: string;
  retired: boolean;
}
