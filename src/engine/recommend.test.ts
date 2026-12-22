import { describe, expect, it } from 'vitest';
import { recommendNext, type RecommendInput } from './recommend';

const base: RecommendInput = {
  due: 0,
  roundOpen: false,
  learnedToday: 10,
  dailyGoal: 10,
  storiesDue: 0,
  openDrills: ['Conversations', 'Verb Builder', 'Elision'],
  lastPractised: {},
};

describe('the next exercise to suggest', () => {
  it('is Review while cards are due and a round can start', () => {
    expect(recommendNext({ ...base, due: 12, roundOpen: true })).toEqual({
      title: 'Review',
      why: '12 due',
    });
  });
  it('is Learn until today’s goal is met, when no round can start', () => {
    expect(recommendNext({ ...base, due: 3, learnedToday: 7 })).toEqual({
      title: 'Learn',
      why: '3 more for today’s goal',
    });
  });
  it('is a story due again next', () => {
    expect(recommendNext({ ...base, storiesDue: 1 })?.title).toBe('Stories');
  });
  it('is then the open exercise practised longest ago, untried ones first', () => {
    expect(recommendNext(base)).toEqual({ title: 'Conversations', why: 'Not tried yet' });
    expect(
      recommendNext({
        ...base,
        lastPractised: { Conversations: 300, 'Verb Builder': 100, Elision: 200 },
      }),
    ).toEqual({ title: 'Verb Builder', why: 'Not practised for a while' });
    expect(recommendNext({ ...base, openDrills: [] })).toBeNull();
  });
});

describe('Stories in the rotation (decision 310)', () => {
  it('is suggested for a new story when practised longest ago', () => {
    expect(
      recommendNext({
        due: 0,
        roundOpen: false,
        learnedToday: 10,
        dailyGoal: 10,
        storiesDue: 0,
        openDrills: ['Stories', 'Conversations', 'Dialogs'],
        lastPractised: { Stories: 1, Conversations: 5, Dialogs: 9 },
      }),
    ).toEqual({ title: 'Stories', why: 'Write a new story' });
  });
});
