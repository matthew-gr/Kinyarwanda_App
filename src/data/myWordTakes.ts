// Batches of the learner's own words (decision 322; admin feedback of 23 December: "show the
// batches for own words"): the takes Pindo said them in, kept on this device, reviewed and cut
// in the batch editor like the course's. A batch's path is "mine:" and the take's ID.

import type { BatchSummary, BatchWord } from './audioEdits';
import { db, type KinyaDb } from './db';
import { setMyWordAudio } from './myWords';

export const MINE_PREFIX = 'mine:';
export const isMineBatch = (path: string) => path.startsWith(MINE_PREFIX);
const takeId = (path: string) => path.slice(MINE_PREFIX.length);

/** The batches of own words on this device, newest first. */
export async function listMyWordBatches(d: KinyaDb = db): Promise<BatchSummary[]> {
  const [takes, words] = await Promise.all([
    d.my_word_takes.orderBy('created_at').reverse().toArray(),
    d.my_words.toArray(),
  ]);
  const byId = new Map(words.map((w) => [w.id, w]));
  return takes.map((t) => {
    const sorted = [...t.words].sort((a, b) => a.start - b.start);
    return {
      takePath: MINE_PREFIX + t.id,
      createdAt: t.created_at,
      formIds: sorted.map((w) => w.form_id),
      live: sorted
        .filter((w) => {
          const row = byId.get(w.word_id);
          return row && !row.deleted && row.audio_path === w.audio_path;
        })
        .map((w) => w.form_id),
    };
  });
}

/** A batch's take, as a link the editor can load, and its words. */
export async function loadMyWordBatch(
  path: string,
  d: KinyaDb = db,
): Promise<{ url: string; words: BatchWord[] }> {
  const t = await d.my_word_takes.get(takeId(path));
  if (!t) throw new Error('This batch is no longer on this device.');
  const rows = await d.my_words.bulkGet(t.words.map((w) => w.word_id));
  return {
    url: URL.createObjectURL(t.take),
    words: t.words
      .map((w, i): BatchWord => {
        const row = rows[i];
        return {
          formId: w.form_id,
          text: row?.rw ?? '?',
          en: row?.en ?? '',
          audioPath: row?.audio_path ?? null,
          original: '',
          start: w.start,
          end: w.end,
          fromTake: !!row && !row.deleted && row.audio_path === w.audio_path,
        };
      })
      .sort((a, b) => a.start - b.start),
  };
}

/** Saves a new cut of an own word from its take: its recording now, and where it sits. */
export async function saveMyWordCut(
  path: string,
  word: BatchWord,
  file: Uint8Array,
  d: KinyaDb = db,
): Promise<void> {
  const t = await d.my_word_takes.get(takeId(path));
  const entry = t?.words.find((w) => w.form_id === word.formId);
  if (!t || !entry) throw new Error('This batch is no longer on this device.');
  await setMyWordAudio(entry.word_id, new Blob([file as BlobPart], { type: 'audio/wav' }), d);
  const row = await d.my_words.get(entry.word_id);
  await d.my_word_takes.put({
    ...t,
    words: t.words.map((w) =>
      w === entry
        ? { ...w, start: word.start, end: word.end, audio_path: row?.audio_path ?? null }
        : w,
    ),
  });
}
