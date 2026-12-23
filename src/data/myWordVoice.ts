// Recordings for the learner's own words from the course's voice (decision 307; admin feedback
// of 22 December): an admin's words and phrases are said by Pindo in batches, as the course's
// are, and each clip comes back to this device, where it is kept like a recording made with the
// microphone (private, in the my-words folder). Pindo charges per request, not per word.

import { callAudio, type AudioBatch } from './admin';
import { setMyWordAudio } from './myWords';
import { isAudioWrong } from './audioChecks';
import { db, type KinyaDb, type MyWordRow } from './db';

/** Pindo's price per request, in US dollars (decision 162). */
export const PRICE_PER_REQUEST = 0.12;
/** Items said in one request (decision 156). */
export const BATCH = 15;
/**
 * Letters at most in one call, so a batch of long phrases stays well under Pindo's minute.
 * With phrases of at most 60 letters (RW_MAX) a call still holds at least 5, a batch's least.
 */
export const LETTERS_PER_CALL = 300;

const letters = (t: string) => t.replace(/[^\p{L}]/gu, '').length;

/** The words to record: without a recording or with one marked wrong, or every word when `replace` is set. */
export async function wordsToVoice(replace: boolean, d: KinyaDb = db): Promise<MyWordRow[]> {
  const rows = await d.my_words.toArray();
  // A recording marked wrong on a card is made again too (decision 320).
  return rows.filter((w) => !w.deleted && (replace || !w.audio_path || isAudioWrong(w.form_id)));
}

/**
 * About how many requests and dollars: a batch a request, plus about a third more for the
 * words the cutter doubts and says again (decisions 165 to 175). Long phrases make smaller
 * batches.
 */
export function estimate(rows: readonly Pick<MyWordRow, 'rw'>[]): {
  requests: number;
  dollars: number;
} {
  if (rows.length === 0) return { requests: 0, dollars: 0 };
  const calls = groups(rows.map((r, i) => ({ id: String(i), text: r.rw }))).length;
  const requests = Math.ceil(calls * 1.35);
  return { requests, dollars: Math.round(requests * PRICE_PER_REQUEST * 100) / 100 };
}

/** Items in calls of up to BATCH items and LETTERS_PER_CALL letters, in the order given. */
export function groups<T extends { text: string }>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let n = 0;
  for (const it of items) {
    const l = letters(it.text);
    if (cur.length && (cur.length >= BATCH || n + l > LETTERS_PER_CALL)) {
      out.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(it);
    n += l;
  }
  if (cur.length) out.push(cur);
  return out;
}

export interface VoiceProgress {
  done: number;
  total: number;
  requests: number;
  failed: number;
}

interface MineResult extends AudioBatch {
  clips?: {
    id: string;
    wav: string;
    type: string;
    take?: { id: string; start: number; end: number };
  }[];
  /** Each batch's whole take, once (decision 322). */
  takes?: { id: string; wav: string }[];
}

const blobOf = (b64: string, type: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
};

/** Keeps each take on this device, with where its words were cut (decision 322). */
async function keepTakes(result: MineResult, d: KinyaDb): Promise<void> {
  for (const t of result.takes ?? []) {
    const clips = (result.clips ?? []).filter((c) => c.take?.id === t.id);
    const words = [];
    for (const c of clips) {
      const row = await d.my_words.get(c.id);
      if (!row) continue;
      words.push({
        word_id: row.id,
        form_id: row.form_id,
        start: c.take!.start,
        end: c.take!.end,
        audio_path: row.audio_path ?? null,
      });
    }
    if (words.length)
      await d.my_word_takes.put({
        id: t.id,
        created_at: new Date().toISOString(),
        take: blobOf(t.wav, 'audio/wav'),
        words,
      });
  }
}

/**
 * Records the words, a call at a time. Words the cutter doubted come back pending and go at the
 * front of the next call, to ride in a batch with new ones; the last call says any still left
 * one at a time. Ends early when the voice runs out of credit or `stop` says so; the clips made
 * so far are kept. Returns why it ended early, or null.
 */
export async function voiceMyWords(
  rows: readonly MyWordRow[],
  onProgress: (p: VoiceProgress) => void,
  stop: () => boolean = () => false,
  d: KinyaDb = db,
): Promise<string | null> {
  // Mixed, so a batch holds words of different lengths for the cutter to place.
  const todo = [...rows].map((r) => ({ id: r.id, text: r.rw })).sort(() => Math.random() - 0.5);
  const tries: Record<string, number> = {};
  const p: VoiceProgress = { done: 0, total: rows.length, requests: 0, failed: 0 };
  // A guard: every call settles at least one word, or ends the run, so this is never reached.
  for (let calls = 0; todo.length > 0; calls++) {
    if (stop()) return 'Stopped.';
    if (calls > rows.length * 4) return 'Stopped: the words kept coming back.';
    const call = groups(todo)[0]!;
    todo.splice(0, call.length);
    const result = await callAudio<MineResult>({
      action: 'mine',
      items: call,
      tries: Object.fromEntries(call.filter((c) => tries[c.id]).map((c) => [c.id, tries[c.id]])),
      last: todo.length === 0,
    });
    for (const c of result.clips ?? []) await setMyWordAudio(c.id, blobOf(c.wav, c.type), d);
    await keepTakes(result, d);
    const pending = result.pending ?? [];
    for (const x of pending) tries[x.id] = x.tries;
    const back = call.filter((c) => pending.some((x) => x.id === c.id));
    todo.unshift(...back);
    p.done += call.length - back.length;
    p.requests += result.requests ?? 0;
    p.failed += result.failed?.length ?? 0;
    onProgress({ ...p });
    if (result.stopped) return result.stopped;
  }
  return null;
}
