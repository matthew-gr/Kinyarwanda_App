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

// Typing a card from its recording (decision 302): off unless turned on in Profile (learner
// feedback of 21 December, decision 304). Kept on this device.
const HEARD_KEY = 'kinyarwanda.type-heard';
const heardListeners = new Set<() => void>();
let heardOn = (() => {
  try {
    return localStorage.getItem(HEARD_KEY) === '1';
  } catch {
    return false;
  }
})();

export const getTypeHeard = () => heardOn;

export function setTypeHeard(next: boolean): void {
  if (next === heardOn) return;
  heardOn = next;
  try {
    localStorage.setItem(HEARD_KEY, next ? '1' : '0');
  } catch {
    // Storage can be blocked; the choice holds until the app is closed.
  }
  for (const fn of heardListeners) fn();
}

export function onTypeHeard(fn: () => void): () => void {
  heardListeners.add(fn);
  return () => heardListeners.delete(fn);
}
