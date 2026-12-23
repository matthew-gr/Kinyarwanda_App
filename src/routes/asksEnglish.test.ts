// @vitest-environment jsdom
// Phrases asked from their English about every other time (decision 322).
import { describe, expect, it } from 'vitest';
import type { Item } from '../engine/types';
import { asksEnglish, isPhrase } from './cardText';

const item = (over: Partial<Item>) =>
  ({ kind: 'word', source: 'ai:claude', base: 'x', ...over }) as Item;

describe('asksEnglish', () => {
  it('asks phrases, the course’s and the learner’s own of several words, not words', () => {
    expect(isPhrase(item({ kind: 'phrase', base: 'Amakuru?' }))).toBe(true);
    expect(isPhrase(item({ source: 'learner', base: 'birahenze cyane' }))).toBe(true);
    expect(isPhrase(item({ source: 'learner', base: 'igitambaro' }))).toBe(false);
    expect(isPhrase(item({ base: 'amazi' }))).toBe(false);
  });

  it('asks about half the showings, the same way each time for one showing', () => {
    const phrase = item({ kind: 'phrase' });
    const ids = Array.from({ length: 200 }, () => crypto.randomUUID());
    const asked = ids.filter((id) => asksEnglish(phrase, id)).length;
    expect(asked).toBeGreaterThan(60);
    expect(asked).toBeLessThan(140);
    expect(ids.every((id) => asksEnglish(phrase, id) === asksEnglish(phrase, id))).toBe(true);
    expect(ids.some((id) => asksEnglish(item({}), id))).toBe(false);
  });
});
