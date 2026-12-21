// A word's family, memory hints and bridges, and the words it can be confused with, for the
// panel under its card (decisions 208, 211 and 219).

import { itemStem } from '../engine/morphology';
import { oneApart } from '../engine/soundPairs';
import type { Item } from '../engine/types';
import { BRIDGES, type Bridge } from './bridges';
import { db, type KinyaDb } from './db';
import { familyOf, HINTS, type WordHint } from './hints';
import { loadOrigins } from './origins';
import { hasFeature } from './language';

export interface FamilyWord {
  itemId: string;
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
  /** How the word is built and where it comes from (decision 225). */
  origin: string | null;
  /** Words that look like it but mean something else, to tell apart (decision 219). */
  lookAlikes: LookAlike[];
}

/** A word that looks like the card's, in the form that looks alike (decision 223). */
export interface LookAlike {
  itemId: string;
  /** The form that looks alike: the word, or its plural. */
  text: string;
  en: string;
  learned: boolean;
}

/** Look-alikes shown at most. */
const MAX_LOOK_ALIKES = 4;

/** True when the word has a family, a hint or a bridge to show. */
export const hasWordNotes = (item: Item) =>
  item.source !== 'learner' &&
  // Families, hints and bridges are written for Kinyarwanda words (decision 296).
  hasFeature('wordNotes') &&
  (familyOf(item.base) !== null || item.base in HINTS || item.base in BRIDGES);

const norm = (s: string) => s.toLowerCase().replaceAll('’', "'");

export async function loadWordNotes(item: Item, d: KinyaDb = db): Promise<WordNotes> {
  const family = familyOf(item.base);
  const [items, reviews, forms, origins] = await Promise.all([
    d.items.toArray(),
    d.review_items.toArray(),
    d.item_forms.toArray(),
    loadOrigins(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const words = items.filter((i) => i.kind === 'word' && !i.retired);
  const byBase = new Map(words.map((i) => [i.base, i]));
  // The hand-made family, then words sharing the root by derivation (decision 225).
  const familyWords = [
    ...new Set([...(family?.words ?? []), ...origins.related(item.base)]),
  ].filter((b) => b !== item.base);
  const inFamily = new Set([item.base, ...familyWords]);
  // A noun's plural counts too (learner feedback, 30 November): abana looks like abama.
  const plurals = new Map<string, { text: string; en: string }>();
  for (const f of forms)
    if (f.number === 'plural' && !f.retired) plurals.set(f.item_id, { text: f.text, en: f.en });
  const textsOf = (i: Item) => {
    const out = [{ text: i.base, en: i.en }];
    const p = plurals.get(i.id);
    if (p && p.text !== i.base) out.push(p);
    return out;
  };
  const mine = textsOf(item).map((t) => norm(t.text));
  // One letter apart (umwana, umwaka), or the same stem by chance (itara, intara).
  const stem = itemStem(item.base, item.word_type, item.noun_class);
  const lookAlikes: (LookAlike & { rank: number })[] = [];
  for (const w of words) {
    if (inFamily.has(w.base) || w.id === item.id || w.base.includes(' ')) continue;
    if (norm(w.en) === norm(item.en)) continue;
    const near = textsOf(w).find((t) =>
      mine.some((m) => m.length >= 3 && oneApart(m, norm(t.text))),
    );
    const sameStem =
      stem !== null && stem.length >= 3 && itemStem(w.base, w.word_type, w.noun_class) === stem;
    if (!near && !sameStem) continue;
    const shown = near ?? { text: w.base, en: w.en };
    lookAlikes.push({
      itemId: w.id,
      text: shown.text,
      en: shown.en,
      learned: learned.has(w.id),
      rank: w.rank,
    });
  }
  lookAlikes.sort((a, b) => Number(b.learned) - Number(a.learned) || a.rank - b.rank);
  return {
    family: familyWords.flatMap((b) => {
      const i = byBase.get(b);
      return i ? [{ itemId: i.id, base: b, en: i.en, learned: learned.has(i.id) }] : [];
    }),
    familyNote: family?.note ?? null,
    hint: HINTS[item.base] ?? null,
    bridge: BRIDGES[item.base] ?? null,
    origin: origins.how(item.base),
    lookAlikes: lookAlikes
      .slice(0, MAX_LOOK_ALIKES)
      .map(({ itemId, text, en, learned: l }) => ({ itemId, text, en, learned: l })),
  };
}

/** Search results shown at most. */
const MAX_FOUND = 5;

/**
 * English words a search treats as the same (learner feedback of 21 December: "to get sick" did
 * not find kurwara, "to fall ill"). Each query is also tried with one swapped for another.
 */
const SAME_WORDS: readonly (readonly string[])[] = [
  ['sick', 'ill'],
  ['sickness', 'illness'],
];

/** The query, and the query with each of its words swapped for one treated as the same. */
export function meaningVariants(q: string): string[] {
  const out = new Set([q]);
  for (const group of SAME_WORDS)
    for (const w of group) {
      const re = new RegExp(`\\b${w}\\b`, 'g');
      if (!re.test(q)) continue;
      for (const other of group) if (other !== w) out.add(q.replace(re, other));
    }
  return [...out];
}

/**
 * Course words whose English holds `query` as a word or the start of one (decision 223: find the
 * word you took this one for, by its meaning), sick and ill alike (decision 301). Learned words
 * first.
 */
export async function findByMeaning(
  query: string,
  exceptId: string,
  d: KinyaDb = db,
): Promise<LookAlike[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const [items, reviews] = await Promise.all([d.items.toArray(), d.review_items.toArray()]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const res = meaningVariants(q).map(
    (v) => new RegExp(`(^|[^a-z])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'),
  );
  return (
    items
      // By its meaning or by the word itself (learner feedback of 10 December).
      .filter(
        (i) =>
          i.kind === 'word' &&
          !i.retired &&
          i.id !== exceptId &&
          (res.some((re) => re.test(i.en)) || (q.length >= 3 && i.base.toLowerCase().includes(q))),
      )
      .sort((a, b) => Number(learned.has(b.id)) - Number(learned.has(a.id)) || a.rank - b.rank)
      .slice(0, MAX_FOUND)
      .map((i) => ({ itemId: i.id, text: i.base, en: i.en, learned: learned.has(i.id) }))
  );
}
