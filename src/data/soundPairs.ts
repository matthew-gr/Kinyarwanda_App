// The course's sound pairs for this learner (decision 210): every course word with its base
// form's recording, and whether it is learned.

import { findPairs, type PairWord, type SoundPair } from '../engine/soundPairs';
import { isAudioWrong } from './audioChecks';
import { confusions } from './confusions';
import { db, type KinyaDb } from './db';

export async function loadSoundPairs(d: KinyaDb = db): Promise<SoundPair[]> {
  const [items, forms, reviews] = await Promise.all([
    d.items.toArray(),
    d.item_forms.toArray(),
    d.review_items.toArray(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const formById = new Map(forms.filter((f) => !f.retired).map((f) => [f.id, f]));
  const baseForm = new Map(forms.filter((f) => f.is_base && !f.retired).map((f) => [f.item_id, f]));
  const words: PairWord[] = items
    .filter((i) => i.kind === 'word' && !i.retired)
    .map((i) => {
      const f = baseForm.get(i.id);
      return {
        itemId: i.id,
        text: i.base,
        en: i.en,
        audioPath: f?.audio_path && !isAudioWrong(f.id) ? f.audio_path : null,
        learned: learned.has(i.id),
      };
    });
  // Pairs the learner said they confused, one letter apart or not (decision 223).
  const byId = new Map(words.map((w) => [w.itemId, w]));
  const pairs = findPairs(words);
  // In the forms that were mixed up, when the learner said which (decision 250).
  const inForm = (w: PairWord, formId: string | undefined): PairWord => {
    const f = formId ? formById.get(formId) : undefined;
    if (!f || f.item_id !== w.itemId || f.is_base) return w;
    return {
      ...w,
      text: f.text,
      en: f.en,
      audioPath: f.audio_path && !isAudioWrong(f.id) ? f.audio_path : null,
    };
  };
  for (const c of confusions()) {
    const plainA = byId.get(c.itemId);
    const plainB = byId.get(c.withId);
    if (!plainA || !plainB) continue;
    const a = inForm(plainA, c.formId);
    const b = inForm(plainB, c.withFormId);
    if (a !== plainA || b !== plainB) {
      pairs.push({ a, b, confused: true });
      continue;
    }
    const found = pairs.find(
      (p) =>
        (p.a.itemId === a.itemId && p.b.itemId === b.itemId) ||
        (p.a.itemId === b.itemId && p.b.itemId === a.itemId),
    );
    if (found) found.confused = true;
    else pairs.push({ a, b, confused: true });
  }
  return pairs;
}
