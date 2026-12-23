// The Kinyarwanda Cousins pairs (decision 315) against the two courses they join.

import { describe, expect, it } from 'vitest';
import kinyarwanda from './seed/content.json';
import swahili from './seed/sw/content.json';
import { COUSINS, FALSE_FRIENDS } from './cousins';

const words = (seed: { items: { kind: string; base: string; retired: boolean }[] }) =>
  new Set(seed.items.filter((i) => i.kind === 'word' && !i.retired).map((i) => i.base));
const sw = words(swahili);
const rw = words(kinyarwanda);

describe('Kinyarwanda Cousins pairs', () => {
  it('names a word of each course for every pair and false friend', () => {
    for (const p of COUSINS) {
      expect(sw.has(p.sw), p.sw).toBe(true);
      expect(rw.has(p.rw), p.rw).toBe(true);
    }
    for (const f of FALSE_FRIENDS) {
      expect(sw.has(f.sw), f.sw).toBe(true);
      expect(rw.has(f.rw), f.rw).toBe(true);
    }
  });

  it('teaches each Swahili word once, and every family has two words or more', () => {
    const seen = new Set<string>();
    for (const p of COUSINS) {
      expect(seen.has(p.sw), p.sw).toBe(false);
      seen.add(p.sw);
    }
    const families = new Map<string, number>();
    for (const p of COUSINS)
      if (p.family) families.set(p.family, (families.get(p.family) ?? 0) + 1);
    for (const [family, n] of families) expect(n, family).toBeGreaterThanOrEqual(2);
  });

  it('names a sound rule for every related pair', () => {
    for (const p of COUSINS) if (p.kind === 'related') expect(p.rule, p.sw).toBeDefined();
  });
});
