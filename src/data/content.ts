// The course on this device. The app ships with a snapshot so it works offline from the first
// launch; edits made in the admin screens download from Supabase afterwards. A row replaces the
// stored one only when it is newer, so the bundled snapshot never undoes a downloaded edit.

import { clearAudioChecks, sameRecording } from './audioChecks';
import { focusTopic, learnConfigFor, reconcileOrder, type Deck } from '../engine/learn';
import type { Item, ItemForm, NumberPhrase } from '../engine/types';
import { db, type KinyaDb } from './db';
import { progressChanged } from './signals';
import { onlyCourseLanguage, supabase } from './supabase';
import bundledRw from './seed/content.json';
import bundledNumberSeed from './seed/numbers.json';
import { courseLanguage } from './language';

const PULL_BATCH = 1000;
/** Course changes are rare, so a sync checks for them at most this often unless asked. */
const CHECK_EVERY_MS = 5 * 60_000;
const DECKS: Deck[] = ['words', 'phrases'];

/** Each course language ships its own snapshot (decision 296). Only Kinyarwanda has numbers. */
// Swahili's snapshot is its own file, fetched only on a Swahili device (decision 296).
const bundled = (
  courseLanguage === 'sw' ? (await import('./seed/sw/content.json')).default : bundledRw
) as {
  items: unknown[];
  item_forms: unknown[];
};
export const bundledItems = bundled.items as Item[];
export const bundledForms = bundled.item_forms as ItemForm[];
export const bundledNumbers = (
  courseLanguage === 'rw' ? bundledNumberSeed.number_phrases : []
) as NumberPhrase[];

const isNewer = (incoming: { updated_at: string }, stored?: { updated_at?: string }) =>
  !stored?.updated_at || Date.parse(incoming.updated_at) > Date.parse(stored.updated_at);

/**
 * Stores newer rows, removes retired ones, and moves saved decks and Review onto the new
 * course. Returns true when anything changed.
 */
export async function applyContent(
  items: readonly Item[],
  forms: readonly ItemForm[],
  d: KinyaDb = db,
): Promise<boolean> {
  return d.transaction(
    'rw',
    [d.items, d.item_forms, d.my_words, d.learn_state, d.review_items, d.review_session],
    async () => {
      const storedItems = await d.items.bulkGet(items.map((i) => i.id));
      const storedForms = await d.item_forms.bulkGet(forms.map((f) => f.id));
      const newItems = items.filter((r, i) => isNewer(r, storedItems[i]));
      const newForms = forms.filter((r, i) => isNewer(r, storedForms[i]));
      if (newItems.length === 0 && newForms.length === 0) return false;
      // A new recording loses the marks the old one had (decision 263).
      const rerecorded = forms
        .filter(
          (r, i) => storedForms[i] && !sameRecording(storedForms[i]!.audio_path, r.audio_path),
        )
        .map((r) => r.id);
      if (rerecorded.length > 0) clearAudioChecks(rerecorded);

      await d.items.bulkPut(newItems.filter((r) => !r.retired));
      await d.items.bulkDelete(newItems.filter((r) => r.retired).map((r) => r.id));
      await d.item_forms.bulkPut(newForms.filter((r) => !r.retired));
      await d.item_forms.bulkDelete(newForms.filter((r) => r.retired).map((r) => r.id));

      // Forms of a retired item go with it.
      const gone = newItems.filter((r) => r.retired).map((r) => r.id);
      if (gone.length > 0) await d.item_forms.where('item_id').anyOf(gone).delete();

      if (newItems.length > 0) await reconcile(d);
      return true;
    },
  );
}

