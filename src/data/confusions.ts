// Words the learner said they confused (decision 223; learner feedback of 30 November): a word
// and the one they took it for. Sound Pairs asks about these pairs first. Kept on this device.

const KEY = 'kinyarwanda.confusions';
const listeners = new Set<() => void>();

export interface Confusion {
  /** The word on the card. */
  itemId: string;
  /** The word it was confused with. */
  withId: string;
  /** When it was marked, epoch milliseconds. */
  at: number;
}

let list: Confusion[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Confusion[];
  } catch {
    return [];
  }
})();
let version = 0;

const same = (c: Confusion, a: string, b: string) =>
  (c.itemId === a && c.withId === b) || (c.itemId === b && c.withId === a);

export const confusions = (): readonly Confusion[] => list;
export const confusionsVersion = () => version;
export const isConfused = (a: string, b: string) => list.some((c) => same(c, a, b));

/** Marks two words as confused with each other; marking them again changes nothing. */
export function addConfusion(itemId: string, withId: string, now = Date.now()): void {
  if (itemId === withId || isConfused(itemId, withId)) return;
  list = [...list, { itemId, withId, at: now }];
  version++;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage can be blocked; the pair holds until the app is closed.
  }
  for (const fn of listeners) fn();
}

export function onConfusions(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
