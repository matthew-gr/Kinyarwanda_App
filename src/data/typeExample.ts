// After a miss, type the word's example sentence (learner feedback of 2 December, decision 252):
// on unless turned off in Profile. Kept on this device.

const KEY = 'kinyarwanda.type-example';
const listeners = new Set<() => void>();

let on = (() => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
})();

/** True while a held card waits for its example to be typed: Next keys wait too. */
let pending = false;

export const getTypeExample = () => on;
export const isExamplePending = () => pending;
export const setExamplePending = (next: boolean) => {
  pending = next;
};

export function setTypeExample(next: boolean): void {
  if (next === on) return;
  on = next;
  try {
    localStorage.setItem(KEY, next ? '1' : '0');
  } catch {
    // Storage can be blocked; the choice holds until the app is closed.
  }
  for (const fn of listeners) fn();
}

export function onTypeExample(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Typed and shown agree, ignoring capitals, accents, punctuation and extra spaces. */
export function sameSentence(typed: string, shown: string): boolean {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return norm(typed) === norm(shown) && norm(shown) !== '';
}
