// The learner's nouns for the elision exercise (decision 221): each learned noun's singular
// and plural, with the class its prefix shows; and the owners it can belong to.

import { OF, type ElisionNoun, type Owner } from '../engine/elision';
import { wordShape } from '../engine/morphology';
import { db, type KinyaDb } from './db';

/** Who can own things in the questions, with the English possessive. */
export const OWNERS: readonly Owner[] = [
  { text: 'umwana', en: 'the child’s' },
  { text: 'umugabo', en: 'the man’s' },
  { text: 'umugore', en: 'the woman’s' },
  { text: 'umwarimu', en: 'the teacher’s' },
  { text: 'umuganga', en: 'the doctor’s' },
  { text: 'umuturanyi', en: 'the neighbour’s' },
  { text: 'umushyitsi', en: 'the guest’s' },
  { text: 'inshuti', en: 'the friend’s' },
  { text: 'mama', en: 'mum’s' },
  { text: 'papa', en: 'dad’s' },
  { text: 'Imana', en: 'God’s' },
  { text: 'Yesu', en: 'Jesus’s' },
];

/** People to join with "and". */
export const PEOPLE = [
  { text: 'mama', en: 'mum' },
  { text: 'papa', en: 'dad' },
  { text: 'umwana', en: 'the child' },
  { text: 'inshuti', en: 'the friend' },
] as const;

export async function loadElisionNouns(d: KinyaDb = db): Promise<ElisionNoun[]> {
  const [items, forms, reviews] = await Promise.all([
    d.items.toArray(),
    d.item_forms.toArray(),
    d.review_items.toArray(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const byId = new Map(
    items
      .filter(
        (i) =>
          i.kind === 'word' &&
          !i.retired &&
          i.word_type === 'noun' &&
          i.noun_class !== null &&
          learned.has(i.id),
      )
      .map((i) => [i.id, i]),
  );
  const out: ElisionNoun[] = [];
  for (const f of forms) {
    const item = byId.get(f.item_id);
    if (!item || f.retired || f.text.includes(' ')) continue;
    if (!f.is_base && f.number !== 'plural') continue;
    const shape = wordShape({
      text: f.text,
      base: item.base,
      wordType: 'noun',
      nounClass: item.noun_class,
      number: f.number,
    });
    if (shape?.nounClass && shape.nounClass in OF)
      out.push({
        text: f.text,
        en: f.en,
        nounClass: shape.nounClass,
        // Class 9 with an ama- plural (isakoshi): mu sakoshi or mu isakoshi, to be checked.
        ...(shape.nounClass === '9' && item.noun_class === '9/6'
          ? { unsureAfterLocative: true }
          : {}),
      });
  }
  return out;
}
