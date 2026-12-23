// Meanings in the language the learner learns from (decision 312). The courses store English;
// a Swahili learner who learns from Kinyarwanda sees the Kinyarwanda word instead, wherever the
// two courses have one (src/data/seed/sw/kinyarwanda.json, built by
// scripts/swahili/link-kinyarwanda.ts). The swap happens as rows are read from the device's
// database (showLearnFromMeanings), so every section shows the same meanings without its own code;
// rows on the device and on the server keep their English. A row without a Kinyarwanda meaning
// keeps its English. Examples and word-by-word notes keep their English for now.

import type { Item, ItemForm } from '../engine/types';
import type { Verb, VerbForm } from '../engine/verbs';
import type { KinyaDb } from './db';
import { learnsFromKinyarwanda } from './learnFrom';

export interface MeaningTable {
  items: Record<string, string>;
  forms: Record<string, string>;
  verbs: Record<string, string>;
  verb_forms: Record<string, string>;
}

const EMPTY: MeaningTable = { items: {}, forms: {}, verbs: {}, verb_forms: {} };

// Fetched only by a Swahili learner who learns from Kinyarwanda.
const table: MeaningTable = learnsFromKinyarwanda
  ? ((await import('./seed/sw/kinyarwanda.json')).default as MeaningTable)
  : EMPTY;

/** The meaning tables in use: empty unless the learner learns from Kinyarwanda. */
export const meaningTable = table;

/**
 * The item with its meaning in the learning language, its English kept in `english`; the item
 * itself when it has none.
 */
export function withMeaning<T extends Item | undefined>(item: T, t: MeaningTable = table): T {
  const text = item && t.items[item.id];
  return text ? { ...item, en: text, english: item.en } : item;
}

export function formWithMeaning<T extends ItemForm | undefined>(
  form: T,
  t: MeaningTable = table,
): T {
  const text = form && t.forms[form.id];
  return text ? { ...form, en: text, english: form.en } : form;
}

export function verbWithMeaning(verb: Verb, t: MeaningTable = table): Verb {
  const text = t.verbs[verb.id];
  return text ? { ...verb, en: text } : verb;
}

export function verbFormWithMeaning(form: VerbForm, t: MeaningTable = table): VerbForm {
  const text = t.verb_forms[form.id];
  return text ? { ...form, en: text } : form;
}

/** True when the item shows a meaning other than its English. */
export const hasOtherMeaning = (item: { english?: string }) => item.english !== undefined;

/**
 * Makes the database hand out course rows with their meanings in the learning language. Does
 * nothing for a learner who learns from English.
 */
export function showLearnFromMeanings(d: KinyaDb, t: MeaningTable = table): void {
  if (Object.keys(t.items).length === 0 && Object.keys(t.forms).length === 0) return;
  d.items.hook('reading', (item) => withMeaning(item, t));
  d.item_forms.hook('reading', (form) => formWithMeaning(form, t));
}