/** Saved decks follow the course; Review drops items that left it. */
async function reconcile(d: KinyaDb): Promise<void> {
  const all = await d.items.toArray();
  const live = new Set(all.map((i) => i.id));
  // The learner's own words are not in the course, but stay in Review (decision 185).
  for (const w of await d.my_words.toArray()) if (!w.deleted) live.add(w.id);
  for (const deck of DECKS) {
    const row = await d.learn_state.get(deck);
    if (!row) continue;
    const kind = deck === 'words' ? 'word' : 'phrase';
    const items = all.filter((i) => i.kind === kind);
    let state = reconcileOrder({ ...row.state, config: learnConfigFor(deck) }, items);
    // A chosen topic's words stay next, though the new course is otherwise in rank order.
    if (state.topic) {
      const ranked = [...items].sort((a, b) => a.rank - b.rank);
      state = focusTopic(
        state,
        state.topic,
        ranked.filter((i) => (i.tags ?? []).includes(state.topic!)).map((i) => i.id),
        ranked.map((i) => i.id),
      );
    }
    if (state !== row.state) {
      await d.learn_state.put({ ...row, state, updated_at: new Date().toISOString() });
    }
  }
  const orphans = (await d.review_items.toArray()).filter((r) => !live.has(r.item_id));
  await d.review_items.bulkDelete(orphans.map((r) => r.item_id));
  const session = await d.review_session.get('current');
  if (session?.card && !live.has(session.card.item_id)) {
    await d.review_session.put({ ...session, card: null });
  }
}

/** Stores newer numbers and removes retired ones. Returns true when anything changed. */
export async function applyNumbers(
  rows: readonly NumberPhrase[],
  d: KinyaDb = db,
): Promise<boolean> {
  return d.transaction('rw', d.number_phrases, async () => {
    const stored = await d.number_phrases.bulkGet(rows.map((r) => r.id));
    const fresh = rows.filter((r, i) => isNewer(r, stored[i]));
    if (fresh.length === 0) return false;
    const rerecorded = rows
      .filter((r, i) => stored[i] && !sameRecording(stored[i]!.audio_path, r.audio_path))
      .map((r) => r.id);
    if (rerecorded.length > 0) clearAudioChecks(rerecorded);
    await d.number_phrases.bulkPut(fresh.filter((r) => !r.retired));
    await d.number_phrases.bulkDelete(fresh.filter((r) => r.retired).map((r) => r.id));
    return true;
  });
}

const newestStamp = (rows: readonly { updated_at: string }[], from = '') =>
  rows
    .map((r) => new Date(r.updated_at).toISOString())
    .reduce((max, t) => (t > max ? t : max), from);

/**
 * Which snapshot this build bundles. A device that has loaded it skips comparing every row on
 * each start, which takes seconds with 1,500 words on a phone. A newer bundle compares again.
 */
const BUNDLE = [
  bundledItems.length,
  bundledForms.length,
  bundledNumbers.length,
  newestStamp([...bundledItems, ...bundledForms, ...bundledNumbers]),
].join(':');

/** Loads the bundled snapshot. Cheap when the device already has it. */
export async function ensureSeeded(d: KinyaDb = db): Promise<void> {
  if ((await d.content_state.get('bundle'))?.cursor === BUNDLE) return;
  await applyNumbers(bundledNumbers, d);
  if (!(await d.content_state.get('numbers'))) {
    await d.content_state.put({
      id: 'numbers',
      cursor: newestStamp(bundledNumbers) || null,
      last_checked_at: null,
    });
  }
  await applyContent(bundledItems, bundledForms, d);
  if (!(await d.content_state.get('main'))) {
    await d.content_state.put({ id: 'main', cursor: BUNDLE_CURSOR, last_checked_at: null });
  }
  await d.content_state.put({ id: 'bundle', cursor: BUNDLE, last_checked_at: null });
}

/**
 * Where a new device starts downloading course changes: the older of the bundle's newest word
 * and newest form. The bundle never carries audio, and its words were restamped when they got
 * emoji (decision 202) while the forms weren't, so starting from the newest row of all would
 * skip every form's audio set on the server before then.
 */
const BUNDLE_CURSOR =
  [newestStamp(bundledItems), newestStamp(bundledForms)].filter(Boolean).sort()[0] ?? null;

