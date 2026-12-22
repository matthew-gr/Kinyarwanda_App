// The admin screens' data. Admins edit the server's copy of the course directly; learners'
// devices pick the changes up on their next sync. The database's rules decide who is an admin,
// so these calls fail for anyone else whatever the screens show.

import type { Item, ItemForm } from '../engine/types';
import { pullContent } from './content';
import { supabase } from './supabase';

export interface ReportView {
  id: string;
  /** Null for a report on a story. */
  item_id: string | null;
  form_id: string | null;
  story_id?: string | null;
  module: 'learn' | 'review' | 'stories';
  shown_text: string;
  message: string;
  created_at: string;
  resolved_at: string | null;
  resolution: string | null;
  item: { base: string; kind: Item['kind'] } | null;
}

export interface Clip {
  id: string;
  form_id: string;
  path: string;
  source: string;
  status: string;
  created_at: string;
}

export interface SampleVoice {
  provider: 'elevenlabs' | 'pindo';
  voice_id?: string;
  model_id?: string;
  /** Pindo's speech rate, 0.5 to 2. */
  speech_rate?: number;
  label: string;
  /** Write each word's stressed syllable in capitals for the voice. */
  stress?: boolean;
}

/** What a failed request says when the device is offline or can't reach the server. */
export const OFFLINE_TEXT = 'No internet connection: try again once you’re online.';
const NETWORK_ERROR = /failed to fetch|networkerror|load failed|network request failed/i;

/**
 * A readable message from anything thrown, including Supabase's error objects; a request that
 * failed for want of internet says so (learner feedback of 10 December).
 */
export const errorText = (e: unknown) => {
  const text =
    e instanceof Error
      ? e.message
      : typeof e === 'object' && e && 'message' in e
        ? String(e.message)
        : String(e);
  return (typeof navigator !== 'undefined' && !navigator.onLine) || NETWORK_ERROR.test(text)
    ? OFFLINE_TEXT
    : text;
};

function client() {
  if (!supabase) throw new Error('Accounts are not set up in this build.');
  return supabase;
}

/** True when the signed-in person is on the admins list. */
export async function isAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return false;
  const { data } = await supabase.from('admins').select('user_id').eq('user_id', userId);
  return (data ?? []).length > 0;
}

/** The server sends at most 1,000 rows per query, so longer lists are fetched a page at a time. */
async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if ((data ?? []).length < 1000) return rows;
  }
}

export function listItems(): Promise<Item[]> {
  return allRows<Item>((from, to) =>
    client()
      .from('items')
      .select('*')
      .order('kind', { ascending: false })
      .order('rank')
      .order('id')
      .range(from, to),
  );
}

/** Every form's item and audio, for the course list. */
export function listFormAudio(): Promise<
  Pick<ItemForm, 'id' | 'item_id' | 'audio_path' | 'retired'>[]
> {
  return allRows((from, to) =>
    client()
      .from('item_forms')
      .select('id, item_id, audio_path, retired')
      .order('id')
      .range(from, to),
  );
}

export async function loadItem(
  id: string,
): Promise<{ item: Item; forms: ItemForm[]; clips: Clip[] }> {
  const c = client();
  const [item, forms] = await Promise.all([
    c.from('items').select('*').eq('id', id).single(),
    c.from('item_forms').select('*').eq('item_id', id),
  ]);
  if (item.error) throw item.error;
  if (forms.error) throw forms.error;
  const formRows = (forms.data ?? []) as ItemForm[];
  const clips = await c
    .from('audio_clips')
    .select('*')
    .in(
      'form_id',
      formRows.map((f) => f.id),
    )
    .order('created_at', { ascending: false });
  if (clips.error) throw clips.error;
  return { item: item.data as Item, forms: formRows, clips: (clips.data ?? []) as Clip[] };
}

const ITEM_FIELDS = [
  'base',
  'en',
  'word_type',
  'noun_class',
  'pronunciation',
  'example',
  'breakdown',
  'emoji',
  'rank',
  'tier',
  'status',
  'source',
  'retired',
] as const;

const FORM_FIELDS = [
  'text',
  'en',
  'is_base',
  'number',
  'person',
  'tense',
  'verb_level',
  'status',
  'source',
  'retired',
] as const;

const pick = <T extends object, K extends keyof T>(row: T, keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, row[k]])) as Pick<T, K>;

/**
 * Saves an item and its forms: rows the server has are updated, new rows are added. Then this
 * device downloads the change like any other.
 */
