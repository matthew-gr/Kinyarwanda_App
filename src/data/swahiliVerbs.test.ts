// The Swahili Verb Builder's drafted verbs (decision 293), built by scripts/swahili/draft-verbs.ts.

import { afterEach, describe, expect, it } from 'vitest';
import { checkVerbs } from '../engine/verbCheck';
import { workedExamples } from '../engine/verbLevels';
import {
  formPieces,
  RW_GRAMMAR,
  setVerbGrammar,
  slotsForLevel,
  SW_GRAMMAR,
  verbGrammar,
  type Verb,
  type VerbForm,
} from '../engine/verbs';
import swahili from './seed/sw/verbs.json';
import kinyarwanda from './seed/verbs.json';

const verbs = swahili.verbs as Verb[];
const forms = swahili.verb_forms as VerbForm[];

const word = (infinitive: string, who: string, when: string, whom: string | null = null) => {
  const v = verbs.find((x) => x.infinitive === infinitive)!;
  return forms.find(
    (f) => f.verb_id === v.id && f.who === who && f.when === when && f.whom === whom && !f.family,
  )?.word;
};

afterEach(() => setVerbGrammar(RW_GRAMMAR));

describe('the Swahili verb table', () => {
  it('passes every automated check, with Swahili keeping its a in the past', () => {
    expect(checkVerbs(verbs, forms, { pastEnding: false })).toEqual([]);
  });

  it('has 19 verbs, every row an AI draft with a confidence', () => {
    expect(verbs).toHaveLength(19);
    for (const f of forms) {
      expect(f.status).toBe('ai_draft');
      expect(f.confidence).toBeTruthy();
    }
  });

  it('builds the common tenses by rule and keeps the irregular ones', () => {
    expect(word('kucheza', '1sg', 'now')).toBe('ninacheza');
    expect(word('kucheza', '3pl', 'future')).toBe('watacheza');
    expect(word('kucheza', '1pl', 'past')).toBe('tulicheza');
    expect(word('kucheza', '2sg', 'recent')).toBe('umecheza');
    expect(word('kupenda', '1sg', 'now', '2sg')).toBe('ninakupenda');
    expect(word('kwenda', '1pl', 'wish')).toBe('twende');
    expect(word('kuja', '1sg', 'narrative')).toBe('nikaja');
  });

  it('keeps its IDs apart from the Kinyarwanda verbs', () => {
    const rw = new Set([...kinyarwanda.verbs, ...kinyarwanda.verb_forms].map((r) => r.id));
    expect([...verbs, ...forms].filter((r) => rw.has(r.id))).toEqual([]);
  });
});

describe('the Swahili grammar', () => {
  it('teaches Swahili pieces and its own worked examples', () => {
    setVerbGrammar(SW_GRAMMAR);
    expect(verbGrammar().code).toBe('sw');
    const v = verbs.find((x) => x.infinitive === 'kucheza')!;
    const f = forms.find((x) => x.verb_id === v.id && x.who === '1sg' && x.when === 'future')!;
    expect(
      formPieces(f, v)
        .map((p) => p.piece)
        .join(''),
    ).toBe('nitacheza');
    for (let level = 1; level <= 6; level++) {
      expect(workedExamples(level, verbs, forms).length).toBeGreaterThan(0);
    }
  });

  it('only asks for the ending at the last level', () => {
    setVerbGrammar(SW_GRAMMAR);
    expect(slotsForLevel(5)).not.toContain('ending');
    expect(slotsForLevel(6)).toContain('ending');
  });
});
