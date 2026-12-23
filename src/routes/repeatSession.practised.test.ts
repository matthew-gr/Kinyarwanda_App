// @vitest-environment jsdom
// A finished session counts as practised, however short (decision 320).
import { beforeEach, expect, it } from 'vitest';
import { lastPractised } from '../data/practised';
import { answerRun, type RepeatRun } from './repeatSession';

type A = { question: string; right: boolean };

beforeEach(() => localStorage.clear());

it('marks the exercise practised when its session ends', () => {
  window.history.pushState({}, '', '/drills/elision');
  const run: RepeatRun<string, A> = {
    questions: ['a'],
    answers: [],
    firstPass: 1,
    passStart: 0,
    passes: 0,
  };
  const out = answerRun('elision', run, { question: 'a', right: true });
  expect('done' in out).toBe(true);
  expect(lastPractised().Elision).toBeGreaterThan(0);
});