export async function saveItem(
  item: Item,
  forms: ItemForm[],
  existingFormIds: ReadonlySet<string>,
  isNew: boolean,
): Promise<void> {
  const c = client();
  const itemRow = pick(item, ITEM_FIELDS);
  const saved = isNew
    ? await c.from('items').insert({ id: item.id, kind: item.kind, ...itemRow })
    : await c.from('items').update(itemRow).eq('id', item.id);
  if (saved.error) throw saved.error;

  for (const f of forms) {
    const row = pick(f, FORM_FIELDS);
    const res = existingFormIds.has(f.id)
      ? await c.from('item_forms').update(row).eq('id', f.id)
      : await c.from('item_forms').insert({ id: f.id, item_id: item.id, ...row });
    if (res.error) throw res.error;
  }
  await pullContent(undefined, true);
}

export async function listReports(includeResolved: boolean): Promise<ReportView[]> {
  let q = client()
    .from('reports')
    .select('*, item:items(base, kind)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (!includeResolved) q = q.is('resolved_at', null);
  const { data, error } = await q;
  if (error) throw error;
  return data as ReportView[];
}

export async function resolveReport(id: string, resolution: string): Promise<void> {
  const c = client();
  const { data: session } = await c.auth.getSession();
  const { error } = await c
    .from('reports')
    .update({
      resolved_at: new Date().toISOString(),
      resolved_by: session.session?.user.id ?? null,
      resolution: resolution.trim() || null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function callAudio<T>(body: object): Promise<T> {
  const { data, error } = await client().functions.invoke('generate-audio', { body });
  if (error) {
    // The function's own message is more useful than the generic HTTP one.
    const ctx = (error as { context?: Response }).context;
    const detail = ctx ? ((await ctx.json().catch(() => null)) as { error?: string } | null) : null;
    throw new Error(detail?.error ?? error.message);
  }
  return data as T;
}

/** What one call to the audio function did: its requests to the voice, and what failed. */
export interface AudioBatch {
  requests?: number;
  failed?: { id: string; error: string }[];
  /** How each batch of items said together went. */
  notes?: string[];
  /** Set when the voice ran out of credit; nothing more is sent. */
  stopped?: string;
  provider?: string;
  /** Items whose two takes disagreed, to go in the next call's batch. */
  pending?: { id: string; tries: number }[];
}

/**
 * Sends ids to the audio function 25 at a time. Items whose two takes disagreed come back
 * pending and go at the front of the next call, so they ride in a batch with new items rather
 * than being voiced alone (decision 173); the last call voices any still left. Ends early,
 * with the reason, when the voice runs out of credit or `stop` says so; either way the
 * clips made so far are kept.
 */
async function voiceInGroups(
  action: 'forms' | 'numbers',
  ids: string[],
  onProgress?: (done: number, batch: AudioBatch) => void,
  stop?: () => boolean,
): Promise<string | null> {
  let why: string | null = null;
  // Shuffled, so a batch mixes different words instead of 15 forms of one verb, whose clips
  // are too alike in length for the cutter to place.
  const todo = [...ids].sort(() => Math.random() - 0.5);
  const tries: Record<string, number> = {};
  let settled = 0;
  while (todo.length > 0) {
    if (stop?.()) {
      why = 'Stopped.';
      break;
    }
    const slice = todo.splice(0, 25);
    const call = {
      action,
      [action === 'forms' ? 'form_ids' : 'number_ids']: slice,
      tries: Object.fromEntries(slice.filter((id) => tries[id]).map((id) => [id, tries[id]])),
      last: todo.length === 0,
    };
    const batch = (await callAudio<AudioBatch>(call)) ?? {};
    const pending = batch.pending ?? [];
    for (const p of pending) tries[p.id] = p.tries;
    todo.unshift(...pending.map((p) => p.id));
    settled += slice.length - pending.length;
    onProgress?.(Math.min(ids.length, settled), batch);
    if (batch.stopped) {
      why = batch.stopped;
      break;
    }
  }
  await pullContent(undefined, true);
  return why;
}

/** Voices forms with the chosen voice, a few per call so no call runs too long. */
export const makeAudio = (
  formIds: string[],
  onProgress?: (done: number, batch: AudioBatch) => void,
  stop?: () => boolean,
) => voiceInGroups('forms', formIds, onProgress, stop);

/** Every drill number's audio, for the audio count. */
export function listNumberAudio(): Promise<
  { id: string; audio_path: string | null; retired: boolean }[]
> {
  return allRows((from, to) =>
    client().from('number_phrases').select('id, audio_path, retired').order('id').range(from, to),
  );
}

/** Voices the drills' numbers, like makeAudio does for course forms. */
export const makeNumberAudio = (
  ids: string[],
  onProgress?: (done: number, batch: AudioBatch) => void,
  stop?: () => boolean,
) => voiceInGroups('numbers', ids, onProgress, stop);

export function listVoices() {
  return callAudio<{
    voices: { voice_id: string; name: string; labels: Record<string, string> }[];
  }>({ action: 'voices' });
}

export function makeSample(voice: SampleVoice, items: { key: string; text: string }[]) {
  return callAudio<{
    label: string;
    clips: { key: string; url: string }[];
    failed?: { key: string; error: string }[];
    /** Requests the voice was sent; for a batched voice, 1 means the batch cut cleanly. */
    requests?: number;
    /** For a batched voice, how each batch went. */
    notes?: string[];
    /** Set when the voice ran out of credit. */
    stopped?: string;
  }>({
    action: 'sample',
    voice,
    items,
  });
}

/** A learner's request to re-record a form's audio, for an admin to approve or reject. */
export interface AudioRequestView {
  id: string;
  form_id: string;
  text: string;
  en: string;
  audio_path: string | null;
  note: string | null;
  created_at: string;
}

/** Answers a re-record run: how many wait for a batch, or what was recorded. */
export interface RerecordResult extends AudioBatch {
  waiting?: number;
  batch?: number;
  rerecorded?: number;
}

/**
 * Records the re-record queue once 15 wait (decision 175), or now when `force` is set.
 * Without enough waiting, says how many there are.
 */
export async function runRerecords(force = false): Promise<RerecordResult> {
  const result = await callAudio<RerecordResult>({ action: 'rerecord', force });
  if (result.rerecorded) await pullContent(undefined, true);
  return result;
}

/** Forms waiting in the re-record queue. */
export async function countQueuedRerecords(): Promise<number> {
  const { count, error } = await client()
    .from('audio_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'queued');
  if (error) throw error;
  return count ?? 0;
}

/**
 * Asks for a form's audio to be made again. An admin's request goes straight into the queue,
 * which is recorded once 15 wait; anyone else's waits for an admin. Asking again while a
 * request is open changes nothing. Returns where the request stands.
 */
/**
 * Asks for a form's recording to be made again. Admins' requests wait in the list too
 * (decision 286): a cut often fixes the clip, so nothing paid is recorded until an admin
 * chooses Re-record.
 */
export async function requestRerecord(formId: string): Promise<{ admin: boolean }> {
  const admin = await isAdmin();
  const { error } = await client()
    .from('audio_requests')
    .insert({ form_id: formId, status: 'requested' });
  // 23505: a request for this form is already open.
  if (error && error.code !== '23505') throw error;
  return { admin };
}

/** An admin's choice to re-record a form after all: its request joins the paid queue. */
export async function queueRerecord(formId: string): Promise<RerecordResult> {
  const c = client();
  const { data: session } = await c.auth.getSession();
  const { data, error } = await c
    .from('audio_requests')
    .update({
      status: 'queued',
      decided_at: new Date().toISOString(),
      decided_by: session.session?.user.id ?? null,
    })
    .eq('form_id', formId)
    .eq('status', 'requested')
    .select('id');
  if (error) throw error;
  if (!data?.length) {
    const { error: e } = await c
      .from('audio_requests')
      .insert({ form_id: formId, status: 'queued' });
    // 23505: it is queued already.
    if (e && e.code !== '23505') throw e;
  }
  return runRerecords();
}

export async function withdrawRerecord(formId: string): Promise<boolean> {
  const { data, error } = await client().rpc('withdraw_rerecord', { p_form: formId });
  if (error) throw error;
  return (data as number) > 0;
}

/** Learners' re-record requests waiting for an admin, oldest first. */
export async function listAudioRequests(): Promise<AudioRequestView[]> {
  const { data, error } = await client()
    .from('audio_requests')
    .select('id, form_id, note, created_at, item_forms!inner(text, en, audio_path)')
    .eq('status', 'requested')
    .order('created_at');
  if (error) throw error;
  return (data ?? []).map((r) => {
    const f = r.item_forms as unknown as Pick<ItemForm, 'text' | 'en' | 'audio_path'>;
    return {
      id: r.id as string,
      form_id: r.form_id as string,
      note: r.note as string | null,
      created_at: r.created_at as string,
      text: f.text,
      en: f.en,
      audio_path: f.audio_path,
    };
  });
}

/** Approves a request into the queue, or rejects it because the audio is fine. */
export async function decideAudioRequest(id: string, approve: boolean): Promise<void> {
  const c = client();
  const { data: session } = await c.auth.getSession();
  const { error } = await c
    .from('audio_requests')
    .update({
      status: approve ? 'queued' : 'rejected',
      decided_at: new Date().toISOString(),
      decided_by: session.session?.user.id ?? null,
    })
    .eq('id', id);
  if (error) throw error;
}
