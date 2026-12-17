// Words the learner said they confused (decision 223; learner feedback of 30 November): a word
// and the one they took it for. Sound Pairs asks about these pairs first. Kept on this device.

import { perLanguageKey } from './language';

const KEY = perLanguageKey('kinyarwanda.confusions');
const listeners = new Set<() => void>();

export interface Confusion {
  /** The word on the card. */
  itemId: string;
  /** The word it was confused with. */
  withId: string;
  /** The form on the card, when known (decision 250). */
  formId?: string;
  /** The form of the other word the learner chose, singular or plural, which person (decision 250). */
  withFormId?: string;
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

function save(next: Confusion[]): void {
  list = next;
  version++;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage can be blocked; the pair holds until the app is closed.
  }
  for (const fn of listeners) fn();
}

/**
 * Marks two words as confused with each other. Marking them again keeps the pair, taking the
 * card's form if it is new.
 */
export function addConfusion(
  itemId: string,
  withId: string,
  now = Date.now(),
  formId?: string,
): void {
  if (itemId === withId) return;
  const old = list.find((c) => same(c, itemId, withId));
  if (!old) return save([...list, { itemId, withId, at: now, ...(formId ? { formId } : {}) }]);
  if (formId && old.itemId === itemId && old.formId !== formId) {
    save(list.map((c) => (c === old ? { ...c, formId, withFormId: undefined } : c)));
  }
}

/** The form of the other word that was mixed up: singular or plural, which person (decision 250). */
export function setConfusionForm(itemId: string, withId: string, withFormId: string | null): void {
  save(
    list.map((c) =>
      c.itemId === itemId && c.withId === withId
        ? { ...c, withFormId: withFormId ?? undefined }
        : c,
    ),
  );
}

export const confusionOf = (itemId: string, withId: string): Confusion | undefined =>
  list.find((c) => c.itemId === itemId && c.withId === withId);

export function onConfusions(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
