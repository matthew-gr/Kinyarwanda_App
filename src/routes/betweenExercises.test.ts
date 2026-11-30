import { describe, expect, it } from 'vitest';
import { betweenExercises } from './betweenExercises';

const doc = (done: boolean) => ({ querySelector: () => (done ? ({} as Element) : null) });

describe('the break reminder waits for the end of an exercise', () => {
  it('shows away from the exercises', () => {
    expect(betweenExercises('/', doc(false))).toBe(true);
    expect(betweenExercises('/profile', doc(false))).toBe(true);
    expect(betweenExercises('/stories', doc(false))).toBe(true);
  });
  it('waits during an exercise, and shows on its finish screen', () => {
    for (const path of ['/review', '/learn/words', '/drills/pairs', '/verbs', '/stories/abc']) {
      expect(betweenExercises(path, doc(false)), path).toBe(false);
      expect(betweenExercises(path, doc(true)), path).toBe(true);
    }
  });
});
