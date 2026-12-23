import { describe, expect, it } from 'vitest';
import { courseFormOf, verbFrontPieces, type CourseEntry } from './storyWords';

const COURSE: CourseEntry[] = [
  { id: 'vura', base: 'kuvura', wordType: 'verb' },
  { id: 'sukura', base: 'gusukura', wordType: 'verb' },
  { id: 'ishima', base: 'kwishima', wordType: 'verb' },
  { id: 'mena', base: 'kumena', wordType: 'verb' },
  { id: 'babarira', base: 'kubabarira', wordType: 'verb' },
  { id: 'babara', base: 'kubabara', wordType: 'verb' },
  { id: 'zuka', base: 'kuzuka', wordType: 'verb' },
  { id: 'uruzi', base: 'uruzi', wordType: 'noun' },
  { id: 'amahoro', base: 'amahoro', wordType: 'noun' },
];

describe('a story word as a form of a course word (decision 303)', () => {
  it('finds verbs behind their prefixes and endings', () => {
    expect(courseFormOf('akamuvura', COURSE)).toBe('vura');
    expect(courseFormOf('bazazuka', COURSE)).toBe('zuka');
    expect(courseFormOf('yamennye', COURSE)).toBe('mena');
  });

  it('finds the perfective, with a root’s last r dropped', () => {
    expect(courseFormOf('isukuye', COURSE)).toBe('sukura');
    expect(courseFormOf('arishimye', COURSE)).toBe('ishima');
  });

  it('prefers the longer root', () => {
    expect(courseFormOf('aramubabarira', COURSE)).toBe('babarira');
  });

  it('finds a noun without its first vowel', () => {
    expect(courseFormOf('ruzi', COURSE)).toBe('uruzi');
    expect(courseFormOf('mahoro', COURSE)).toBe('amahoro');
  });

  it('leaves words it can’t place', () => {
    expect(courseFormOf('inzu', COURSE)).toBeNull();
    expect(courseFormOf('umwana', COURSE)).toBeNull();
  });
});

describe('a verb front, marker by marker (decision 309)', () => {
  it('splits subject, tense and object markers', () => {
    expect(verbFrontPieces('ara')?.map((p) => p.text)).toEqual(['a', 'ra']);
    expect(verbFrontPieces('baramu')?.map((p) => `${p.slot}:${p.text}`)).toEqual([
      'subject:ba',
      'tense:ra',
      'object:mu',
    ]);
    expect(verbFrontPieces('nda')?.map((p) => p.text)).toEqual(['nd', 'a']);
    expect(verbFrontPieces('xyz')).toBeNull();
  });
});

describe('a verb met in a story in any form (decision 316)', () => {
  it('finds kubabarira in iramubabarira', () => {
    const verbs: CourseEntry[] = [{ id: 'babarira', base: 'kubabarira', wordType: 'verb' }];
    expect(courseFormOf('iramubabarira', verbs)).toBe('babarira');
  });
});
