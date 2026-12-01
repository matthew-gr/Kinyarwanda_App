import { describe, expect, it } from 'vitest';
import { newModules, wordGate } from './unlocks';

describe('modules opening one after another', () => {
  it('waits for words before Conversations, the Verb Builder and the walk', () => {
    expect(wordGate('Conversations', 3)).toBe('Opens at 10 words learned (3 so far)');
    expect(wordGate('Conversations', 10)).toBeNull();
    expect(wordGate('Verb Builder', 24)).toContain('25');
    expect(wordGate('Nyamirambo Walk', 50)).toBeNull();
    expect(wordGate('Learn', 0)).toBeNull();
  });
  it('calls a module new once it opens after the first visit, until it is opened', () => {
    expect(newModules(['Learn', 'Review'], [])).toEqual([]);
    expect(newModules(['Learn', 'Review', 'Conversations'], ['Learn', 'Review'])).toEqual([
      'Conversations',
    ]);
  });
});
