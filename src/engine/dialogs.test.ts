import { describe, expect, it } from 'vitest';
import { LEVELS } from './conversation';
import {
  answersTo,
  conversationPairs,
  dialogFromLevel,
  firstTurn,
  findInDialogs,
  gaps,
  matchAnswer,
  nextTurn,
  suggestedReplies,
  type Dialog,
} from './dialogs';
import { createSeededRng } from './random';

const line = (rw: string, en = '') => ({ id: rw, rw, en });
// They ask Amakuru? or Bite se? → I answer Ni meza → I ask Nawe? → they answer Ni meza.
const dialog = (): Dialog => ({
  id: 'd',
  title: 'Greeting',
  updatedAt: '',
  groups: [
    { id: 'a', role: 'theyAsk', lines: [line('Amakuru?'), line('Bite se?')], next: ['b'] },
    { id: 'b', role: 'iAnswer', lines: [line('Ni meza.'), line('Ni byiza.')], next: ['c'] },
    { id: 'c', role: 'iAsk', lines: [line('Nawe se?')], next: ['e'] },
    { id: 'e', role: 'theyAnswer', lines: [line('Ni meza cyane.')], next: [] },
  ],
});

describe('dialogs (decision 308)', () => {
  it('a whole dialog has no gaps', () => {
    expect(gaps(dialog())).toEqual([]);
  });

  it('names a question with no answer, an empty group and an answer nothing leads to', () => {
    const d = dialog();
    d.groups[0]!.next = [];
    d.groups[3]!.lines = [];
    expect(gaps(d)).toEqual([
      'No answer yet for “Amakuru?”.',
      'No arrow leads to “Ni meza.”.',
      'Nothing they might answer yet to “Nawe se?”.',
      '“They say” has no lines yet.',
    ]);
  });

  it('practice starts with their line, takes any linked answer, and follows the arrows', () => {
    const d = dialog();
    const rng = createSeededRng(3);
    const t = firstTurn(d, rng)!;
    expect(t.group.id).toBe('a');
    expect(answersTo(d, t.group).map((a) => a.line.rw)).toEqual(['Ni meza.', 'Ni byiza.']);
    // Case and punctuation don't count; a line of another group doesn't answer.
    expect(matchAnswer(d, t, 'ni byiza')?.group.id).toBe('b');
    expect(matchAnswer(d, t, 'Nawe se?')).toBeNull();
    // From I answer, the arrow goes to my own question: nothing of theirs comes next there.
    expect(nextTurn(d, d.groups[1]!, rng)).toBeNull();
    // From my question, their answer.
    expect(nextTurn(d, d.groups[2]!, rng)?.line.rw).toBe('Ni meza cyane.');
  });

  it('suggests the conversations’ replies to a line, and builds a dialog from a level', () => {
    const fill = (t: string) => t.replaceAll(/\{\w+\}/g, 'X');
    const pairs = conversationPairs(LEVELS, fill);
    const first = LEVELS[0]!.turns[0]!;
    expect(suggestedReplies(pairs, fill(first.them)).map((r) => r.rw)).toContain(
      fill(first.replies[0]!),
    );
    let n = 0;
    const d = dialogFromLevel(LEVELS[0]!, fill, () => `id${n++}`, 'now');
    expect(d.groups).toHaveLength(LEVELS[0]!.turns.length * 2);
    expect(d.groups[0]!.role).toBe('theyAsk');
    expect(d.groups[0]!.next).toEqual([d.groups[1]!.id]);
    expect(d.groups[1]!.next).toEqual([d.groups[2]!.id]);
    expect(gaps(d)).toEqual([]);
  });
});

describe('saying more in a row (decision 310)', () => {
  // They ask Amakuru? → I answer Ni meza → I say Ndi umunyeshuri → they say Ni byiza, then
  // Ndakwishimiye → I answer Murakoze.
  const longer = (): Dialog => ({
    id: 'd',
    title: 'More',
    updatedAt: '',
    groups: [
      { id: 'a', role: 'theyAsk', lines: [line('Amakuru?')], next: ['b'] },
      { id: 'b', role: 'iAnswer', lines: [line('Ni meza.')], next: ['c'] },
      { id: 'c', role: 'iSay', lines: [line('Ndi umunyeshuri.')], next: ['d'] },
      { id: 'd', role: 'theySay', lines: [line('Ni byiza.')], next: ['e'] },
      { id: 'e', role: 'theySay', lines: [line('Ndakwishimiye.')], next: ['f'] },
      { id: 'f', role: 'iAnswer', lines: [line('Murakoze.')], next: [] },
    ],
  });

  it('the learner goes on after an answer, then they say two lines in a row', () => {
    const d = longer();
    const rng = createSeededRng(1);
    const t = firstTurn(d, rng)!;
    const hit = matchAnswer(d, t, 'ni meza')!;
    const mine = nextTurn(d, hit.group, rng, hit.line)!;
    expect(mine).toMatchObject({ mine: true, canPass: false, line: { rw: 'Ni meza.' } });
    const hit2 = matchAnswer(d, mine, 'Ndi umunyeshuri')!;
    const theirs = nextTurn(d, hit2.group, rng, hit2.line)!;
    expect(theirs.before.map((l) => l.rw)).toEqual(['Ni byiza.']);
    expect(theirs.line.rw).toBe('Ndakwishimiye.');
    expect(matchAnswer(d, theirs, 'Murakoze')).not.toBeNull();
  });

  it('with a question of theirs next too, the learner can let them talk', () => {
    const d = longer();
    d.groups[1]!.next = ['c', 'd'];
    const rng = createSeededRng(2);
    const mine = nextTurn(d, d.groups[1]!, rng, d.groups[1]!.lines[0])!;
    expect(mine.canPass).toBe(true);
    expect(nextTurn(d, d.groups[1]!, rng)?.line.rw).toBe('Ndakwishimiye.');
  });
});

describe('findInDialogs (decision 321)', () => {
  it('finds a phrase by its Kinyarwanda or English, ignoring case and punctuation', () => {
    const d: Dialog = {
      id: 'd',
      title: 'Market',
      updatedAt: '',
      groups: [
        {
          id: 'a',
          role: 'theySay',
          lines: [{ id: 'l1', rw: 'Amakuru yawe?', en: 'How are you?' }],
          next: [],
        },
        { id: 'b', role: 'iSay', lines: [{ id: 'l2', rw: 'Ni meza.', en: 'Fine.' }], next: [] },
      ],
    };
    expect(findInDialogs([d], 'amakuru')[0]!.lines.map((l) => l.group)).toEqual([1]);
    expect(findInDialogs([d], 'FINE')[0]!.lines[0]!.line.id).toBe('l2');
    expect(findInDialogs([d], 'ndashaka')).toEqual([]);
  });
});
