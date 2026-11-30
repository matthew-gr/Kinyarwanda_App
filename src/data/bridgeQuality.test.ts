import { describe, expect, it } from 'vitest';
import { BRIDGES } from './bridges';
import { bridgeQuality } from './bridgeQuality';
import QUALITY from './bridges/quality.json';

describe('bridge quality', () => {
  it('scores every bridge sentence, and only those, from 1 to 5', () => {
    expect(Object.keys(QUALITY).sort()).toEqual(Object.keys(BRIDGES).sort());
    for (const [base, b] of Object.entries(BRIDGES)) {
      const q = bridgeQuality(base);
      for (const lang of ['en', 'de'] as const) {
        if (b[lang]) expect(q?.[lang], `${base} ${lang}`).toBeGreaterThanOrEqual(1);
        else expect(q?.[lang], `${base} ${lang}`).toBeUndefined();
        if (q?.[lang]) expect(q[lang]).toBeLessThanOrEqual(5);
      }
    }
  });
});
