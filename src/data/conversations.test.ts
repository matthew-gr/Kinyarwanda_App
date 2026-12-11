import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConversationProgress, saveLevelResult } from './conversations';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('conversation progress', () => {
  it('keeps the fastest time of a run with every reply right', () => {
    expect(saveLevelResult('3', 1, 50).record).toBe(true);
    expect(saveLevelResult('3', 0.8, 20).record).toBe(false);
    expect(saveLevelResult('3', 1, 60).record).toBe(false);
    const r = saveLevelResult('3', 1, 40);
    expect(r.record).toBe(true);
    expect(r.progress.fastest['3']).toBe(40);
    expect(loadConversationProgress().best['3']).toBe(1);
  });

  it('moves progress saved before the new levels: 7 is gone, 8 is now 10', () => {
    store.set(
      'kinyarwanda.conversations',
      JSON.stringify({ best: { '6': 1, '7': 0.9, '8': 0.85, 'proverbs:2': 1 } }),
    );
    expect(loadConversationProgress().best).toEqual({ '6': 1, '10': 0.85, 'proverbs:2': 1 });
    // Once saved again, it isn't moved twice.
    saveLevelResult('7', 0.5);
    expect(loadConversationProgress().best).toEqual({
      '6': 1,
      '7': 0.5,
      '10': 0.85,
      'proverbs:2': 1,
    });
  });
});
