// How far the learner has typed each story (decision 261): per line, the Kinyarwanda and then
// the English. Kept on this device, by story.

import {
  englishAccepted,
  freshLine,
  lineDone,
  perfect,
  type DictationLine,
} from '../engine/dictation';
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
const RUN_KEY = 'kinyarwanda.storyTypingRun';
/**
 * Records kept before decision 269 counted practice runs as "right the first time", so a story
 * practised to the end showed 100%. They are dropped once; the next first run sets them again.
 */
const RECORDS_VERSION_KEY = 'kinyarwanda.storyRecordsVersion';
const RECORDS_VERSION = '2';

/** What the run under way is: a story's whole first typing, or practice of some lines. */
interface TypingRun {
  kind: 'first' | 'practice';
  /** The lines practised; every line for a first run. */
  lines: number[];
  /** Runs finished so far, the first one included (decision 270). */
  runs?: number;
  /** How the first run went, for the story's one block on the wall (decision 270). */
  first?: { done: number; known: number; missed: { text: string; en: string }[] };
}

const JUST_FINISHED_KEY = 'kinyarwanda.storyJustFinished';

/** A story whose every line just came right, to show on the story overview (decision 270). */
export interface JustFinished {
  storyId: string;
  title: string;
  summary: TypingSummary;
}

/** The story just finished, once: reading it clears it. */
export function takeJustFinished(): JustFinished | null {
  try {
    const raw = localStorage.getItem(JUST_FINISHED_KEY);
    localStorage.removeItem(JUST_FINISHED_KEY);
    return raw ? (JSON.parse(raw) as JustFinished) : null;
  } catch {
    return null;
  }
}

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

/**
 * A story's typing starts, a first run: from now its time runs, until every line is right at
 * once, practice runs included.
 */
export function startTypingClock(storyId: string, now: number): void {
  writeMap(STARTED_KEY, { ...readMap<number>(STARTED_KEY), [storyId]: now });
  writeMap(RUN_KEY, {
    ...readMap<TypingRun>(RUN_KEY),
    [storyId]: { kind: 'first', lines: [], runs: 0 },
  });
}

/** A practice run of these lines starts (decision 264); the clock runs on (decision 269). */
export function startPractice(storyId: string, lines: readonly number[]): void {
  const all = readMap<TypingRun>(RUN_KEY);
  writeMap(RUN_KEY, {
    ...all,
    [storyId]: { ...all[storyId], kind: 'practice', lines: [...lines] },
  });
}

/** A story's personal records (decision 267): the best share right at once, the fastest 100%. */
export interface StoryRecord {
  /** Lines' Kinyarwanda and English right letter for letter at the first try, 0 to 1. */
  bestShare: number;
  /** From starting to type it to every line right at once, the fastest, ms; null before. */
  bestMs: number | null;
}

function records(): Record<string, StoryRecord> {
  try {
    if (localStorage.getItem(RECORDS_VERSION_KEY) !== RECORDS_VERSION) {
      localStorage.setItem(RECORDS_KEY, '{}');
      localStorage.setItem(RECORDS_VERSION_KEY, RECORDS_VERSION);
    }
  } catch {
    // Storage can be blocked: nothing kept to drop.
  }
  return readMap<StoryRecord>(RECORDS_KEY);
}

export const storyRecord = (storyId: string): StoryRecord | null => records()[storyId] ?? null;

/** The share of a story's lines, Kinyarwanda and English, right letter for letter at once. */
export function firstTryShare(story: StoryRow, lines: readonly DictationLine[]) {
  let known = 0;
  const missed: { text: string; en: string }[] = [];
  lines.forEach((l, i) => {
    const s = story.sentences[i]!;
    const rw = perfect(l.rw, s.rw);
    // English within three tries, none red, counts too (decision 272).
    const en = perfect(l.en, s.en) || englishAccepted(l.en);
    known += (rw ? 1 : 0) + (en ? 1 : 0);
    if (!rw || !en) missed.push({ text: s.rw, en: s.en });
  });
  return { done: lines.length * 2, known, missed };
}

/** What a typing run came to, for its finish screen (decision 269). */
export interface TypingSummary {
  kind: 'first' | 'practice';
  /** Lines' Kinyarwanda and English typed in this run, and those right letter for letter at once. */
  done: number;
  known: number;
  /** Every line of the story right at the first try, practice included. */
  allRight: boolean;
  /** From starting to type the story to all right, when it is; null before. */
  ms: number | null;
  /** Runs so far, this one included. */
  runs: number;
  /** The first run's share right the first time, 0 to 1. */
  firstShare: number;
  record: StoryRecord;
  newShare: boolean;
  newTime: boolean;
}

/**
 * A typing run finished (decisions 267 and 269): a block for it on today's wall, its records
 * kept if beaten. Only a first run counts for the share right the first time, over every line;
 * a practice run's block is the share of the lines practised, and when it brings every line
 * right, the time from starting counts for the fastest.
 */
export function finishTyping(
  story: StoryRow,
  lines: readonly DictationLine[],
  now: number,
): TypingSummary {
  const run = readMap<TypingRun>(RUN_KEY)[story.id] ?? { kind: 'first', lines: [] };
  const practised = run.kind === 'practice' ? run.lines : lines.map((_, i) => i);
  const block = firstTryShare(
    { ...story, sentences: practised.map((i) => story.sentences[i]!) },
    practised.map((i) => lines[i]!),
  );
  const first = run.kind === 'first' || !run.first ? block : run.first;
  const runs = (run.runs ?? 0) + 1;
  writeMap(RUN_KEY, { ...readMap<TypingRun>(RUN_KEY), [story.id]: { ...run, runs, first } });
  const whole = firstTryShare(story, lines);
  const allRight = whole.done > 0 && whole.known === whole.done;
  const started = readMap<number>(STARTED_KEY)[story.id];
  const ms = allRight && started ? now - started : null;
  const old = storyRecord(story.id);
  const share = run.kind === 'first' && block.done ? block.known / block.done : null;
  const record: StoryRecord = {
    bestShare: Math.max(old?.bestShare ?? 0, share ?? 0),
    bestMs: ms === null ? (old?.bestMs ?? null) : Math.min(old?.bestMs ?? Infinity, ms),
  };
  if (share !== null || ms !== null) writeMap(RECORDS_KEY, { ...records(), [story.id]: record });
  const summary: TypingSummary = {
    kind: run.kind,
    done: block.done,
    known: block.known,
    allRight,
    ms,
    runs,
    firstShare: first.done ? first.known / first.done : 0,
    record,
    newShare: share !== null && share > (old?.bestShare ?? -1),
    newTime: ms !== null && (old?.bestMs === null || old?.bestMs === undefined || ms < old.bestMs),
  };
  // One block a story, once every line is right: its first run's share, and the runs it took
  // (decision 270); shown on the story overview.
  if (allRight) {
    addStoryBlock({ ...first, runs }, now);
    try {
      localStorage.setItem(
        JUST_FINISHED_KEY,
        JSON.stringify({ storyId: story.id, title: story.title, summary } satisfies JustFinished),
      );
    } catch {
      // Storage can be blocked: the overview just doesn't show it.
    }
  }
  return summary;
}
