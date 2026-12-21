import { describe, expect, it } from 'vitest';
import { meaningVariants } from './stems';

describe('finding a word by its meaning (decision 301)', () => {
  it('treats sick and ill as the same word', () => {
    expect(meaningVariants('to get sick')).toEqual(['to get sick', 'to get ill']);
    expect(meaningVariants('ill')).toEqual(['ill', 'sick']);
    expect(meaningVariants('illness')).toEqual(['illness', 'sickness']);
  });

  it('leaves other words, and words merely containing them, alone', () => {
    expect(meaningVariants('to bill')).toEqual(['to bill']);
    expect(meaningVariants('salt')).toEqual(['salt']);
  });
});
