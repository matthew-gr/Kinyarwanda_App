// Swahili's placement check and ready-made dialogs (decision 312).

import { describe, expect, it } from 'vitest';
import {
  answersTo,
  dialogFromStarter,
  firstTurn,
  gaps,
  isTheirs,
  matchAnswer,
  nextTurn,
  starterPairs,
  suggestedReplies,
  type Dialog,
} from '../engine/dialogs';
import { CHECKPOINTS, startPlacement, answerPlacement, placementResult } from '../engine/placement';
import { createSeededRng } from '../engine/random';
import kinyarwanda from './seed/content.json';
import swahili from './seed/sw/content.json';
import swVerbs from './seed/sw/verbs.json';
import { FAKE_WORDS, SWAHILI_FAKE_WORDS, fakeWordsFor } from './placement';
import { SWAHILI_STARTERS } from './swahiliDialogs';

let n = 0;
const newId = () => `id${++n}`;
const fill = (t: string) => t.replaceAll('{name}', 'Aline').replaceAll('{otherName}', 'Eric');
const copy = (i: number): Dialog => dialogFromStarter(SWAHILI_STARTERS[i]!, fill, newId, 'now');

describe('Swahili placement check (decision 312)', () => {
  const bases = new Set([...swahili.items, ...kinyarwanda.items].map((i) => i.base.toLowerCase()));

  it('has its own made-up words, none in either course', () => {
    expect(fakeWordsFor('sw')).toBe(SWAHILI_FAKE_WORDS);
    expect(fakeWordsFor('rw')).toBe(FAKE_WORDS);
    expect(SWAHILI_FAKE_WORDS.length).toBeGreaterThanOrEqual(3);
    for (const f of SWAHILI_FAKE_WORDS) expect(bases.has(f)).toBe(false);
  });

  it('reaches the 2,000 mark of the Swahili list and places its Verb Builder', () => {
    const words = swahili.items
      .filter((i) => i.kind === 'word')
      .map((i) => ({ id: i.id, rank: i.rank, text: i.base, en: i.en, audio: null }));
    const verbs = swVerbs.verb_forms
      .filter((f) => f.level <= 3 && f.who !== 'it7' && f.who !== 'it8')
      .map((f) => ({ id: f.id, word: f.word, en: f.en, level: f.level, verbId: f.verb_id }));
    for (const level of [1, 2, 3])
      expect(verbs.filter((v) => v.level === level).length).toBeGreaterThan(2);
    const pool = { words, fakes: SWAHILI_FAKE_WORDS, verbs };
    // Someone who knows every word and form: always right, and "I don't know" to made-up words.
    const rng = createSeededRng(3);
    let s = startPlacement(pool, rng);
    for (let i = 0; s.current && i < 300; i++)
      s = answerPlacement(s, s.current.answer ?? "I don't know", pool, rng);
    const result = placementResult(s, words);
    expect(result.point).toBe(CHECKPOINTS.at(-1));
    expect(result.verbLevel).toBe(3);
  });
});

describe('Swahili ready-made dialogs (decision 312)', () => {
  it('a handful, each complete: no gaps, and something of theirs to start practice', () => {
    expect(SWAHILI_STARTERS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(SWAHILI_STARTERS.map((s) => s.id)).size).toBe(SWAHILI_STARTERS.length);
    SWAHILI_STARTERS.forEach((s, i) => {
      const d = copy(i);
      expect(d.starter).toBe(s.id);
      expect(d.title).toBe(s.title);
      expect(gaps(d)).toEqual([]);
      expect(isTheirs(d.groups[0]!.role)).toBe(true);
      expect(isTheirs(d.groups.at(-1)!.role)).toBe(false);
      expect(firstTurn(d, createSeededRng(1))).not.toBeNull();
    });
  });

  it('practises to the end, answering each turn with a line of the learner’s', () => {
    SWAHILI_STARTERS.forEach((_, i) => {
      const d = copy(i);
      const rng = createSeededRng(i + 1);
      let turn = firstTurn(d, rng);
      let steps = 0;
      while (turn && steps < 30) {
        const answer = turn.mine
          ? answersTo(d, turn.group)[0]
          : matchAnswer(d, turn, answersTo(d, turn.group)[0]?.line.rw ?? '');
        if (!answer) break;
        turn = nextTurn(d, answer.group, rng, answer.line);
        steps++;
      }
      // Several turns each, ending on a line of the learner's ("Dialog done").
      expect(steps).toBeGreaterThanOrEqual(3);
      expect(turn).toBeNull();
    });
  });

  it('fills the slots, and suggests replies from the groups after theirs', () => {
    const intro = copy(SWAHILI_STARTERS.findIndex((s) => s.id === 'sw-introductions'));
    expect(intro.groups[1]!.lines.map((l) => l.rw)).toContain('Jina langu ni Aline');
    const pairs = starterPairs(SWAHILI_STARTERS, fill);
    expect(suggestedReplies(pairs, 'karibu! unataka nini').map((r) => r.rw)).toContain(
      'Nataka nyanya',
    );
    expect(suggestedReplies(pairs, 'Mambo?').map((r) => r.rw)).toContain('Poa');
  });
});
