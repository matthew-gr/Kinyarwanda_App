// Fixing a broken recording (decision 228): the recordings on this device, with what the
// learner said about each, and saving one cut in the audio editor. A cut clip is uploaded as
// WAV beside the others and the form points at it; the hourly job (docs/audio-formats.md) turns
// it into MP3. Saving needs an admin account: only admins may change the course.

import { audioCheckOf, type AudioCheck } from './audioChecks';
import { db, type KinyaDb } from './db';
import { supabase } from './supabase';

const BUCKET = 'audio';

/** Where a recording belongs: a word's or phrase's form, or a number drill's phrase. */
export type RecordingTable = 'item_forms' | 'number_phrases';

export interface Recording {
  /** The form's or number phrase's id. */
  formId: string;
  table: RecordingTable;
  itemId: string;
  /** The form's text and English, such as "abana: children". */
  text: string;
  en: string;
  audioPath: string;
  /** What the learner said about it on this device. */
  mark: AudioCheck | null;
}

/**
 * Every recording on this device: the course's words and phrases first, by rank, then the
 * number drills' phrases (decision 229), by level.
 */
export async function listRecordings(d: KinyaDb = db): Promise<Recording[]> {
  const [items, forms, numbers] = await Promise.all([
    d.items.toArray(),
    d.item_forms.toArray(),
    d.number_phrases.toArray(),
  ]);
  const byId = new Map(items.filter((i) => !i.retired).map((i) => [i.id, i]));
  return forms
    .flatMap((f) => {
      const item = byId.get(f.item_id);
      if (!item || f.retired || !f.audio_path) return [];
      const r: Recording = {
        formId: f.id,
        table: 'item_forms',
        itemId: item.id,
        text: f.text,
        en: f.en,
        audioPath: f.audio_path,
        mark: audioCheckOf(f.id),
      };
      return [{ r, rank: item.rank }];
    })
    .sort((a, b) => a.rank - b.rank || a.r.text.localeCompare(b.r.text))
    .map((x) => x.r)
    .concat(
      numbers
        .filter((n) => !n.retired && n.audio_path)
        .sort((a, b) => a.level - b.level || a.value.localeCompare(b.value))
        .map((n) => ({
          formId: n.id,
          table: 'number_phrases' as const,
          itemId: n.id,
          text: n.text,
          en: n.en,
          audioPath: n.audio_path!,
          mark: audioCheckOf(n.id),
        })),
    );
}

function client() {
  if (!supabase) throw new Error('Accounts are not set up in this build.');
  return supabase;
}

/** Points a form or number phrase at a recording, on the server and on this device. */
async function pointAt(rec: Pick<Recording, 'formId' | 'table'>, url: string, d: KinyaDb) {
  const { error } = await client().from(rec.table).update({ audio_path: url }).eq('id', rec.formId);
  if (error) throw error;
  if (rec.table === 'item_forms') await d.item_forms.update(rec.formId, { audio_path: url });
  else await d.number_phrases.update(rec.formId, { audio_path: url });
}

/**
 * Where a recording was cut from (decision 235): the original, and the part of it kept now.
 * Without an edit, or for someone who may not read edits, the recording is its own original.
 */
export interface EditHistory {
  original: string;
  /** The part of the original kept, in seconds; null when it is whole. */
  cut: { start: number; end: number } | null;
}

export async function loadEditHistory(
  rec: Pick<Recording, 'formId' | 'audioPath'>,
): Promise<EditHistory> {
  const whole = { original: rec.audioPath, cut: null };
  if (!supabase) return whole;
  const { data, error } = await supabase
    .from('audio_edits')
    .select('original_path, after_path, cut_start, cut_end')
    .eq('target_id', rec.formId)
    .order('created_at', { ascending: false })
    .limit(1);
  const last = (data ?? [])[0] as
    | {
        original_path: string;
        after_path: string;
        cut_start: number | null;
        cut_end: number | null;
      }
    | undefined;
  // Only an edit that made the recording it has now counts; a change since starts afresh.
  if (error || !last || last.after_path !== rec.audioPath) return whole;
  return {
    original: last.original_path,
    cut:
      last.cut_start !== null && last.cut_end !== null
        ? { start: last.cut_start, end: last.cut_end }
        : null,
  };
}

/** Notes an edit, so the next one starts from the original. */
async function logEdit(
  rec: Pick<Recording, 'formId' | 'table'>,
  original: string,
  before: string,
  after: string,
  cut: { start: number; end: number } | null,
): Promise<void> {
  const { error } = await client()
    .from('audio_edits')
    .insert({
      target: rec.table,
      target_id: rec.formId,
      original_path: original,
      before_path: before,
      after_path: after,
      cut_start: cut?.start ?? null,
      cut_end: cut?.end ?? null,
    });
  if (error) throw error;
}

/**
 * Uploads a part of the original recording and makes it the form's (or number's), noting the
 * edit; gives its address.
 */
export async function saveCut(
  rec: Pick<Recording, 'formId' | 'table' | 'audioPath'>,
  original: string,
  cut: { start: number; end: number },
  file: Uint8Array,
  d: KinyaDb = db,
): Promise<string> {
  const url = await saveCutRecording(rec, file, d);
  await logEdit(rec, original, rec.audioPath, url, cut);
  return url;
}

/** Puts the original recording back (decision 235), noting it. */
export async function restoreOriginal(
  rec: Pick<Recording, 'formId' | 'table' | 'audioPath'>,
  original: string,
  d: KinyaDb = db,
): Promise<void> {
  await pointAt(rec, original, d);
  await logEdit(rec, original, rec.audioPath, original, null);
}

/** Uploads a cut recording and makes it the form's (or number's); gives its address. */
export async function saveCutRecording(
  rec: Pick<Recording, 'formId' | 'table'>,
  file: Uint8Array,
  d: KinyaDb = db,
): Promise<string> {
  const path = `edited/${rec.formId}/${crypto.randomUUID()}.wav`;
  const storage = client().storage.from(BUCKET);
  const { error } = await storage.upload(
    path,
    new Blob([file as Uint8Array<ArrayBuffer>], { type: 'audio/wav' }),
    {
      contentType: 'audio/wav',
    },
  );
  if (error) throw error;
  const url = storage.getPublicUrl(path).data.publicUrl;
  await pointAt(rec, url, d);
  return url;
}

/** Puts the recording it had before back (Undo). */
export const restoreRecording = (
  rec: Pick<Recording, 'formId' | 'table'>,
  url: string,
  d: KinyaDb = db,
) => pointAt(rec, url, d);
