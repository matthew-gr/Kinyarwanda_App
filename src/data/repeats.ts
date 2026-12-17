// The exercises' repeat books (engine/repeats.ts), kept on this device.

import { dueCount, noteAnswer, questionKey, type RepeatBook } from '../engine/repeats';
import { perLanguageKey } from './language';

export type RepeatDrill =
  | 'speed_speaking'
  | 'number_listening'
  | 'quick_recall'
  | 'sound_pairs'
  | 'noun_classes'
  | 'word_families'
  | 'connections'
  | 'word_building'
  | 'elision';

const KEY = perLanguageKey('kinyarwanda.repeats');

function readAll(): Partial<Record<RepeatDrill, RepeatBook>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<
      Record<RepeatDrill, RepeatBook>
    >;
  } catch {
    return {};
  }
}

export const loadBook = (drill: RepeatDrill): RepeatBook => readAll()[drill] ?? {};

/**
 * Notes an answer. A question is keyed by its content (`questionKey`); the timed drills pass
 * their prompt's id as the key.
 */
export function noteRepeat(
  drill: RepeatDrill,
  q: unknown,
  right: boolean,
  now = Date.now(),
  key = questionKey(q),
): RepeatBook {
  const all = readAll();
  const book = noteAnswer(all[drill] ?? {}, key, q, right, now);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [drill]: book }));
  } catch {
    // Storage blocked: the repeats last until the app closes.
  }
  return book;
}

/** How many of a drill's questions are due again. */
export const repeatsDue = (drill: RepeatDrill, now = Date.now()) => dueCount(loadBook(drill), now);

/** "3 to repeat", or nothing. */
export const repeatsText = (drill: RepeatDrill, now = Date.now()) => {
  const n = repeatsDue(drill, now);
  return n > 0 ? `${n} to repeat` : '';
};
