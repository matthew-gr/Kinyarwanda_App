// Typing a story line by line (decisions 261 and 264; learner feedback of 8 December): first
// what is heard, in Kinyarwanda, then its English. Each right word locks, and each right letter
// of a word typed nearly right, so a retry asks only for the rest; after three tries the line
// is shown. Every letter keeps the try it was right on, for its colour. Pure.

export const MAX_TRIES = 3;

/** One side of a line: which of its words are locked, how many tries, and whether it's done. */
export interface DictationPart {
  locked: number[];
  /**
   * For each word typed at all, the try each of its letters was right on (1 to 3), 0 for not
   * yet. Letters of the word as compared (`normWord`). Missing on progress saved before.
   */
  letters?: Record<number, number[]>;
  tries: number;
  /** Every word typed right, or shown after the last try. */
  done: boolean;
  /** Shown after the last try rather than typed. */
  revealed: boolean;
  /** Times its recording was played: one a try (decision 270). Missing on progress saved before. */
  plays?: number;
  /**
   * The try the last play was for (decision 285): one play a try, and a play not used in its
   * try is gone, not saved for later. Missing on progress saved before.
   */
  playedTry?: number;
  /**
   * Words typed with every letter but a letter too many, at some try (decision 285): underlined
   * red until right, then yellow, and never counted right at once.
   */
  extra?: number[];
}

export interface DictationLine {
  rw: DictationPart;
  en: DictationPart;
}

export const freshPart = (): DictationPart => ({
  locked: [],
  letters: {},
  tries: 0,
  done: false,
  revealed: false,
});
export const freshLine = (): DictationLine => ({ rw: freshPart(), en: freshPart() });

/**
 * A word as compared: lower case, no accents, no punctuation around or inside it, apostrophes
 * included (decision 266: n'abarwayi typed as nabarwayi is right).
 */
export const normWord = (w: string) =>
  w
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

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

/**
 * The positions in `a` right in `b`: the letters the two share from the start, and from the end,
 * up to the first difference (decision 270). Letters with others typed between them don't
 * count, so a typo shows where it is: akina for arakina keeps a and kina.
 */
function sharedLetters(a: string, b: string): number[] {
  const out = new Set([...edgeLetters(a, b), ...inOrderRuns(a, b)]);
  return [...out].sort((x, y) => x - y);
}

/**
 * Letters of `a` that `b` has in the same order, in runs of two or more together in both, such
 * as "sanz" in "nsanzwe" (learner feedback of 21 December: "Sanz" and "Sanswa" for "Nsanzwe"
 * found nothing, as only a shared start or end counted). A lone letter in common is left out:
 * it would mostly be chance.
 */
function inOrderRuns(a: string, b: string): number[] {
  // The longest common subsequence, then its pairs walked back.
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      L[i]![j] = a[i] === b[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (L[i + 1]![j]! >= L[i]![j + 1]!) i++;
    else j++;
  }
  const out: number[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 2) out.push(...run);
    run = [];
  };
  pairs.forEach(([i, j], k) => {
    const prev = pairs[k - 1];
    if (prev && (prev[0] !== i - 1 || prev[1] !== j - 1)) flush();
    run.push(i);
  });
  flush();
  return out;
}

