// Download my progress (learner feedback, 23 November 2026): everything the learner has done
// on this device, as one JSON file to keep as a backup. The course itself is left out (the app
// downloads it again), and so are the pictures and recordings on My words, which would make the
// file large. A file can be loaded back (decision 283): it replaces the progress on this device.

import { db, type KinyaDb } from './db';
import { listDialogs, restoreDialogs } from './dialogs';
import { exportRealTalk, restoreRealTalk } from './realTalk';
import { APP_VERSION } from './feedback';

/** The tables that hold the learner's own progress. */
const TABLES = [
  'profile',
  'learn_state',
  'review_items',
  'review_session',
  'answer_events',
  'verb_state',
  'drill_scores',
  'stories',
  'my_words',
  'activity',
] as const;

export interface ProgressFile {
  app: 'kinyarwanda';
  version: string;
  exported_at: string;
  tables: Record<(typeof TABLES)[number], unknown[]>;
  /** The learner's dialogs (decision 308), kept outside the database; missing in older files. */
  dialogs?: unknown[];
  /** Real conversations' notes and minutes (decision 318); missing in older files. */
  realTalk?: unknown;
}

export async function exportProgress(d: KinyaDb = db, now = new Date()): Promise<ProgressFile> {
  const rows = await Promise.all(TABLES.map((t) => d.table(t).toArray()));
  return {
    app: 'kinyarwanda',
    version: APP_VERSION,
    exported_at: now.toISOString(),
    tables: Object.fromEntries(TABLES.map((t, i) => [t, rows[i]!])) as ProgressFile['tables'],
    dialogs: [...listDialogs()],
    realTalk: exportRealTalk(),
  };
}

/** The file's name, e.g. kinyarwanda-progress-2026-11-26.json. */
export const progressFileName = (now = new Date()) =>
  `kinyarwanda-progress-${now.toISOString().slice(0, 10)}.json`;

/** Saves the progress file through the browser's download. */
export async function downloadProgress(): Promise<void> {
  const now = new Date();
  const file = await exportProgress(db, now);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = progressFileName(now);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * Reads a progress file (decision 283): the parsed file, or what is wrong with it. Tables the
 * file lacks (from an older app) come back empty; rows must be objects.
 */
export function readProgressFile(text: string): ProgressFile | string {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'This isn’t a progress file: it can’t be read.';
  }
  const file = raw as Partial<ProgressFile> | null;
  if (!file || file.app !== 'kinyarwanda' || typeof file.tables !== 'object' || !file.tables)
    return 'This isn’t a progress file from this app.';
  const tables = {} as ProgressFile['tables'];
  for (const t of TABLES) {
    const rows = (file.tables as Record<string, unknown>)[t] ?? [];
    if (!Array.isArray(rows) || rows.some((r) => typeof r !== 'object' || r === null))
      return `The file’s ${t.replace('_', ' ')} can’t be read.`;
    tables[t] = rows;
  }
  return {
    app: 'kinyarwanda',
    version: String(file.version ?? ''),
    exported_at: String(file.exported_at ?? ''),
    tables,
    ...(Array.isArray(file.dialogs) ? { dialogs: file.dialogs } : {}),
    ...(file.realTalk !== undefined ? { realTalk: file.realTalk } : {}),
  };
}

/**
 * Replaces the progress on this device with a file's (decision 283). This device keeps its own
 * id, so its time and sync stay its own; the rest of the profile (goal, levels, settings) comes
 * from the file. Answers in the file not yet uploaded go up with the next sync.
 */
export async function restoreProgress(file: ProgressFile, d: KinyaDb = db): Promise<void> {
  const own = await d.profile.toArray();
  await d.transaction(
    'rw',
    [...TABLES].map((t) => d.table(t)),
    async () => {
      for (const t of TABLES) {
        await d.table(t).clear();
        let rows = file.tables[t] as Record<string, unknown>[];
        if (t === 'profile' && own[0])
          rows = rows.slice(0, 1).map((r) => ({ ...r, id: own[0]!.id }));
        await d.table(t).bulkPut(rows);
      }
      if (file.tables.profile.length === 0 && own[0]) await d.profile.put(own[0]);
    },
  );
  restoreDialogs(file.dialogs);
  restoreRealTalk(file.realTalk);
}
