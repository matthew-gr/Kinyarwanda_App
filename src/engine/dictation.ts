// Typing a story line by line (decision 261; learner feedback of 8 December): first what is
// heard, in Kinyarwanda, then its English. Each right word locks, so a retry asks only for the
// rest; after three tries the line is shown. Pure.

export const MAX_TRIES = 3;

/** One side of a line: which of its words are locked, how many tries, and whether it's done. */
export interface DictationPart {
  locked: number[];
  tries: number;
  /** Every word typed right, or shown after the last try. */
  done: boolean;
  /** Shown after the last try rather than typed. */
  revealed: boolean;
}

export interface DictationLine {
  rw: DictationPart;
  en: DictationPart;
}

export const freshPart = (): DictationPart => ({
  locked: [],
  tries: 0,
  done: false,
  revealed: false,
});
export const freshLine = (): DictationLine => ({ rw: freshPart(), en: freshPart() });

/** A word as compared: lower case, no accents, no punctuation around or inside it. */
export const normWord = (w: string) =>
  w
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, '')
    .replace(/^'+|'+$/g, '');

/** The words of a line as shown, each with its compared form; punctuation stays on the word. */
export function lineWords(text: string): { shown: string; norm: string }[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((shown) => ({ shown, norm: normWord(shown) }))
    .filter((w) => w.norm !== '');
}

/**
 * The words typed right, matched in order against the line's words still open: the longest
 * common run of words between the two, so a missing or extra word doesn't shift the rest.
 */
export function matchedWords(target: readonly string[], open: readonly number[], typed: string) {
  const want = open.map((i) => target[i]!);
  const got = typed.split(/\s+/).map(normWord).filter(Boolean);
  const n = want.length;
  const m = got.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i]![j] =
        want[i] === got[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const out: number[] = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (want[i] === got[j]) {
      out.push(open[i]!);
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

/** One try at a side of a line: the words typed right lock; the last try shows the line. */
export function tryPart(part: DictationPart, text: string, typed: string): DictationPart {
  if (part.done || !typed.trim()) return part;
  const target = lineWords(text).map((w) => w.norm);
  const open = target.map((_, i) => i).filter((i) => !part.locked.includes(i));
  const locked = [...part.locked, ...matchedWords(target, open, typed)].sort((a, b) => a - b);
  const tries = part.tries + 1;
  const all = locked.length === target.length;
  return {
    locked,
    tries,
    done: all || tries >= MAX_TRIES,
    revealed: !all && tries >= MAX_TRIES,
  };
}

/** A line is open for its English once its Kinyarwanda is done. */
export const lineDone = (l: DictationLine) => l.rw.done && l.en.done;
