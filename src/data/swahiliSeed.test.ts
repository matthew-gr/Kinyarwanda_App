// The Swahili course's bundled snapshot (decision 296), built by scripts/swahili/draft-swahili.ts.

import { describe, expect, it } from 'vitest';
import type { Item, ItemForm } from '../engine/types';
import { bandFor, TOPICS } from '../engine/vocabulary';
import kinyarwanda from './seed/content.json';
import swahili from './seed/sw/content.json';

const items = swahili.items as Item[];
const forms = swahili.item_forms as ItemForm[];

describe('Swahili course snapshot', () => {
  it('has the 2,000 most common words, and everyday phrases', () => {
    const words = items.filter((i) => i.kind === 'word');
    expect(words).toHaveLength(2000);
    expect(items.filter((i) => i.kind === 'phrase').length).toBeGreaterThanOrEqual(50);
    expect(words.map((w) => w.rank)).toEqual(words.map((_, i) => i + 1));
    for (const i of items) expect(i.tier).toBe(bandFor(i.rank).number);
  });

  it('marks every row Swahili and an unchecked AI draft', () => {
    for (const r of [...items, ...forms]) {
      expect(r.language).toBe('sw');
      expect(r.status).toBe('ai_draft');
    }
  });

  it('gives each item one base form and keeps its IDs apart from Kinyarwanda’s', () => {
    const ids = new Set(items.map((i) => i.id));
    for (const i of items)
      expect(forms.filter((f) => f.item_id === i.id && f.is_base)).toHaveLength(1);
    for (const f of forms) expect(ids.has(f.item_id)).toBe(true);
    const all = [...items, ...forms].map((r) => r.id);
    expect(new Set(all).size).toBe(all.length);
    const rw = new Set([
      ...(kinyarwanda.items as Item[]).map((i) => i.id),
      ...(kinyarwanda.item_forms as ItemForm[]).map((f) => f.id),
    ]);
    expect(all.filter((id) => rw.has(id))).toEqual([]);
  });

  it('tags words with the course’s topics and has an example for each', () => {
    const topics = new Set<string>(TOPICS.map((t) => t.key));
    for (const w of items.filter((i) => i.kind === 'word')) {
      expect(topics.has(w.tags![0]!)).toBe(true);
      expect(w.example?.rw).toBeTruthy();
      expect(w.example?.en).toBeTruthy();
    }
  });

  it('has no two words with the same Swahili', () => {
    const bases = items.filter((i) => i.kind === 'word').map((i) => i.base.toLowerCase());
    expect(new Set(bases).size).toBe(bases.length);
  });
});