/** The letters a typed word shares with the right one at its start and its end. */
function edgeLetters(a: string, b: string): number[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  const room = Math.min(a.length, b.length) - start;
  while (end < room && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [
    ...Array.from({ length: start }, (_, i) => i),
    ...Array.from({ length: end }, (_, i) => a.length - end + i),
  ];
}

/**
 * The typed word set against each open word missed: the typed words left over between two
 * words typed right go, in order, with the open words between them.
 */
function pairMissed(
  open: readonly number[],
  matched: readonly number[],
  typed: readonly string[],
  target: readonly string[],
): [number, string][] {
  // Where each matched word sits among the typed words, to cut both into the same gaps.
  const at: number[] = [];
  let j = 0;
  for (const i of matched) {
    while (j < typed.length && typed[j] !== target[i]) j++;
    at.push(j++);
  }
  const pairs: [number, string][] = [];
  let from = 0;
  let typedFrom = 0;
  for (let k = 0; k <= matched.length; k++) {
    const stop = k < matched.length ? matched[k]! : Infinity;
    const typedStop = k < matched.length ? at[k]! : typed.length;
    const missed = open.filter((i) => i >= from && i < stop && !matched.includes(i));
    const left = typed.slice(typedFrom, typedStop);
    missed.forEach((i, n) => {
      if (left[n] !== undefined) pairs.push([i, left[n]!]);
    });
    from = stop + 1;
    typedFrom = typedStop + 1;
  }
  return pairs;
}

/**
 * One try at a side of a line: the words typed right lock, and the right letters of the words
 * typed nearly right; the last try shows the line.
 */
export function tryPart(
  part: DictationPart,
  text: string,
  typed: string,
  /** Letter by letter, as for Kinyarwanda; English is checked word by word (decision 266). */
  byLetter = true,
): DictationPart {
  if (part.done || !typed.trim()) return part;
  const target = lineWords(text).map((w) => w.norm);
  const open = target.map((_, i) => i).filter((i) => !part.locked.includes(i));
  const tries = part.tries + 1;
  const words = typed.split(/\s+/).map(normWord).filter(Boolean);
  const matched = matchedWords(target, open, typed);
  const letters: Record<number, number[]> = { ...(part.letters ?? {}) };
  const mark = (i: number, positions: readonly number[]) => {
    const row = [...(letters[i] ?? new Array<number>(target[i]!.length).fill(0))];
    for (const p of positions) if (!row[p]) row[p] = tries;
    letters[i] = row;
  };
  for (const i of matched)
    mark(
      i,
      [...target[i]!].map((_, p) => p),
    );
  if (byLetter)
    for (const [i, w] of pairMissed(open, matched, words, target))
      mark(i, sharedLetters(target[i]!, w));
  const locked = [...part.locked, ...matched].sort((a, b) => a - b);
  const all = locked.length === target.length;
  // Every letter there, yet the word typed isn't it: a letter too many (decision 266).
  const extra = [...(part.extra ?? [])];
  for (const i of open)
    if (!matched.includes(i) && !extra.includes(i) && letters[i]?.every(Boolean)) extra.push(i);
  return {
    // The plays so far stay with the line: dropping them gave a second play on the second try
    // and a third on the third (learner feedback of 9 December, decision 274).
    ...part,
    locked,
    letters,
    ...(extra.length ? { extra: extra.sort((a, b) => a - b) } : {}),
    tries,
    done: all || tries >= MAX_TRIES,
    revealed: !all && tries >= MAX_TRIES,
  };
}

/**
 * Each letter's colour, word by word, for a side done: the try it was right on (1 to 3), or 0
 * for not right within three tries.
 */
export function letterTries(part: DictationPart, text: string): number[][] {
  return lineWords(text).map((w, i) => {
    const row = part.letters?.[i];
    const whole = part.locked.includes(i);
    return [...w.norm].map((_, p) => row?.[p] || (whole ? part.tries : 0));
  });
}

/**
 * A word right at the first try: every letter then, and never typed with a letter too many
 * (decision 285).
 */
export const rightAtOnce = (part: DictationPart, tries: readonly number[], i: number) =>
  tries.length > 0 && tries.every((t) => t === 1) && !(part.extra ?? []).includes(i);

/** Every word of the side right on the first try. */
export const perfect = (part: DictationPart, text: string) =>
  part.done && letterTries(part, text).every((w, i) => rightAtOnce(part, w, i));

/** A line is open for its English once its Kinyarwanda is done. */
export const lineDone = (l: DictationLine) => l.rw.done && l.en.done;

/**
 * The line's recording may play once a try, three times before it is shown (decision 270). A
 * play not used in its try is gone (decision 285); older progress counts the plays.
 */
export const canPlay = (part: DictationPart) =>
  part.done ||
  (part.playedTry !== undefined ? part.playedTry !== part.tries : (part.plays ?? 0) <= part.tries);

/** The side after one play of its line, for this try. */
export const played = (part: DictationPart): DictationPart => ({
  ...part,
  plays: (part.plays ?? 0) + 1,
  playedTry: part.tries,
});

/**
 * English counts as right when every word came right within the three tries, none red: there
 * are several right translations and the learner has to find the one stored, so trying again
 * isn't a miss (learner feedback of 9 December, decision 272).
 */
export const englishAccepted = (part: DictationPart) =>
  part.done && !part.revealed && part.tries > 0;

/**
 * A line set up for practice (decisions 264 and 274): the sides not right go back to be typed
 * again. Kinyarwanda with fewer than half its words missed at the first try keeps the words
 * right then, green, and asks only for the others, those with a blank included; with more, the
 * whole line again. English found within its tries stays (decision 272). A line all right comes
 * back as it was.
 */
export function practiceLine(line: DictationLine, rw: string, en: string): DictationLine {
  const rwRight = perfect(line.rw, rw);
  const enRight = perfect(line.en, en) || englishAccepted(line.en);
  if (rwRight && enRight) return line;
  let nextRw = line.rw;
  if (!rwRight) {
    const tries = letterTries(line.rw, rw);
    // Words with a letter too many at some try are asked again in full (decision 285).
    const green = tries.flatMap((w, i) => (rightAtOnce(line.rw, w, i) ? [i] : []));
    const missed = tries.length - green.length;
    nextRw =
      missed * 2 < tries.length
        ? {
            ...freshPart(),
            locked: green,
            letters: Object.fromEntries(green.map((i) => [i, tries[i]!.map(() => 1)])),
          }
        : freshPart();
  }
  // A line typed again types its whole English again too, even if it was right (decisions 277
  // and 278).
  return { rw: nextRw, en: freshPart() };
}
