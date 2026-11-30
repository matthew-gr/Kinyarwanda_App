import { describe, expect, it } from 'vitest';
import content from './seed/content.json';
import ORIGINS from './origins.json';
import { makeOrigins, type Origin } from './origins';

describe('origins', () => {
  it('links related words both ways', () => {
    const o = makeOrigins({
      urubyiruko: { how: 'From kwiruka.', related: ['kwiruka'] },
      kwiruka: { how: 'To run.' },
    });
    expect(o.related('kwiruka')).toEqual(['urubyiruko']);
    expect(o.related('urubyiruko')).toEqual(['kwiruka']);
    expect(o.how('kwiruka')).toBe('To run.');
    expect(o.how('nothing')).toBeNull();
  });

  it('describes course words only, and relates them to course words', () => {
    const bases = new Set(content.items.filter((i) => !i.retired).map((i) => i.base));
    for (const [base, o] of Object.entries(ORIGINS as Record<string, Origin>)) {
      expect(bases.has(base), base).toBe(true);
      expect(o.how.length, base).toBeGreaterThan(0);
      for (const r of o.related ?? []) expect(bases.has(r), `${base} → ${r}`).toBe(true);
    }
  });
});
