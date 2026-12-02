import { describe, expect, it } from 'vitest';
import seed from '../data/seed/connections.json';
import content from '../data/seed/content.json';
import {
  buildSession,
  MIN_BOARD,
  openKinds,
  pickBoard,
  type Link,
  type LinkKind,
} from './connections';
import { createSeededRng } from './random';

const link = (kind: LinkKind, a: string, b: string, tag?: string): Link => ({
  kind,
  id: `${kind}:${a}:${b}`,
  a,
  b,
  aEn: a,
  bEn: b,
  items: [a, b],
  tag,
});

const OPPOSITES = [
  link('opposite', 'yego', 'oya'),
  link('opposite', 'kure', 'hafi'),
  link('opposite', 'mbere', 'nyuma'),
  link('opposite', 'munini', 'muto'),
  link('opposite', 'mwiza', 'mubi'),
  link('opposite', 'umugabo', 'umugore'),
];
const PARTS = [
  link('part', 'isaha', 'umunsi'),
  link('part', 'umunsi', 'icyumweru'),
  link('part', 'icyumweru', 'ukwezi'),
  link('part', 'ukwezi', 'umwaka'),
  link('part', 'umwaka', 'ikinyejana'),
  link('part', 'urutoki', 'ikiganza'),
  link('part', 'ijisho', 'isura'),
];

describe('Connections (decision 253)', () => {
  it('puts up to five pairs of one kind on a board, never a word twice', () => {
    for (let seed = 1; seed < 30; seed++) {
      const board = pickBoard('part', PARTS, createSeededRng(seed))!;
      expect(board.links.length).toBeGreaterThanOrEqual(MIN_BOARD);
      expect(board.links.length).toBeLessThanOrEqual(5);
      const words = board.links.flatMap((l) => [l.a, l.b]);
      expect(new Set(words).size).toBe(words.length);
      expect([...board.right].sort((x, y) => x.id.localeCompare(y.id))).toEqual(
        [...board.links].sort((x, y) => x.id.localeCompare(y.id)),
      );
    }
  });

  it('keeps two links of one family or group off the same board', () => {
    const fam = [
      link('family', 'gukina', 'umukino', 'f1'),
      link('family', 'umukinnyi', 'imikino', 'f1'),
      link('family', 'kwiga', 'isomo', 'f2'),
      link('family', 'gusoma', 'igitabo', 'f3'),
      link('family', 'kwandika', 'umwanditsi', 'f4'),
    ];
    for (let seed = 1; seed < 20; seed++) {
      const board = pickBoard('family', fam, createSeededRng(seed))!;
      expect(board.links.filter((l) => l.tag === 'f1')).toHaveLength(1);
    }
  });

  it('leaves out a kind without enough pairs, and takes the open kinds in turns', () => {
    const rng = createSeededRng(3);
    const few = [...OPPOSITES, ...PARTS, link('emoji', 'inka', '🐄'), link('emoji', 'imbwa', '🐕')];
    expect(new Set(openKinds(few, rng))).toEqual(new Set(['opposite', 'part']));
    const session = buildSession(few, rng);
    expect(session).toHaveLength(6);
    expect(session.filter((b) => b.kind === 'opposite')).toHaveLength(3);
    expect(buildSession([link('emoji', 'inka', '🐄')], rng)).toEqual([]);
  });

  it('drafts its pairs between words the course has', () => {
    const bases = new Set(content.items.filter((i) => !i.retired).map((i) => i.base));
    for (const p of seed.pairs) {
      expect(bases.has(p.a), p.a).toBe(true);
      expect(bases.has(p.b), p.b).toBe(true);
      expect(['opposite', 'similar', 'action', 'reply', 'part']).toContain(p.kind);
    }
    expect(seed.source).toBe('ai:claude');
  });
});
