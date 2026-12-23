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
/** What a cut is made from (decision 247): the clip, it with its batch neighbours, or the take. */
export type CutFrom = 'clip' | 'neighbours' | 'take';

export interface Gap {
  start: number;
  end: number;
}

export interface EditHistory {
  original: string;
  /** The part kept, in seconds of what it was cut from; null when the original is whole. */
  cut: { start: number; end: number } | null;
  /** A piece taken out of the middle of the part kept (decision 292), in the same seconds. */
  gap: Gap | null;
  cutFrom: CutFrom;
  /** The recordings joined to cut from, in order, when not just the original. */
  cutPaths: string[] | null;
}

export async function loadEditHistory(
  rec: Pick<Recording, 'formId' | 'audioPath'>,
): Promise<EditHistory> {
  const whole: EditHistory = {
    original: rec.audioPath,
    cut: null,
    gap: null,
    cutFrom: 'clip',
    cutPaths: null,
  };
  if (!supabase) return whole;
  const { data, error } = await supabase
    .from('audio_edits')
    .select(
      'original_path, after_path, cut_start, cut_end, gap_start, gap_end, cut_from, cut_paths',
    )
    .eq('target_id', rec.formId)
    .order('created_at', { ascending: false })
    .limit(1);
  const last = (data ?? [])[0] as
    | {
        original_path: string;
        after_path: string;
        cut_start: number | null;
        cut_end: number | null;
        gap_start: number | null;
        gap_end: number | null;
        cut_from: CutFrom | null;
        cut_paths: string[] | null;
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
    gap:
      last.gap_start !== null && last.gap_end !== null
        ? { start: last.gap_start, end: last.gap_end }
        : null,
    cutFrom: last.cut_from ?? 'clip',
    cutPaths: last.cut_paths ?? null,
  };
}

/** What else a recording can be cut from (decision 247); admins only, as clips are theirs. */
export interface CutSources {
  /** The batch's whole take, and where in it this clip sits, in seconds. */
  take: { path: string; start: number; end: number } | null;
  /** The clips made just before and after it in the same run, for clips older than takes. */
  before: string | null;
  after: string | null;
}

/** Clips of one run follow each other within this many seconds. */
const RUN_GAP_S = 60;

export async function loadCutSources(original: string): Promise<CutSources> {
  const none: CutSources = { take: null, before: null, after: null };
  if (!supabase) return none;
  const { data: rows } = await supabase
    .from('audio_clips')
    .select('created_at, source, take_path, take_start, take_end')
    .eq('path', original)
    .limit(1);
  const clip = (rows ?? [])[0] as
    | {
        created_at: string;
        source: string | null;
        take_path: string | null;
        take_start: number | null;
        take_end: number | null;
      }
    | undefined;
  if (!clip) return none;
  const take =
    clip.take_path && clip.take_start !== null && clip.take_end !== null
      ? { path: clip.take_path, start: clip.take_start, end: clip.take_end }
      : null;
  const at = Date.parse(clip.created_at);
  const near = async (ascending: boolean) => {
    const bound = new Date(at + (ascending ? 1 : -1) * RUN_GAP_S * 1000).toISOString();
    let q = supabase!
      .from('audio_clips')
      .select('path')
      .eq('source', clip.source ?? '')
      .order('created_at', { ascending })
      .limit(1);
    q = ascending
      ? q.gt('created_at', clip.created_at).lt('created_at', bound)
      : q.lt('created_at', clip.created_at).gt('created_at', bound);
    const { data } = await q;
    return ((data ?? [])[0] as { path: string } | undefined)?.path ?? null;
  };
  const [before, after] = await Promise.all([near(false), near(true)]);
  return { take, before, after };
}

