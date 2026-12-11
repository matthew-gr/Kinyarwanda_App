import { describe, expect, it } from 'vitest';
import { createSeededRng } from './random';
import {
  dueCount,
  missedIn,
  noteAnswer,
  pickWithRepeats,
  questionKey,
  withRepeats,
  type RepeatBook,
} from './repeats';

const DAY = 86_400_000;

describe('repeats (learner feedback of 10 December)', () => {
  it('keys a question by its content, whatever order its choices came in', () => {
    expect(questionKey({ word: 'umwana', options: ['a', 'b'] })).toBe(
      questionKey({ options: ['b', 'a'], word: 'umwana' }),
    );
    expect(questionKey({ word: 'umwana' })).not.toBe(questionKey({ word: 'umwaka' }));
  });

  it('brings a miss back now, then tomorrow, then in three days, then lets it go', () => {
    let book: RepeatBook = {};
    book = noteAnswer(book, 'k', 'q', false, 0);
    expect(dueCount(book, 0)).toBe(1);
    book = noteAnswer(book, 'k', 'q', true, 10);
    expect(dueCount(book, 10)).toBe(0);
    // Right again before it is due changes nothing.
    expect(noteAnswer(book, 'k', 'q', true, 20)).toBe(book);
    expect(dueCount(book, 10 + DAY)).toBe(1);
    book = noteAnswer(book, 'k', 'q', true, 10 + DAY);
    expect(dueCount(book, 10 + 4 * DAY)).toBe(1);
    book = noteAnswer(book, 'k', 'q', true, 10 + 4 * DAY);
    expect(book).toEqual({});
    // A right answer to something never missed isn't noted.
    expect(noteAnswer({}, 'x', 'q', true, 0)).toEqual({});
  });

  it('puts due questions first, up to half the session, keeping its length', () => {
    let book: RepeatBook = {};
    for (const w of ['a', 'b', 'c', 'd'])
      book = noteAnswer(book, questionKey({ w }), { w }, false, 0);
    const fresh = ['e', 'f', 'g', 'a', 'h', 'i'].map((w) => ({ w }));
    const out = withRepeats(fresh, book, 1);
    expect(out).toHaveLength(6);
    expect(out.slice(0, 3)).toEqual([{ w: 'a' }, { w: 'b' }, { w: 'c' }]);
    expect(out.filter((q) => q.w === 'a')).toHaveLength(1);
  });

  it('lists the misses of a pass once each', () => {
    expect(
      missedIn([
        { question: { w: 'a' }, right: false },
        { question: { w: 'b' }, right: true },
        { question: { w: 'a' }, right: false },
      ]),
    ).toEqual([{ w: 'a' }]);
  });

  it('asks a timed drill’s due prompt every other time, not right after it was shown', () => {
    const pool = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
    const book = noteAnswer({}, 'c', 'c', false, 0);
    const rng = createSeededRng(1);
    expect(pickWithRepeats(pool, ['x'], rng, book, 1, 1).id).toBe('c');
    expect(pickWithRepeats(pool, ['x', 'c'], rng, book, 1, 3).id).not.toBe('c');
    // And every other time only.
    expect(pickWithRepeats(pool, ['x'], createSeededRng(3), book, 1, 2).id === 'c').toBe(false);
  });
});
