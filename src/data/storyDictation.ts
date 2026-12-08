// How far the learner has typed each story (decision 261): per line, the Kinyarwanda and then
// the English. Kept on this device, by story.

import { freshLine, lineDone, perfect, type DictationLine } from '../engine/dictation';
import type { StoryRow } from './db';
import { addStoryBlock } from './wall';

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
  // A new story's typing starts now (decision 267).
  const fresh = story.sentences.map(freshLine);
  saveDictation(story.id, fresh);
  startTypingClock(story.id, Date.now());
  return fresh;
}

/** What was typed of a story so far, as saved, or null. */
export function savedDictation(story: StoryRow): DictationLine[] | null {
  const saved = readAll()[story.id];
  return saved && saved.length === story.sentences.length ? saved : null;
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

const STARTED_KEY = 'kinyarwanda.storyTypingStarted';
const RECORDS_KEY = 'kinyarwanda.storyRecords';

function readMap<T>(key: string): Record<string, T> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, T>;
  } catch {
    return {};
  }
}
function writeMap(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked: the records hold until the app is closed.
  }
}

/** A story's typing starts: from now its time runs, until every line is right at once. */
export function startTypingClock(storyId: string, now: number): void {
  writeMap(STARTED_KEY, { ...readMap<number>(STARTED_KEY), [storyId]: now });
}

/** A story's personal records (decision 267): the best share right at once, the fastest 100%. */
export interface StoryRecord {
  /** Lines' Kinyarwanda and English right letter for letter at the first try, 0 to 1. */
  bestShare: number;
  /** From starting to type it to every line right at once, the fastest, ms; null before. */
  bestMs: number | null;
}

export const storyRecord = (storyId: string): StoryRecord | null =>
  readMap<StoryRecord>(RECORDS_KEY)[storyId] ?? null;

/** The share of a story's lines, Kinyarwanda and English, right letter for letter at once. */
export function firstTryShare(story: StoryRow, lines: readonly DictationLine[]) {
  let known = 0;
  const missed: { text: string; en: string }[] = [];
  lines.forEach((l, i) => {
    const s = story.sentences[i]!;
    const rw = perfect(l.rw, s.rw);
    const en = perfect(l.en, s.en);
    known += (rw ? 1 : 0) + (en ? 1 : 0);
    if (!rw || !en) missed.push({ text: s.rw, en: s.en });
  });
  return { done: lines.length * 2, known, missed };
}

/**
 * A typing run finished (decision 267): a block for it on today's wall, coloured by the share
 * right at the first try, and the story's records kept if beaten.
 */
export function finishTyping(story: StoryRow, lines: readonly DictationLine[], now: number) {
  const run = firstTryShare(story, lines);
  addStoryBlock(run, now);
  const share = run.done ? run.known / run.done : 0;
  const started = readMap<number>(STARTED_KEY)[story.id];
  const ms = share === 1 && started ? now - started : null;
  const old = storyRecord(story.id);
  const next: StoryRecord = {
    bestShare: Math.max(old?.bestShare ?? 0, share),
    bestMs: ms === null ? (old?.bestMs ?? null) : Math.min(old?.bestMs ?? Infinity, ms),
  };
  writeMap(RECORDS_KEY, { ...readMap<StoryRecord>(RECORDS_KEY), [story.id]: next });
}
