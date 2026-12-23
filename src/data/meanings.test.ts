// Decision 312: Swahili learned from Kinyarwanda.

import { describe, expect, it } from 'vitest';
import { buildQuestion, type RecallPrompt } from '../engine/quickRecall';
import type { Rng } from '../engine/random';
import { searchScore } from '../engine/search';
import type { Item, ItemForm } from '../engine/types';
import type { Verb, VerbForm } from '../engine/verbs';
import type { KinyaDb } from './db';
import { learnFromChoices, readLearnFrom, setLearnFrom } from './learnFrom';
import {
  formWithMeaning,
  hasOtherMeaning,
  showLearnFromMeanings,
  verbFormWithMeaning,
  verbWithMeaning,
  withMeaning,
  type MeaningTable,
} from './meanings';
import table from './seed/sw/kinyarwanda.json';
import swahili from './seed/sw/content.json';
import swVerbs from './seed/sw/verbs.json';

const meanings = table as MeaningTable;
const items = swahili.items as Item[];
const forms = swahili.item_forms as ItemForm[];
const byBase = new Map(items.map((i) => [i.base, i]));

describe('the Kinyarwanda meanings of the Swahili course', () => {
  it('covers nearly every word and phrase, and only real rows', () => {
    const ids = new Set(items.map((i) => i.id));
    const formIds = new Set(forms.map((f) => f.id));
    expect(Object.keys(meanings.items).every((id) => ids.has(id))).toBe(true);
    expect(Object.keys(meanings.forms).every((id) => formIds.has(id))).toBe(true);
    expect(Object.keys(meanings.items).length / items.length).toBeGreaterThan(0.9);
    for (const t of Object.values(meanings)) {
      if (typeof t !== 'object') continue;
      for (const v of Object.values(t as Record<string, string>)) expect(v.trim()).toBe(v);
    }
  });

  it('gives common words the Kinyarwanda word, and plurals the plural', () => {
    const meaning = (base: string) => meanings.items[byBase.get(base)!.id];
    expect(meaning('jambo')).toBe('muraho');
    expect(meaning('kitabu')).toBe('igitabo');
    expect(meaning('kucheza')).toBe('gukina');
    expect(meaning('shamba')).toBe('umurima');
    const plural = forms.find((f) => f.item_id === byBase.get('kitabu')!.id && !f.is_base)!;
    expect(meanings.forms[plural.id]).toBe('ibitabo');
  });

  it('gives the Verb Builder’s words the Kinyarwanda word of the same person and tense', () => {
    const verbs = swVerbs.verbs as Verb[];
    const play = verbs.find((v) => v.infinitive === 'kucheza')!;
    expect(meanings.verbs[play.id]).toBe('gukina');
    const ninacheza = (swVerbs.verb_forms as VerbForm[]).find((f) => f.word === 'ninacheza')!;
    expect(meanings.verb_forms[ninacheza.id]).toBe('ndakina');
    expect(Object.keys(meanings.verb_forms).length / swVerbs.verb_forms.length).toBeGreaterThan(
      0.9,
    );
  });
});

describe('rows with meanings', () => {
  const t: MeaningTable = {
    items: { a: 'igitabo' },
    forms: { f: 'ibitabo' },
    verbs: { v: 'gukina' },
    verb_forms: { w: 'ndakina' },
  };
  const item = { id: 'a', en: 'book' } as Item;

  it('swap the meaning and keep the English', () => {
    expect(withMeaning(item, t)).toMatchObject({ en: 'igitabo', english: 'book' });
    expect(hasOtherMeaning(withMeaning(item, t))).toBe(true);
    const other = { id: 'b', en: 'pen' } as Item;
    expect(withMeaning(other, t)).toBe(other);
    expect(hasOtherMeaning(other)).toBe(false);
    expect(withMeaning(undefined, t)).toBeUndefined();
    expect(formWithMeaning({ id: 'f', en: 'books' } as ItemForm, t).en).toBe('ibitabo');
    expect(verbWithMeaning({ id: 'v', en: 'to play' } as Verb, t).en).toBe('gukina');
    expect(verbFormWithMeaning({ id: 'w', en: 'I play' } as VerbForm, t).en).toBe('ndakina');
  });

  it('come out of the database once its reading is hooked, and not without a table', () => {
    const hooks: Record<string, (x: unknown) => unknown> = {};
    const table = (name: string) => ({
      hook: (_: string, fn: (x: unknown) => unknown) => (hooks[name] = fn),
    });
    const d = { items: table('items'), item_forms: table('forms') } as unknown as KinyaDb;
    showLearnFromMeanings(d, { items: {}, forms: {}, verbs: {}, verb_forms: {} });
    expect(hooks).toEqual({});
    showLearnFromMeanings(d, t);
    expect(hooks.items!(item)).toMatchObject({ en: 'igitabo' });
    expect(hooks.forms!(undefined)).toBeUndefined();
  });
});

describe('the learn-from setting', () => {
  it('offers Kinyarwanda only to Swahili learners', () => {
    expect(learnFromChoices('rw')).toEqual(['en']);
    expect(learnFromChoices('sw')).toEqual(['en', 'rw']);
  });

  it('is kept per course and ignores a choice the course doesn’t offer', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    };
    try {
      expect(readLearnFrom('sw')).toBe('en');
      setLearnFrom('rw', 'sw', false);
      expect(readLearnFrom('sw')).toBe('rw');
      setLearnFrom('rw', 'rw', false);
      expect(readLearnFrom('rw')).toBe('en');
      store.set('kinyarwanda.learn-from.rw', 'rw');
      expect(readLearnFrom('rw')).toBe('en');
    } finally {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});

describe('sections that read meanings', () => {
  it('Quick Recall keeps an English answer among English options', () => {
    const p = (id: string, en: string, english?: string): RecallPrompt => ({
      id,
      kind: 'word',
      text: id,
      en,
      ...(english ? { english } : {}),
      audio_path: null,
    });
    const answer = p('x', 'chips');
    const pool = [
      answer,
      p('a', 'igitabo', 'book'),
      p('b', 'amazi', 'water'),
      p('c', 'inka', 'cow'),
      p('d', 'pen'),
      p('e', 'cup'),
      p('f', 'door'),
    ];
    const q = buildQuestion(answer, pool, { next: () => 0.5 } as Rng);
    expect(q.options.sort()).toEqual(['chips', 'cup', 'door', 'pen']);
  });

  it('Search finds a word by its English when it shows Kinyarwanda', () => {
    const e = {
      id: 'a',
      kind: 'word',
      base: 'kitabu',
      en: 'igitabo',
      english: 'book',
      rank: 1,
      forms: [],
    };
    expect(searchScore(e, 'book')).toBeGreaterThan(0);
    expect(searchScore(e, 'igitabo')).toBeGreaterThan(0);
  });
});
