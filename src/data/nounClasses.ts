// The learner's nouns for Noun Classes (decision 212): learned nouns with a class, and their
// plural where it is a different word.

import { TYPING_OPENS_AT, type ClassNoun } from '../engine/nounClasses';
import { perLanguageKey } from './language';
import { db, type KinyaDb } from './db';

export async function loadClassNouns(d: KinyaDb = db): Promise<ClassNoun[]> {
  const [items, forms, reviews] = await Promise.all([
    d.items.toArray(),
    d.item_forms.toArray(),
    d.review_items.toArray(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const plural = new Map(
    forms.filter((f) => f.number === 'plural' && !f.retired).map((f) => [f.item_id, f]),
  );
  return items
    .filter(
      (i) =>
        i.kind === 'word' &&
        !i.retired &&
        i.word_type === 'noun' &&
        i.noun_class !== null &&
        learned.has(i.id),
    )
    .map((i) => ({
      itemId: i.id,
      base: i.base,
      en: i.en,
      nounClass: i.noun_class!,
      plural: plural.get(i.id)?.text ?? null,
      // Its English, for "three books" and "my books" (decision 246).
      pluralEn: plural.get(i.id)?.en ?? null,
    }));
}

/**
 * The typing level (decision 311): `open` once a session with choices goes well, and `on` when
 * the learner types the answers. It turns on as it opens; the start screen switches it.
 */
export interface ClassTyping {
  open: boolean;
  on: boolean;
}

const typingKey = () => perLanguageKey('kinyarwanda.noun-classes-typing');

export function loadClassTyping(): ClassTyping {
  try {
    const v = JSON.parse(localStorage.getItem(typingKey()) ?? 'null') as ClassTyping | null;
    return { open: !!v?.open, on: !!v?.open && !!v.on };
  } catch {
    return { open: false, on: false };
  }
}

export function saveClassTyping(t: ClassTyping): void {
  try {
    localStorage.setItem(typingKey(), JSON.stringify(t));
  } catch {
    // Storage can be blocked: the level is then chosen again each visit.
  }
}

/** After a session: one with choices this good opens typing, and turns it on. */
export function noteClassSession(right: number, total: number, typed: boolean): ClassTyping {
  const now = loadClassTyping();
  if (typed || now.open || total === 0 || right / total < TYPING_OPENS_AT) return now;
  const next = { open: true, on: true };
  saveClassTyping(next);
  return next;
}
