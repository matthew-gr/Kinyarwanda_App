import { describe, expect, it } from 'vitest';
import {
  buildQuiz,
  carefulLine,
  checkChoices,
  cousinMeaning,
  groupOf,
  orderCousins,
  planSession,
  sessionSteps,
  soundNote,
  type Cousin,
} from './cousins';
import { createSeededRng } from './random';

const c = (sw: string, rw: string, more: Partial<Cousin> = {}): Cousin => ({
  sw,
  rw,
  rwEn: sw,
  kind: 'alike',
  ...more,
});

const PAIRS: Cousin[] = [
  c('kula', 'kurya', { kind: 'related', rule: 'rl' }),
  c('mwaka', 'umwaka'),
  c('sukari', 'isukari', { kind: 'loan' }),
  c('nyama', 'inyama'),
  c('kuandika', 'kwandika', { family: 'write' }),
  c('mwandishi', 'umwanditsi', { family: 'write', note: 'ts becomes sh.' }),
  c('maji', 'amazi', { kind: 'related', rule: 'z_j' }),
  c('nchi', 'isi', { kind: 'shifted', note: 'Kinyarwanda: the earth. Swahili: a country.' }),
];
const rank: Record<string, number> = {
  maji: 1,
  kula: 2,
  nyama: 3,
  mwaka: 4,
  kuandika: 5,
  sukari: 6,
  nchi: 7,
  mwandishi: 900,
};

describe('Kinyarwanda Cousins (decision 314)', () => {
  it('orders by group, then known Kinyarwanda words, then the most common', () => {
    const ordered = orderCousins(
      PAIRS,
      (sw) => rank[sw]!,
      (rw) => rw === 'umwaka',
    );
    expect(ordered.map((p) => p.sw)).toEqual([
      'mwaka',
      'nyama',
      'kuandika',
      'mwandishi',
      'kula',
      'maji',
      'nchi',
      'sukari',
    ]);
  });

  it('brings a family in together, keeps loanwords for their own round, skips what is met', () => {
    const ordered = orderCousins(
      PAIRS,
      (sw) => rank[sw]!,
      () => false,
    );
    const met = new Set(['nyama']);
    const native = planSession(ordered, (p) => !met.has(p.sw), 'native', 2);
    expect(native.map((p) => p.sw)).toEqual(['mwaka', 'kuandika', 'mwandishi']);
    expect(planSession(ordered, () => true, 'loans').map((p) => p.sw)).toEqual(['sukari']);
  });

  it('opens each new group with its rule card, but not one shown last session', () => {
    const pairs = [PAIRS[1]!, PAIRS[0]!, PAIRS[6]!];
    const steps = sessionSteps(pairs, 'alike');
    expect(steps.map((s) => (s.type === 'rule' ? s.group : s.pair.sw))).toEqual([
      'mwaka',
      'related:rl',
      'kula',
      'related:z_j',
      'maji',
    ]);
    expect(groupOf(PAIRS[2]!)).toBe('loan');
  });

  it('offers the cousin and two other Swahili words', () => {
    const choices = checkChoices(PAIRS[1]!, PAIRS, createSeededRng(3));
    expect(choices).toHaveLength(3);
    expect(choices).toContain('mwaka');
    expect(new Set(choices).size).toBe(3);
  });

  it('warns on moved meanings and on look-alikes, and keeps sound notes apart', () => {
    const friends = [{ sw: 'mwaka', swEn: 'year', rw: 'imwaka', rwEn: 'nothing' }];
    expect(carefulLine(PAIRS[7]!, friends)).toBe('Kinyarwanda: the earth. Swahili: a country.');
    expect(carefulLine(PAIRS[1]!, friends)).toBe('Kinyarwanda imwaka means nothing.');
    expect(carefulLine(c('mti', 'igiti', { note: 'Careful: Swahili kiti means chair.' }), [])).toBe(
      'Swahili kiti means chair.',
    );
    expect(soundNote(PAIRS[5]!)).toBe('ts becomes sh.');
    expect(soundNote(PAIRS[7]!)).toBeNull();
  });

  it('asks each false friend once, between its two meanings', () => {
    const friends = [
      { sw: 'mgeni', swEn: 'guest', rw: 'umugeni', rwEn: 'bride' },
      { sw: 'nyota', swEn: 'star', rw: 'inyota', rwEn: 'thirst' },
    ];
    const quiz = buildQuiz(friends, createSeededRng(1), 8);
    expect(quiz).toHaveLength(2);
    for (const q of quiz)
      expect([...q.options].sort()).toEqual([q.friend.rwEn, q.friend.swEn].sort());
    expect(quiz.every((q) => q.right === q.friend.swEn && !q.inKinyarwanda)).toBe(true);
  });

  it('asks in Kinyarwanda for a learner who learns from Kinyarwanda', () => {
    const friends = [
      { sw: 'mgeni', swEn: 'guest', rw: 'umugeni', rwEn: 'bride' },
      { sw: 'bora', swEn: 'best', rw: 'kubora', rwEn: 'to rot' },
    ];
    const meanings: Record<string, string> = { mgeni: 'umushyitsi' };
    const quiz = buildQuiz(friends, createSeededRng(1), 8, (sw) => meanings[sw]);
    const mgeni = quiz.find((q) => q.friend.sw === 'mgeni')!;
    expect(mgeni.inKinyarwanda).toBe(true);
    expect(mgeni.right).toBe('umushyitsi');
    expect([...mgeni.options].sort()).toEqual(['umugeni', 'umushyitsi']);
    // A word without a Kinyarwanda meaning keeps its English choices.
    const bora = quiz.find((q) => q.friend.sw === 'bora')!;
    expect(bora.inKinyarwanda).toBe(false);
    expect(bora.right).toBe('best');
  });

  it('leaves out a Kinyarwanda meaning that only repeats the cousin', () => {
    expect(cousinMeaning('umwaka', 'year', false)).toBe('year');
    expect(cousinMeaning('umwaka', 'umwaka', true)).toBeNull();
    expect(cousinMeaning('igitabo', 'igitabo, ibitabo', true)).toBeNull();
    expect(cousinMeaning('kuruka', 'kuguruka', true)).toBe('kuguruka');
  });
});
