// How far the learner has typed each story (decision 261): per line, the Kinyarwanda and then
// the English. Kept on this device, by story.

import { freshLine, lineDone, type DictationLine } from '../engine/dictation';
import type { StoryRow } from './db';

const KEY = 'kinyarwanda.storyDictation';

function readAll(): Record<string, DictationLine[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, DictationLine[]>;
  } catch {
    return {};
  }
}

export const hasAudio = (s: StoryRow) => !!s.audio_path || s.sentences.some((x) => x.audio_path);

/**
 * The story's typing, or null when it is read as before: a story never read whose recording
 * exists starts one; a story read before, or one with no recording yet, doesn't (typing needs
 * something to hear, and a recording is made only when the learner asks for it).
 */
export function loadDictation(story: StoryRow): DictationLine[] | null {
  const saved = readAll()[story.id];
  if (saved && saved.length === story.sentences.length) return saved;
  if (story.reads > 0 || !hasAudio(story)) return null;
  return story.sentences.map(freshLine);
}

export function saveDictation(storyId: string, lines: DictationLine[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [storyId]: lines }));
  } catch {
    // Storage can be blocked: the typing holds until the story is closed.
  }
}

/** Every line fresh, to type the story (again), read before or not (decision 264). */
export const freshDictation = (story: StoryRow): DictationLine[] => story.sentences.map(freshLine);

/** Every line typed, or shown: the story reads as before. */
export const dictationDone = (lines: readonly DictationLine[] | null) =>
  !lines || lines.every(lineDone);
