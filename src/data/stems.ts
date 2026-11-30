// A word's family, memory hints and bridges, and the words it can be confused with, for the
// panel under its card (decisions 208, 211 and 219).

import { itemStem } from '../engine/morphology';
import { oneApart } from '../engine/soundPairs';
import type { Item } from '../engine/types';
import { BRIDGES, type Bridge } from './bridges';
import { db, type KinyaDb } from './db';
import { familyOf, HINTS, type WordHint } from './hints';

export interface FamilyWord {
  base: string;
  en: string;
  learned: boolean;
}

export interface WordNotes {
  /** The other words of its family, in the family's order. */
  family: FamilyWord[];
  familyNote: string | null;
  hint: WordHint | null;
  bridge: Bridge | null;
  /** Words that look like it but mean something else, to tell apart (decision 219). */
  lookAlikes: FamilyWord[];
}

/** Look-alikes shown at most. */
const MAX_LOOK_ALIKES = 4;

/** True when the word has a family, a hint or a bridge to show. */
export const hasWordNotes = (item: Item) =>
  item.source !== 'learner' &&
  (familyOf(item.base) !== null || item.base in HINTS || item.base in BRIDGES);

const norm = (s: string) => s.toLowerCase().replaceAll('’', "'");

export async function loadWordNotes(item: Item, d: KinyaDb = db): Promise<WordNotes> {
  const family = familyOf(item.base);
  const [items, reviews] = await Promise.all([d.items.toArray(), d.review_items.toArray()]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const words = items.filter((i) => i.kind === 'word' && !i.retired);
  const byBase = new Map(words.map((i) => [i.base, i]));
  const inFamily = new Set(family?.words ?? [item.base]);
  // One letter apart (umwana, umwaka), or the same stem by chance (itara, intara).
  const stem = itemStem(item.base, item.word_type, item.noun_class);
  const base = norm(item.base);
  const lookAlikes = words
    .filter((w) => !inFamily.has(w.base) && w.id !== item.id && !w.base.includes(' '))
    .filter((w) => norm(w.en) !== norm(item.en))
    .filter(
      (w) =>
        (base.length >= 3 && oneApart(base, norm(w.base))) ||
        (stem !== null && stem.length >= 3 && itemStem(w.base, w.word_type, w.noun_class) === stem),
    )
    .sort((a, b) => Number(learned.has(b.id)) - Number(learned.has(a.id)) || a.rank - b.rank)
    .slice(0, MAX_LOOK_ALIKES)
    .map((w) => ({ base: w.base, en: w.en, learned: learned.has(w.id) }));
  return {
    family: (family?.words ?? [])
      .filter((b) => b !== item.base)
      .flatMap((b) => {
        const i = byBase.get(b);
        return i ? [{ base: b, en: i.en, learned: learned.has(i.id) }] : [];
      }),
    familyNote: family?.note ?? null,
    hint: HINTS[item.base] ?? null,
    bridge: BRIDGES[item.base] ?? null,
    lookAlikes,
  };
}
