import { describe, expect, it } from 'vitest';
import { linesToWrite, parseRealTalk, provenMinutes, type RealTalk } from './realTalk';

const entry = (day: string, kind: 'line' | 'missing' = 'line', text = 'x') => ({
  id: Math.random().toString(),
  kind,
  text,
  day,
});

describe('real conversations (decision 318)', () => {
  const talk: RealTalk = {
    notes: [
      {
        id: 'a',
        who: 'The tailor',
        updatedAt: '',
        entries: [entry('2026-12-23'), entry('2026-12-23', 'missing'), entry('2026-12-22')],
      },
      {
        id: 'b',
        who: 'Neighbour',
        updatedAt: '',
        entries: [entry('2026-12-23'), entry('2026-12-23', 'line', ' ')],
      },
    ],
    minutes: { '2026-12-23': 5, '2026-12-22': 1 },
  };

  it('counts the minutes claimed only as far as that day’s lines and missing words prove them', () => {
    expect(provenMinutes(talk, '2026-12-23')).toBe(3);
    expect(linesToWrite(talk, '2026-12-23')).toBe(2);
    expect(provenMinutes(talk, '2026-12-22')).toBe(1);
    expect(provenMinutes(talk, '2026-12-21')).toBe(0);
  });

  it('more lines than minutes count no more than the minutes', () => {
    expect(provenMinutes({ ...talk, minutes: { '2026-12-23': 2 } }, '2026-12-23')).toBe(2);
  });

  it('keeps only what has the right shape', () => {
    expect(parseRealTalk({ notes: [{ id: 1 }], minutes: { x: 3, '2026-12-23': 9999 } })).toEqual({
      notes: [],
      minutes: { '2026-12-23': 600 },
    });
    expect(parseRealTalk(null)).toEqual({ notes: [], minutes: {} });
  });
});