/** Notes an edit, so the next one starts from the original. */
async function logEdit(
  rec: Pick<Recording, 'formId' | 'table'>,
  original: string,
  before: string,
  after: string,
  cut: { start: number; end: number } | null,
  from: { cutFrom: CutFrom; cutPaths: string[] | null } = { cutFrom: 'clip', cutPaths: null },
  gap: Gap | null = null,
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
      gap_start: gap?.start ?? null,
      gap_end: gap?.end ?? null,
      cut_from: from.cutFrom,
      cut_paths: from.cutPaths,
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
  from: { cutFrom: CutFrom; cutPaths: string[] | null } = { cutFrom: 'clip', cutPaths: null },
  gap: Gap | null = null,
  d: KinyaDb = db,
): Promise<string> {
  const url = await saveCutRecording(rec, file, d);
  await logEdit(rec, original, rec.audioPath, url, cut, from, gap);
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

/** A batch's take and the words cut from it (decision 306), newest first. */
export interface BatchSummary {
  takePath: string;
  createdAt: string;
  /** The forms cut from it, in take order. */
  formIds: string[];
  /** Those whose recording still comes from this take: not re-recorded since (decision 320). */
  live: string[];
}

/** The batches whose takes were kept (decision 247), newest first; admins only. */
export async function listBatches(limit = 60, d: KinyaDb = db): Promise<BatchSummary[]> {
  const { data, error } = await client()
    .from('audio_clips')
    .select('take_path, take_start, form_id, created_at, path')
    .not('take_path', 'is', null)
    .not('form_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit * 16);
  if (error) throw error;
  const rows = (data ?? []) as {
    take_path: string;
    take_start: number | null;
    form_id: string;
    created_at: string;
    path: string;
  }[];
  // A word still comes from its take when its recording is the clip first cut from it, or a
  // later cut of that take, as loadBatch judges it.
  const [forms, cuts] = await Promise.all([
    d.item_forms.bulkGet([...new Set(rows.map((r) => r.form_id))]),
    client().from('audio_edits').select('target_id, after_path, cut_paths').eq('cut_from', 'take'),
  ]);
  const audioOf = new Map(forms.filter(Boolean).map((f) => [f!.id, f!.audio_path]));
  const cutFrom = new Map<string, string>();
  for (const e of (cuts.data ?? []) as {
    target_id: string;
    after_path: string;
    cut_paths: string[] | null;
  }[])
    if (e.cut_paths?.length === 1) cutFrom.set(`${e.target_id} ${e.after_path}`, e.cut_paths[0]!);
  const by = new Map<string, { createdAt: string; words: [number, string, boolean][] }>();
  for (const r of rows) {
    const b = by.get(r.take_path) ?? { createdAt: r.created_at, words: [] };
    const audio = audioOf.get(r.form_id) ?? null;
    const live =
      sameRecordingPath(audio, r.path ?? '') ||
      (audio !== null && cutFrom.get(`${r.form_id} ${audio}`) === r.take_path);
    b.words.push([r.take_start ?? 0, r.form_id, live]);
    by.set(r.take_path, b);
  }
  return [...by.entries()].slice(0, limit).map(([takePath, b]) => {
    const words = b.words.sort((x, y) => x[0] - y[0]);
    return {
      takePath,
      createdAt: b.createdAt,
      formIds: words.map((w) => w[1]),
      live: words.filter((w) => w[2]).map((w) => w[1]),
    };
  });
}

/** One word of a batch, with where it is cut from the take now. */
export interface BatchWord {
  formId: string;
  text: string;
  en: string;
  /** The form's recording now. */
  audioPath: string | null;
  /** The clip first cut from the take, the edits' original. */
  original: string;
  start: number;
  end: number;
  /** The form's recording still comes from this take: its first clip or a cut of the take. */
  fromTake: boolean;
}

/**
 * A batch's words (decision 306): each form cut from the take, where its recording sits in the
 * take now (its last cut from the take, or where the batch first put it), and whether its
 * recording still comes from this take (one re-recorded since doesn't).
 */
export async function loadBatch(takePath: string, d: KinyaDb = db): Promise<BatchWord[]> {
  const c = client();
  const { data, error } = await c
    .from('audio_clips')
    .select('form_id, path, take_start, take_end')
    .eq('take_path', takePath)
    .not('form_id', 'is', null);
  if (error) throw error;
  const clips = (data ?? []) as {
    form_id: string;
    path: string;
    take_start: number | null;
    take_end: number | null;
  }[];
  const ids = clips.map((r) => r.form_id);
  const [forms, edits] = await Promise.all([
    d.item_forms.bulkGet(ids),
    c
      .from('audio_edits')
      .select('target_id, after_path, cut_start, cut_end, cut_from, cut_paths, created_at')
      .in('target_id', ids)
      .order('created_at', { ascending: false }),
  ]);
  const lastEdit = new Map<
    string,
    {
      after_path: string;
      cut_start: number | null;
      cut_end: number | null;
      cut_from: string | null;
      cut_paths: string[] | null;
    }
  >();
  for (const e of (edits.data ?? []) as {
    target_id: string;
    after_path: string;
    cut_start: number | null;
    cut_end: number | null;
    cut_from: string | null;
    cut_paths: string[] | null;
  }[])
    if (!lastEdit.has(e.target_id)) lastEdit.set(e.target_id, e);
  return clips
    .map((r, i): BatchWord => {
      const f = forms[i];
      const audioPath = f?.audio_path ?? null;
      const e = lastEdit.get(r.form_id);
      const cutHere =
        e &&
        e.after_path === audioPath &&
        e.cut_from === 'take' &&
        e.cut_paths?.length === 1 &&
        e.cut_paths[0] === takePath &&
        e.cut_start !== null &&
        e.cut_end !== null;
      return {
        formId: r.form_id,
        text: f?.text ?? '?',
        en: f?.en ?? '',
        audioPath,
        original: r.path,
        start: cutHere ? e.cut_start! : (r.take_start ?? 0),
        end: cutHere ? e.cut_end! : (r.take_end ?? 0),
        fromTake: !!cutHere || sameRecordingPath(audioPath, r.path),
      };
    })
    .sort((a, b) => a.start - b.start);
}

const sameRecordingPath = (a: string | null, b: string) =>
  (a ?? '').split('?')[0]!.replace(/\.(wav|mp3)$/i, '') ===
  b.split('?')[0]!.replace(/\.(wav|mp3)$/i, '');

/** Saves a batch word's new cut from the take, as the clip editor's "The whole batch" does. */
export async function saveBatchCut(
  word: BatchWord,
  takePath: string,
  file: Uint8Array,
  d: KinyaDb = db,
): Promise<string> {
  return saveCut(
    { formId: word.formId, table: 'item_forms', audioPath: word.audioPath ?? word.original },
    word.original,
    { start: word.start, end: word.end },
    file,
    { cutFrom: 'take', cutPaths: [takePath] },
    null,
    d,
  );
}
