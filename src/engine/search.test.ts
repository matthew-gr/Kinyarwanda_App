import { describe, expect, it } from 'vitest';
import { search, searchScore, type Searchable } from './search';

const e = (base: string, en: string, rank: number, forms: string[] = []): Searchable => ({
  id: base,
  kind: 'word',
  base,
  en,
  rank,
  forms,
});
const ALL = [
  e('umwana', 'child', 10, ['abana']),
  e('umwaka', 'year', 30, ['imyaka']),
  e('amazi', 'water', 5),
  e('gukina', 'to play', 50, ['arakina', 'yakinnye']),
  e('umukino', 'game, play', 80, ['imikino']),
  e('Ni meza', 'It is good', 200),
];

describe('search', () => {
  it('finds a word by its Kinyarwanda, its forms and its English', () => {
    expect(search(ALL, 'umwana').map((x) => x.base)).toEqual(['umwana']);
    expect(search(ALL, 'abana')[0]!.base).toBe('umwana');
    expect(search(ALL, 'water')[0]!.base).toBe('amazi');
    expect(search(ALL, 'arakina')[0]!.base).toBe('gukina');
  });
  it('ranks the word before its English, and common words first', () => {
    // "play": gukina's English is "to play", umukino's "game, play".
    expect(search(ALL, 'play').map((x) => x.base)).toEqual(['gukina', 'umukino']);
    expect(search(ALL, 'umwa').map((x) => x.base)).toEqual(['umwana', 'umwaka']);
  });
  it('ignores capitals, accents and punctuation, and needs two letters', () => {
    expect(searchScore(ALL[5]!, 'ni meza!')).toBe(100);
    expect(searchScore(ALL[0]!, 'u')).toBe(0);
    expect(search(ALL, 'zzz')).toEqual([]);
  });
});
