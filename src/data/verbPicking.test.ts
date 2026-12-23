import { describe, expect, it } from 'vitest';
import seed from './seed/verbs.json';
import { createSeededRng } from '../engine/random';
import {
  answerRound,
  createVerbState,
  levelProgress,
  masteryKey,
  masterySlot,
  nextRound,
  slotValue,
  type Verb,
  type VerbForm,
  type VerbState,
} from '../engine/verbs';

const verbs = seed.verbs as unknown as Verb[];
const forms = seed.verb_forms as unknown as VerbForm[];
const byId = new Map(forms.map((f) => [f.id, f]));

// Learner feedback of 27 November: at 93 of 96 mastered, most rounds asked mastered verbs.
describe('Verb Builder asks what is left to master', () => {
  // 100 rounds over the whole table: slow on CI's machines since level 7 (decision 322).
  it.each([1, 2, 3, 4, 5, 6, 7])(
    'at level %i, with 3 pairs left, every round asks one',
    { timeout: 30_000 },
    (level) => {
      let state: VerbState = createVerbState(level);
      const { missing } = levelProgress(state, verbs, forms);
      const mastery: VerbState['mastery'] = {};
      for (const m of missing.slice(3)) {
        mastery[masteryKey(m.verbId, m.slot)] = { streak: 3, mastered: true };
      }
      state = { ...state, mastery };
      const rng = createSeededRng(1);
      let asked = 0;
      for (let i = 0; i < 100; i++) {
        const { round, state: next } = nextRound(state, verbs, forms, rng);
        const form = byId.get(round!.formId)!;
        if (
          round!.slots.some(
            (s) => !mastery[masteryKey(form.verb_id, masterySlot(form, s))]?.mastered,
          )
        )
          asked++;
        const choices = Object.fromEntries(round!.slots.map((s) => [s, slotValue(form, s)]));
        // Mastery stays as it was, so every round is measured against the same 3 pairs.
        state = {
          ...answerRound(next, { roundId: round!.id, choices }, forms, 0).state,
          mastery,
        };
      }
      expect(asked).toBe(100);
    },
  );
});

describe('Verb Builder level 6', () => {
  it('has its wishes and helpers still to master once level 5 is done', () => {
    const five = createVerbState(5);
    const mastery: VerbState['mastery'] = {};
    for (const m of levelProgress(five, verbs, forms).missing) {
      mastery[masteryKey(m.verbId, m.slot)] = { streak: 3, mastered: true };
    }
    const six = levelProgress({ ...createVerbState(6), mastery }, verbs, forms);
    expect(six.missing.length).toBeGreaterThan(0);
    expect(six.missing.every((m) => m.slot === 'helper')).toBe(true);
  });
});
