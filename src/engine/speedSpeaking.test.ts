import { describe, expect, it } from 'vitest';
import { rampMax, rampPool } from './speedSpeaking';
import { listeningSessionMs } from './numberListening';

describe('low numbers first (decision 310)', () => {
  const cards = [1, 2, 3, 4, 7, 10].map((n) => ({ id: `n${n}`, value: String(n) }));
  it('starts at 1 to 3 and adds one every 3 answers, up to 10', () => {
    expect(rampMax(0)).toBe(3);
    expect(rampMax(3)).toBe(4);
    expect(rampMax(30)).toBe(10);
    expect(rampPool(cards, 0).map((c) => c.value)).toEqual(['1', '2', '3']);
    expect(rampPool(cards, 3).map((c) => c.value)).toEqual(['1', '2', '3', '4']);
  });
  it('keeps a missed card, whatever its number', () => {
    expect(rampPool(cards, 0, new Set(['n7'])).map((c) => c.value)).toEqual(['1', '2', '3', '7']);
  });
});

describe('Number Listening sessions by level (decision 310)', () => {
  it('give long numbers more time', () => {
    expect(listeningSessionMs(1)).toBe(120_000);
    expect(listeningSessionMs(3)).toBe(180_000);
    expect(listeningSessionMs(5)).toBe(240_000);
    expect(listeningSessionMs(6)).toBe(240_000);
  });
});
