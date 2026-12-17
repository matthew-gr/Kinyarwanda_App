// Builds src/data/seed/sw/content.json, the Swahili course's bundled snapshot (decision 296),
// from scripts/swahili/words.ts. IDs come from the Swahili text, so running it again keeps every
// row's ID: a learner's progress on a word survives a rebuild.
//
//   node scripts/swahili/draft-swahili.ts && npx prettier --write src/data/seed/sw/content.json
//
// Then write its migration: node scripts/content-sql.ts <file name> sw

import { writeFileSync } from 'node:fs';
import { bandFor } from '../../src/engine/vocabulary.ts';
import { swahiliId, swahiliSyllables } from './ids.ts';
import { SWAHILI_PHRASES, SWAHILI_WORDS, type SwahiliWord } from './words.ts';
import { CHUNK_1 } from './common-chunk1.ts';
import { CHUNK_2 } from './common-chunk2.ts';
import { CHUNK_3 } from './common-chunk3.ts';
import { CHUNK_4 } from './common-chunk4.ts';
import { CHUNK_5 } from './common-chunk5.ts';
import { CHUNK_6 } from './common-chunk6.ts';
import { EXTRA } from './common-extra.ts';

/** How many words the course has: Common 100 to Common 2000, like the Kinyarwanda course. */
const WORD_COUNT = 2000;

/**
 * The words in rank order: the first 200, then ranks 201 to 2000 following the Kinyarwanda
 * course's meanings, then more everyday words to make up the 2,000. A word already used keeps
 * its first place; later repeats are dropped, so the ranks stay one per word.
 */
function rankedWords(): SwahiliWord[] {
  const seen = new Set<string>();
  const out: SwahiliWord[] = [];
  let dropped = 0;
  for (const w of [
    SWAHILI_WORDS,
    CHUNK_1,
    CHUNK_2,
    CHUNK_3,
    CHUNK_4,
    CHUNK_5,
    CHUNK_6,
    EXTRA,
  ].flat()) {
    const key = w.base.toLowerCase();
    if (seen.has(key)) {
      dropped += 1;
      continue;
    }
    seen.add(key);
    out.push(w);
  }
  if (out.length < WORD_COUNT)
    throw new Error(`Only ${out.length} words; add more to common-extra.ts`);
  console.log(`${dropped} repeats dropped; ${out.length - WORD_COUNT} spare words not used`);
  return out.slice(0, WORD_COUNT);
}

const OUT = new URL('../../src/data/seed/sw/content.json', import.meta.url);
/** The draft's date; the migration restamps rows still carrying it. */
const STAMP = '2026-12-16T00:00:00.000Z';
const SOURCE = 'ai:claude';

interface Row {
  [key: string]: unknown;
}

const items: Row[] = [];
const forms: Row[] = [];

const form = (itemId: string, key: string, text: string, en: string, extra: Row): Row => ({
  id: swahiliId(`form:${key}`),
  item_id: itemId,
  number: null,
  person: null,
  tense: null,
  verb_level: null,
  is_base: false,
  audio_path: null,
  audio_source: null,
  text,
  en,
  status: 'ai_draft',
  source: SOURCE,
  updated_at: STAMP,
  retired: false,
  language: 'sw',
  ...extra,
});

rankedWords().forEach((w, i) => {
  const rank = i + 1;
  const id = swahiliId(`word:${w.base}`);
  items.push({
    id,
    kind: 'word',
    base: w.base,
    en: w.en,
    word_type: w.type,
    noun_class: w.cls,
    pronunciation: swahiliSyllables(w.base),
    example: { rw: w.example.sw, en: w.example.en },
    breakdown: null,
    rank,
    tier: bandFor(rank).number,
    tags: [w.tag],
    picturable: w.emoji !== null && w.type !== 'other',
    status: 'ai_draft',
    source: SOURCE,
    updated_at: STAMP,
    retired: false,
    emoji: w.emoji,
    language: 'sw',
  });
  const number = w.type === 'noun' && w.plural ? 'singular' : null;
  forms.push(form(id, `${w.base}:base`, w.base, w.en, { is_base: true, number }));
  if (w.type === 'noun' && w.plural) {
    forms.push(form(id, `${w.base}:plural`, w.plural, w.pluralEn ?? w.en, { number: 'plural' }));
  }
});

SWAHILI_PHRASES.forEach((p, i) => {
  const rank = i + 1;
  const id = swahiliId(`phrase:${p.base}`);
  items.push({
    id,
    kind: 'phrase',
    base: p.base,
    en: p.en,
    word_type: 'other',
    noun_class: null,
    pronunciation: swahiliSyllables(p.base),
    example: null,
    breakdown: p.breakdown ? p.breakdown.map(([rw, en]) => ({ rw, en })) : null,
    rank,
    tier: bandFor(rank).number,
    tags: [],
    picturable: false,
    status: 'ai_draft',
    source: SOURCE,
    updated_at: STAMP,
    retired: false,
    emoji: p.emoji,
    language: 'sw',
  });
  forms.push(form(id, `${p.base}:base`, p.base, p.en, { is_base: true }));
});

const ids = new Set([...items, ...forms].map((r) => r.id));
if (ids.size !== items.length + forms.length) throw new Error('Two rows share an ID');

writeFileSync(
  OUT,
  JSON.stringify(
    {
      _note:
        'Swahili course (decision 296). AI DRAFT, not yet checked by a Swahili speaker. Built by scripts/swahili/draft-swahili.ts; edit words.ts there, not this file. The `rw` fields of examples and breakdowns hold the Swahili.',
      items,
      item_forms: forms,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${items.length} items and ${forms.length} forms`);
