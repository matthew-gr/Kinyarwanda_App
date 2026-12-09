import { describe, expect, it } from 'vitest';
import { focusWords, suggestedTopic } from './stories';

describe('story topic (decision 275)', () => {
  it('suggests the topic with the most learned words not met in a story', () => {
    const topics = new Map([
      ['food', { learned: 8, unmet: ['amata'] }],
      ['family', { learned: 3, unmet: ['mama', 'papa'] }],
    ]);
    expect(suggestedTopic(topics)).toBe('family');
  });

  it('falls back to the topic with the most learned words once all are met', () => {
    const topics = new Map([
      ['food', { learned: 8, unmet: [] }],
      ['family', { learned: 3, unmet: [] }],
    ]);
    expect(suggestedTopic(topics)).toBe('food');
    expect(suggestedTopic(new Map())).toBeNull();
  });

  it('asks for the topic’s unmet words first, then the oldest others', () => {
    expect(focusWords(['a', 'b', 'c'], ['c'])).toEqual(['c', 'a', 'b']);
    const many = Array.from({ length: 20 }, (_, i) => `w${i}`);
    expect(focusWords(many, [])).toHaveLength(10);
  });
});