/**
 * Devices first opened on 0.5.0 or 0.6.0 started from the emoji restamp and never downloaded
 * any form's audio. Once, for a device with no audio at all past that point, move its start
 * back so the next download brings the audio.
 */
export async function repairAudioCursor(d: KinyaDb = db): Promise<void> {
  if (await d.content_state.get('repair-audio-1')) return;
  const main = await d.content_state.get('main');
  const restamp = newestStamp(bundledItems);
  if (
    main?.cursor &&
    BUNDLE_CURSOR &&
    main.cursor >= restamp &&
    !(await d.item_forms.filter((f) => Boolean(f.audio_path)).first())
  ) {
    await d.content_state.put({ ...main, cursor: BUNDLE_CURSOR });
  }
  await d.content_state.put({ id: 'repair-audio-1', cursor: null, last_checked_at: null });
}

async function pullTable<T extends { id: string; updated_at: string }>(
  table: 'items' | 'item_forms' | 'number_phrases',
  since: string | null,
): Promise<T[]> {
  const rows: T[] = [];
  let from = since;
  let after: string | null = null;
  for (;;) {
    let q = supabase!.from(table).select('*').order('updated_at').order('id').limit(PULL_BATCH);
    // The server already sends only this language's rows; asking as well means a server
    // without the language column fails the download instead of sending Kinyarwanda.
    q = onlyCourseLanguage(q);
    // A migration can stamp more than a page of rows with the same time, so a later page
    // carries on after the last row's time and id, not just its time.
    if (from && after)
      q = q.or(`updated_at.gt."${from}",and(updated_at.eq."${from}",id.gt."${after}")`);
    else if (from) q = q.gt('updated_at', from);
    const { data, error } = await q;
    if (error) throw error;
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PULL_BATCH) return rows;
    from = page[page.length - 1]!.updated_at;
    after = page[page.length - 1]!.id;
  }
}

/** Server rows come back with Postgres timestamps; the device stores ISO strings. */
const iso = <T extends { updated_at: string }>(r: T): T => ({
  ...r,
  updated_at: new Date(r.updated_at).toISOString(),
});

let pulling: Promise<void> | null = null;

/**
 * Downloads course changes. Works signed out; does nothing offline or without Supabase. Skips
 * the check when one ran in the last few minutes, unless `force` is set.
 */
export function pullContent(d: KinyaDb = db, force = false): Promise<void> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return Promise.resolve();
  }
  pulling ??= (async () => {
    try {
      await repairAudioCursor(d);
      const state = (await d.content_state.get('main')) ?? {
        id: 'main' as const,
        cursor: null,
        last_checked_at: null,
      };
      const last = state.last_checked_at ? Date.parse(state.last_checked_at) : 0;
      if (!force && Date.now() - last < CHECK_EVERY_MS) return;
      const [items, forms] = await Promise.all([
        pullTable<Item>('items', state.cursor),
        pullTable<ItemForm>('item_forms', state.cursor),
      ]);
      const changed = await applyContent(items.map(iso), forms.map(iso), d);
      await d.content_state.put({
        ...state,
        cursor: newestStamp([...items, ...forms], state.cursor ?? '') || null,
        last_checked_at: new Date().toISOString(),
      });
      if (courseLanguage !== 'rw') {
        // Numbers are Kinyarwanda's only, for now.
        if (changed) progressChanged.emit();
        return;
      }
      // Numbers keep their own place, since their table arrived after the course's.
      const numberState = (await d.content_state.get('numbers')) ?? {
        id: 'numbers' as const,
        cursor: null,
        last_checked_at: null,
      };
      const numbers = await pullTable<NumberPhrase>('number_phrases', numberState.cursor);
      const numbersChanged = await applyNumbers(numbers.map(iso), d);
      await d.content_state.put({
        ...numberState,
        cursor: newestStamp(numbers, numberState.cursor ?? '') || null,
        last_checked_at: new Date().toISOString(),
      });
      if (changed || numbersChanged) progressChanged.emit();
    } finally {
      pulling = null;
    }
  })();
  return pulling;
}
