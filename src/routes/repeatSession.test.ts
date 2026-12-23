import { describe, expect, it } from 'vitest';
import { endsRun, type RepeatRun } from './repeatSession';

type A = { question: string; right: boolean };
const run = (answers: A[], questions = ['a', 'b', 'c']): RepeatRun<string, A> => ({
  questions,
  answers,
  firstPass: 3,
  passStart: 0,
  passes: 0,
});

describe('the last button (decision 316)', () => {
  it('ends the run only when no miss comes again', () => {
    expect(endsRun(run([{ question: 'a', right: true }]), true)).toBe(false);
    const two = [
      { question: 'a', right: true },
      { question: 'b', right: true },
    ];
    expect(endsRun(run(two), true)).toBe(true);
    expect(endsRun(run(two), false)).toBe(false);
    expect(endsRun(run([{ question: 'a', right: false }, two[1]!]), true)).toBe(false);
  });
  it('ends after the last extra pass, whatever the answer', () => {
    expect(endsRun({ ...run([], ['a']), passes: 2 }, false)).toBe(true);
  });
});
