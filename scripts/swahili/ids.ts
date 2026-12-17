// Shared by the Swahili draft scripts (decision 296): stable IDs and syllable guides.

import { createHash } from 'node:crypto';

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
