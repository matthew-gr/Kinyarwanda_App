// Builds src/data/seed/sw/content.json, the Swahili course's bundled snapshot (decision 293),
// from scripts/swahili/words.ts. IDs come from the Swahili text, so running it again keeps every
// row's ID: a learner's progress on a word survives a rebuild.
//
//   node scripts/swahili/draft-swahili.ts && npx prettier --write src/data/seed/sw/content.json
//
// Then write its migration: node scripts/content-sql.ts <file name> sw

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { bandFor } from '../../src/engine/vocabulary.ts';
import { SWAHILI_PHRASES, SWAHILI_WORDS } from './words.ts';

const OUT = new URL('../../src/data/seed/sw/content.json', import.meta.url);
/** The draft's date; the migration restamps rows still carrying it. */
const STAMP = '2026-12-16T00:00:00.000Z';
const SOURCE = 'ai:claude';

/** A name-based (version 5) UUID in a namespace of the Swahili course's own. */
const NAMESPACE = Buffer.from('5c0a3e2f9d6b4e1a8f7c2b4d6e8a0c1e', 'hex');
export function swahiliId(name: string): string {
  const hash = createHash('sha1').update(NAMESPACE).update(name, 'utf8').digest();
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const h = hash.subarray(0, 16).toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Swahili syllables, joined with underscores: open syllables like Kinyarwanda's, except that
 * m before a consonant other than b or w is a syllable of its own (m_to_to, m_ti), as is n
 * before ch, t, s or n at the start of a word (n_chi, n_ne). The apostrophe of ng’ stays.
 */
export function swahiliSyllables(text: string): string {
  return text
    .split(/\s+/)
    .map((w) => {
      let letters = w
        .toLowerCase()
        .replaceAll('’', "'")
        .replace(/[^a-z']/g, '');
      const parts: string[] = [];
      const syllabic = /^m(?=[^aeiouwby'])|^n(?=ch|t|s|n)/.exec(letters);
      if (syllabic) {
        parts.push(syllabic[0]);
        letters = letters.slice(1);
      }
      const open = letters.match(/[^aeiou]*[aeiou]/g) ?? [];
      const tail = letters.slice(open.join('').length);
      parts.push(...open);
      if (tail) {
        if (parts.length === 0) parts.push(tail);
        else parts[parts.length - 1] += tail;
      }
      return parts.join('_').replaceAll("'", '’');
    })
    .filter(Boolean)
    .join(' ');
}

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

SWAHILI_WORDS.forEach((w, i) => {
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
        'Swahili course (decision 293). AI DRAFT, not yet checked by a Swahili speaker. Built by scripts/swahili/draft-swahili.ts; edit words.ts there, not this file. The `rw` fields of examples and breakdowns hold the Swahili.',
      items,
      item_forms: forms,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${items.length} items and ${forms.length} forms`);
