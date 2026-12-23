import { describe, expect, it } from 'vitest';
import { classChoices, formClass } from './building';
import type { Item, ItemForm } from '../engine/types';

describe('the class to choose after a split (decision 317)', () => {
  const noun = { word_type: 'noun', noun_class: '9/6' } as Item;
  it('is the singular’s class, or the plural’s for a plural form', () => {
    expect(formClass(noun, { number: 'singular' } as ItemForm)).toBe('9');
    expect(formClass(noun, { number: 'plural' } as ItemForm)).toBe('6');
    expect(formClass({ word_type: 'verb', noun_class: null } as Item, {} as ItemForm)).toBeNull();
  });
  it('offers four classes, the right one among them, in order', () => {
    const c = classChoices('6');
    expect(c).toHaveLength(4);
    expect(c).toContain('6');
    expect([...c].sort((a, b) => Number(a) - Number(b))).toEqual(c);
  });
});
