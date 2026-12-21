import { describe, expect, it } from 'vitest';
import {
  freshPart,
  letterTries,
  lineWords,
  matchedWords,
  MAX_TRIES,
  normWord,
  perfect,
  tryPart,
  canPlay,
  played,
  practiceLine,
  type DictationPart,
} from './dictation';

describe('typing a story line (decision 261)', () => {
  it('compares words without capitals, accents or punctuation', () => {
    expect(normWord('Mwiriwe,')).toBe('mwiriwe');
    // Apostrophes aside (decision 266).
    expect(normWord('n’inyota.')).toBe('ninyota');
    expect(normWord("n'abarwayi")).toBe(normWord('nabarwayi'));
    expect(lineWords('Ni meza , murakoze!').map((w) => w.norm)).toEqual(['ni', 'meza', 'murakoze']);
  });

  it('locks the words typed right, in order, even with a word missing or extra', () => {
    const t = ['umwana', 'arakina', 'mu', 'rugo'];
    expect(matchedWords(t, [0, 1, 2, 3], 'umwana akina mu rugo')).toEqual([0, 2, 3]);
    expect(matchedWords(t, [0, 1, 2, 3], 'umwana arakina cyane mu rugo')).toEqual([0, 1, 2, 3]);
    // Only the open words count on a retry.
    expect(matchedWords(t, [1], 'arakina')).toEqual([1]);
    expect(matchedWords(t, [1], 'rugo')).toEqual([]);
  });

  it('asks only for the rest after a try, and shows the line after three', () => {
    const line = 'Umwana arakina mu rugo.';
    let p = tryPart(freshPart(), line, 'umwana akina mu rugo');
    expect(p).toMatchObject({ locked: [0, 2, 3], tries: 1, done: false, revealed: false });
    p = tryPart(p, line, 'arakina');
    expect(p).toMatchObject({ locked: [0, 1, 2, 3], tries: 2, done: true, revealed: false });
    let q = freshPart();
    for (let i = 0; i < MAX_TRIES; i++) q = tryPart(q, line, 'oya');
    expect(q).toMatchObject({ done: true, revealed: true, tries: 3 });
    // An empty try isn't counted.
    expect(tryPart(freshPart(), line, '  ')).toEqual(freshPart());
  });

  it('keeps right letters inside a word, not only at its start or end (learner feedback)', () => {
    const line = 'Nsanzwe ari umwana.';
    // "Sanz" misses the N: its four letters in a row are still right.
    expect(tryPart(freshPart(), line, 'sanz ari umwana').letters![0]).toEqual([
      0, 1, 1, 1, 1, 0, 0,
    ]);
    // "Sanswa": "san" together, and the lone w and a apart from it left out.
    expect(tryPart(freshPart(), line, 'sanswa ari umwana').letters![0]).toEqual([
      0, 1, 1, 1, 0, 0, 0,
    ]);
  });

  it('keeps the right letters of a word typed nearly right, each with its try (decision 264)', () => {
    const line = 'Umwana arakina mu rugo.';
    // A typo: "akina" for "arakina". Its shared letters are right on the first try.
    let p = tryPart(freshPart(), line, 'umwana akina mu rugo');
    expect(p.letters![1]).toEqual([1, 0, 0, 1, 1, 1, 1]);
    p = tryPart(p, line, 'arakina');
    // The two letters missed came on the second try; the rest stay first-try.
    expect(letterTries(p, line)[1]).toEqual([1, 2, 2, 1, 1, 1, 1]);
    expect(letterTries(p, line)[0]).toEqual([1, 1, 1, 1, 1, 1]);
    expect(perfect(p, line)).toBe(false);
    // Not right within three tries: 0, for red.
    let q = freshPart();
    for (let i = 0; i < MAX_TRIES; i++) q = tryPart(q, line, 'umwana');
    expect(letterTries(q, line)[3]).toEqual([0, 0, 0, 0]);
    expect(perfect(tryPart(freshPart(), line, 'umwana arakina mu rugo'), line)).toBe(true);
  });

  it('checks English word by word, not letter by letter (decision 266)', () => {
    const p = tryPart(
      freshPart(),
      'The children say thank you.',
      'the childs say thank you',
      false,
    );
    expect(p.locked).toEqual([0, 2, 3, 4]);
    expect(p.letters![1]).toBeUndefined();
  });

  it('keeps only the letters right from the start and from the end (decision 270)', () => {
    const line = 'Umwana arakina mu rugo.';
    // "arakkina": one k too many in the middle; arak and kina are right, nothing between.
    const p = tryPart(freshPart(), line, 'umwana arakkina mu rugo');
    expect(p.letters![1]).toEqual([1, 1, 1, 1, 1, 1, 1]);
    // "arxkina": a wrong letter inside; the x's place stays open.
    const q = tryPart(freshPart(), line, 'umwana arxkina mu rugo');
    expect(q.letters![1]).toEqual([1, 1, 0, 1, 1, 1, 1]);
  });

  it('lets the recording play once a try (decision 270)', () => {
    const p = freshPart();
    expect(canPlay(p)).toBe(true);
    expect(canPlay({ ...p, plays: 1 })).toBe(false);
    expect(canPlay({ ...p, plays: 1, tries: 1 })).toBe(true);
    expect(canPlay({ ...p, plays: 3, tries: 3, done: true })).toBe(true);
  });

  it('keeps the plays with the line from try to try (decision 274)', () => {
    const line = 'Umwana arakina mu rugo.';
    let p: DictationPart = { ...freshPart(), plays: 1 };
    p = tryPart(p, line, 'umwana');
    expect(p.plays).toBe(1);
    expect(canPlay(p)).toBe(true);
    expect(canPlay({ ...p, plays: 2 })).toBe(false);
  });

  it('asks again only for the words missed, when fewer than half were (decision 274)', () => {
    const rw = 'Umwana arakina mu rugo cyane.';
    const en = 'The child plays at home a lot.';
    const rwDone = tryPart(tryPart(freshPart(), rw, 'umwana akina mu rugo cyane'), rw, 'arakina');
    const enDone = tryPart(freshPart(), en, 'the child plays at home a lot', false);
    const p = practiceLine({ rw: rwDone, en: enDone }, rw, en);
    // Four of five words green: only arakina again, and the whole English (decision 277).
    expect(p.rw).toMatchObject({ locked: [0, 2, 3, 4], tries: 0, done: false });
    expect(p.en).toEqual(freshPart());
    // Three of five missed: the whole line again.
    const bad = tryPart(tryPart(tryPart(freshPart(), rw, 'umwana x y z cyane'), rw, 'x'), rw, 'x');
    const whole = practiceLine({ rw: bad, en: enDone }, rw, en);
    expect(whole.rw.locked).toEqual([]);
    // The English again too, though right (decision 278).
    expect(whole.en).toEqual(freshPart());
  });

  it('gives one play a try, and a play not used is gone (decision 285)', () => {
    const line = 'Umwana arakina mu rugo.';
    let p = played(freshPart());
    expect(canPlay(p)).toBe(false);
    // Two tries without playing: the next try still has just its one.
    p = tryPart(tryPart(p, line, 'umwana'), line, 'arakina');
    expect(canPlay(p)).toBe(true);
    expect(canPlay(played(p))).toBe(false);
  });

  it('never counts a word typed with a letter too many as right at once (decision 285)', () => {
    const rw = 'Umwana arakina mu rugo cyane.';
    const en = 'The child plays at home a lot.';
    const first = tryPart(freshPart(), rw, 'umwana arakinna mu rugo cyane');
    expect(first.extra).toEqual([1]);
    const done = tryPart(first, rw, 'arakina');
    // Every letter came at the first try, yet the word isn't right at once.
    expect(letterTries(done, rw)[1]).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(perfect(done, rw)).toBe(false);
    const enDone = tryPart(freshPart(), en, 'the child plays at home a lot', false);
    const p = practiceLine({ rw: done, en: enDone }, rw, en);
    expect(p.rw.locked).toEqual([0, 2, 3, 4]);
  });
});
