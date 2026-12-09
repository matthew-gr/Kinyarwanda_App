import { describe, expect, it } from 'vitest';
import { keepSnapshot } from './keepSnapshot';

describe('rebuilding a seed snapshot (decision 279)', () => {
  it('keeps the snapshot’s rows as fixed, and rows the script did not build', () => {
    const old = [
      { id: 'a', base: 'inka', emoji: '🐄' },
      { id: 'b', base: 'umugani', emoji: null },
    ];
    const built = [
      { id: 'a', base: 'inka (draft)', tier: 1 },
      { id: 'c', base: 'new', tier: 2 },
    ];
    type Row = { id: string; base: string; emoji?: string | null; tier?: number };
    const out = keepSnapshot<Row>(built, old);
    expect(out.rows).toEqual([
      { id: 'a', base: 'inka', emoji: '🐄', tier: 1 },
      { id: 'c', base: 'new', tier: 2 },
      { id: 'b', base: 'umugani', emoji: null },
    ]);
    expect(out.kept.map((r) => r.id)).toEqual(['b']);
  });
});
