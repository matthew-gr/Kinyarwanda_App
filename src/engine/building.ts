// Word Building (decision 255; learner feedback of 2 December and "Letter changes" from Planned
// later): split a word into its pieces, or say it is one piece, with what each piece means; and
// join pieces into a word, with the sound change that applied. Pure.

import { shuffle, type Rng } from './random';

/** A piece of a word and what it means. */
export interface BuildPiece {
  text: string;
  meaning: string;
}

/** Split: where the word's pieces meet, as character offsets; none for a word of one piece. */
export interface SplitQuestion {
  kind: 'split';
  id: string;
  word: string;
  en: string;
  pieces: BuildPiece[];
  /** A Verb Builder form rather than a learned word: used only to fill up a session. */
  fromVerbs?: boolean;
}

/** Join: the pieces in order; the answer is the word they make. */
export interface JoinQuestion {
  kind: 'join';
  id: string;
  word: string;
  en: string;
  pieces: BuildPiece[];
}

export type BuildQuestion = SplitQuestion | JoinQuestion;

export const SESSION_QUESTIONS = 10;

/** Where the pieces of a split question meet: offsets into the word. */
export const cutsOf = (q: Pick<SplitQuestion, 'pieces'>): number[] => {
  const out: number[] = [];
  let at = 0;
  for (const p of q.pieces.slice(0, -1)) out.push((at += p.text.length));
  return out;
};

/** The learner's cuts are right: the same offsets, in any order. */
export function rightCuts(q: SplitQuestion, cuts: readonly number[]): boolean {
  const want = cutsOf(q);
  const got = [...new Set(cuts)].sort((a, b) => a - b);
  return want.length === got.length && want.every((c, i) => c === got[i]);
}

/** The typed word is the joined word, ignoring capitals and spaces around it. */
export const rightJoin = (q: JoinQuestion, typed: string) =>
  typed.trim().toLowerCase().normalize('NFC') === q.word.toLowerCase().normalize('NFC');

const VOWEL = /[aeiou]/;
const VOICELESS = /^[ckfhpst]/;

/**
 * The sound changes where the pieces meet, in words: n before r, b, f, h or p; a vowel before
 * another; Dahl's law (ka, ku, tu, ki before a voiceless consonant). An empty list when the
 * pieces join as they are.
 */
export function letterChanges(pieces: readonly string[], word: string): string[] {
  const joined = pieces.join('');
  if (joined.toLowerCase() === word.toLowerCase()) return [];
  const w = word.toLowerCase();
  const out = new Set<string>();
  for (let i = 0; i + 1 < pieces.length; i++) {
    const left = pieces[i]!.toLowerCase();
    const right = pieces
      .slice(i + 1)
      .join('')
      .toLowerCase();
    if (!left || !right) continue;
    const last = left.at(-1)!;
    const first = right[0]!;
    if (last === 'n' && first === 'r' && w.includes('nd'))
      out.add('n before r becomes nd: n + ra makes nda (ndakina).');
    else if (last === 'n' && /[bfhp]/.test(first) && w.includes('m'))
      out.add('n before b, f, h or p becomes m: n + bona makes mbona, n + h makes mp (mpagarara).');
    else if (VOWEL.test(last) && VOWEL.test(first)) {
      if (last === 'u' && w.includes(left.slice(0, -1) + 'w'))
        out.add('u before a vowel becomes w: mu + ana makes mwana.');
      else if (i === 0 && left === 'a' && w.startsWith('y'))
        out.add('a (he or she) before a vowel becomes y: a + a + kin + nye makes yakinnye.');
      else if (last === 'i' && w.includes(left.slice(0, -1) + 'y'))
        out.add('i before a vowel becomes y: ki + a makes cya, bi + a makes bya.');
      else out.add('A vowel before another vowel drops: ra + iruka makes riruka.');
    } else if (['ka', 'ku', 'tu', 'ki'].includes(left) && VOICELESS.test(first)) {
      const voiced = { ka: 'ga', ku: 'gu', tu: 'du', ki: 'gi' }[left as 'ka']!;
      if (w.includes(voiced))
        out.add(
          `Dahl's law: ${left} becomes ${voiced} before a voiceless consonant (k, t, s, f, h, c, p), as in agakina and dukine.`,
        );
    }
  }
  return out.size > 0
    ? [...out]
    : ['The pieces change sound as they join; learn this form as a whole.'];
}

/** A session: split and join questions taking turns, each word once. */
export function buildSession(
  splits: readonly SplitQuestion[],
  joins: readonly JoinQuestion[],
  rng: Rng,
  n = SESSION_QUESTIONS,
): BuildQuestion[] {
  // A word of one piece now and then, not every other question.
  const one = shuffle(
    splits.filter((q) => q.pieces.length === 1),
    rng,
  ).slice(0, 2);
  // Learned words first; Verb Builder forms fill up.
  const many = [
    ...shuffle(
      splits.filter((q) => q.pieces.length > 1 && !q.fromVerbs),
      rng,
    ),
    ...shuffle(
      splits.filter((q) => q.pieces.length > 1 && q.fromVerbs),
      rng,
    ),
  ];
  const s = shuffle([...one, ...many.slice(0, Math.ceil(n / 2) - one.length)], rng);
  const j = shuffle(joins, rng).slice(0, n - s.length);
  const out: BuildQuestion[] = [];
  for (let i = 0; out.length < n && (i < s.length || i < j.length); i++) {
    if (i < s.length) out.push(s[i]!);
    if (i < j.length && out.length < n) out.push(j[i]!);
  }
  return out;
}

/**
 * A split typed with hyphens (decision 305; learner feedback of 22 December): where its hyphens
 * cut the word, as offsets, or null when its letters aren't the word's. Capitals, spaces and
 * accents don't matter.
 */
export function typedCuts(word: string, typed: string): number[] | null {
  const norm = (t: string) =>
    t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, '');
  const w = norm(word);
  const pieces = norm(typed).split(/-+/);
  if (pieces.join('') !== w) return null;
  const cuts: number[] = [];
  let at = 0;
  for (const p of pieces.slice(0, -1)) {
    at += p.length;
    if (at > 0 && at < w.length && !cuts.includes(at)) cuts.push(at);
  }
  return cuts;
}

/** Each typed cut, right or not, and how many of the word's cuts are missing. */
export function cutMarks(
  pieces: readonly Pick<BuildPiece, 'text'>[],
  cuts: readonly number[],
): { at: number; right: boolean }[] & { missing?: number } {
  const want = new Set(cutsOf({ pieces: pieces as BuildPiece[] }));
  const marks = [...cuts].sort((a, b) => a - b).map((at) => ({ at, right: want.has(at) }));
  return Object.assign(marks, {
    missing: [...want].filter((c) => !cuts.includes(c)).length,
  });
}
