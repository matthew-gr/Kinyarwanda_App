import { beforeEach, describe, expect, it, vi } from 'vitest';
import { heldBack, heldToday, releaseHeld } from './backlog';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('reviews held for later days (decisions 291 and 300)', () => {
  const now = new Date(2026, 11, 21, 10).getTime();
  const old = new Date(2026, 10, 1).getTime();
  const refs = Array.from({ length: 130 }, (_, i) => ({ itemId: `i${i}`, dueAt: old + i }));

  it('holds back what is over a day’s share, and brings it all back on request', () => {
    expect(heldBack(refs, now).size).toBe(30);
    expect(heldToday(now)).toBe(30);
    releaseHeld(now);
    expect(heldToday(now)).toBe(0);
    expect(heldBack(refs, now).size).toBe(0);
  });

  it('plans afresh the next day', () => {
    heldBack(refs, now);
    releaseHeld(now);
    expect(heldBack(refs, now + 86_400_000).size).toBe(30);
  });
});
