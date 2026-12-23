// The learner's right and wrong marks on recordings, sent to the server (decision 250; learner
// feedback of 2 December), so the recordings marked wrong can be cut again, judged against those
// marked right. Only sent, never read back: the marks this device shows stay its own.

import { allAudioChecks } from './audioChecks';
import type { KinyaDb } from './db';
import { supabase } from './supabase';

const SENT_KEY = 'kinyarwanda.audio-checks-sent';

/** What was last sent, per account: form ID to mark. */
function readSent(userId: string): Record<string, string> {
  try {
    const all = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as Record<
      string,
      Record<string, string>
    >;
    return all[userId] ?? {};
  } catch {
    return {};
  }
}

function writeSent(userId: string, sent: Record<string, string>): void {
  try {
    const all = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as Record<string, unknown>;
    localStorage.setItem(SENT_KEY, JSON.stringify({ ...all, [userId]: sent }));
  } catch {
    // Storage can be blocked: the marks are sent again next time, which changes nothing.
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sends the marks changed since the last time, with the recording each was about. */
export async function pushAudioChecks(userId: string, d: KinyaDb): Promise<void> {
  const client = supabase;
  if (!client) return;
  const checks = Object.fromEntries(
    Object.entries(allAudioChecks()).filter(([id]) => UUID.test(id)),
  );
  const sent = readSent(userId);
  const changed = Object.keys(checks).filter((id) => sent[id] !== checks[id]);
  const removed = Object.keys(sent).filter((id) => !(id in checks));
  if (changed.length === 0 && removed.length === 0) return;

  if (changed.length > 0) {
    const [forms, numbers] = await Promise.all([
      d.item_forms.bulkGet(changed),
      d.number_phrases.bulkGet(changed),
    ]);
    // Only the course's recordings: the learner's own words' marks stay on the device
    // (decision 320).
    const rows = changed
      .map((id, i) => ({ id, i }))
      .filter(({ i }) => forms[i] || numbers[i])
      .map(({ id, i }) => ({
        user_id: userId,
        form_id: id,
        check: checks[id],
        audio_path: forms[i]?.audio_path ?? numbers[i]?.audio_path ?? null,
        updated_at: new Date().toISOString(),
      }));
    if (rows.length > 0) {
      const { error } = await client.from('audio_checks').upsert(rows, {
        onConflict: 'user_id,form_id',
      });
      if (error) throw error;
    }
  }
  if (removed.length > 0) {
    const { error } = await client
      .from('audio_checks')
      .delete()
      .eq('user_id', userId)
      .in('form_id', removed);
    if (error) throw error;
  }
  writeSent(userId, { ...checks });
}

/**
 * When the signed-in learner's wrong marks reached the server (decision 319): the time for
 * marks made before this device kept one. Empty when signed out.
 */
export async function wrongMarkTimes(): Promise<Record<string, number>> {
  const client = supabase;
  if (!client) return {};
  const { data: session } = await client.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return {};
  const { data, error } = await client
    .from('audio_checks')
    .select('form_id, updated_at')
    .eq('user_id', userId)
    .eq('check', 'wrong');
  if (error) throw error;
  return Object.fromEntries(
    ((data ?? []) as { form_id: string; updated_at: string }[]).map((r) => [
      r.form_id,
      Date.parse(r.updated_at),
    ]),
  );
}
