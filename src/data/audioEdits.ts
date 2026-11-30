// Fixing a broken recording (decision 228): the recordings on this device, with what the
// learner said about each, and saving one cut in the audio editor. A cut clip is uploaded as
// WAV beside the others and the form points at it; the hourly job (docs/audio-formats.md) turns
// it into MP3. Saving needs an admin account: only admins may change the course.

import { audioCheckOf, type AudioCheck } from './audioChecks';
import { db, type KinyaDb } from './db';
import { supabase } from './supabase';

const BUCKET = 'audio';

export interface Recording {
  formId: string;
  itemId: string;
  /** The form's text and English, such as "abana: children". */
  text: string;
  en: string;
  audioPath: string;
  /** What the learner said about it on this device. */
  mark: AudioCheck | null;
}

/** Every recording of the course on this device, words first by rank. */
export async function listRecordings(d: KinyaDb = db): Promise<Recording[]> {
  const [items, forms] = await Promise.all([d.items.toArray(), d.item_forms.toArray()]);
  const byId = new Map(items.filter((i) => !i.retired).map((i) => [i.id, i]));
  return forms
    .flatMap((f) => {
      const item = byId.get(f.item_id);
      if (!item || f.retired || !f.audio_path) return [];
      const r: Recording = {
        formId: f.id,
        itemId: item.id,
        text: f.text,
        en: f.en,
        audioPath: f.audio_path,
        mark: audioCheckOf(f.id),
      };
      return [{ r, rank: item.rank }];
    })
    .sort((a, b) => a.rank - b.rank || a.r.text.localeCompare(b.r.text))
    .map((x) => x.r);
}

function client() {
  if (!supabase) throw new Error('Accounts are not set up in this build.');
  return supabase;
}

/** Points a form at a recording, on the server and on this device. */
async function pointFormAt(formId: string, url: string, d: KinyaDb): Promise<void> {
  const { error } = await client().from('item_forms').update({ audio_path: url }).eq('id', formId);
  if (error) throw error;
  await d.item_forms.update(formId, { audio_path: url });
}

/** Uploads a cut recording and makes it the form's; gives its address. */
export async function saveCutRecording(
  formId: string,
  file: Uint8Array,
  d: KinyaDb = db,
): Promise<string> {
  const path = `edited/${formId}/${crypto.randomUUID()}.wav`;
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
  await pointFormAt(formId, url, d);
  return url;
}

/** Puts the recording a form had before back (Undo). */
export const restoreRecording = (formId: string, url: string, d: KinyaDb = db) =>
  pointFormAt(formId, url, d);
