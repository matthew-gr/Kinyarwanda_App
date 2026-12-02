import { describe, expect, it } from 'vitest';
import seed from './seed/connections.json';
import content from './seed/content.json';

describe('the drafted Connections pairs (decision 253)', () => {
  it('drafts its pairs between words the course has', () => {
    const bases = new Set(content.items.filter((i) => !i.retired).map((i) => i.base));
    for (const p of seed.pairs) {
      expect(bases.has(p.a), p.a).toBe(true);
      expect(bases.has(p.b), p.b).toBe(true);
      expect(['opposite', 'similar', 'action', 'reply', 'part']).toContain(p.kind);
    }
    expect(seed.source).toBe('ai:claude');
  });
});
