import { describe, expect, it } from 'vitest';
import { newModules, UNLOCK_AT, wordGate } from './unlocks';

describe('modules opening one after another', () => {
  it('waits for words before each module but Learn and Review', () => {
    expect(wordGate('Conversations', 3)).toBe('Opens at 50 words learned (3 so far)');
    expect(wordGate('Conversations', 50)).toBeNull();
    expect(wordGate('Verb Builder', 149)).toContain('150');
    expect(wordGate('Nyamirambo Walk', 600)).toBeNull();
    expect(wordGate('Learn', 0)).toBeNull();
    expect(wordGate('Review', 0)).toBeNull();
  });

  it('opens at most three modules in any hundred words', () => {
    const bands = new Map<number, number>();
    for (const at of Object.values(UNLOCK_AT)) {
      const band = Math.floor(at / 100);
      bands.set(band, (bands.get(band) ?? 0) + 1);
    }
    // Learn and Review open at 0, in the first hundred.
    bands.set(0, (bands.get(0) ?? 0) + 2);
    for (const [band, n] of bands)
      expect(n, `${band * 100}–${band * 100 + 99}`).toBeLessThanOrEqual(3);
  });

  it('calls a module new once it opens after the first visit, until it is opened', () => {
    expect(newModules(['Learn', 'Review'], [])).toEqual([]);
    expect(newModules(['Learn', 'Review', 'Conversations'], ['Learn', 'Review'])).toEqual([
      'Conversations',
    ]);
  });
});
