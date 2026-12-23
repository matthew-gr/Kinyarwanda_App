// What the learner said about a card's recording (decisions 205 and 207; learner feedback of 27
// November): it sounds right (the play button turns green), it sounds wrong (the play button
// turns red and the clip no longer plays by itself), or neither yet (gray). Also any re-record
// request sent for it, so the next review still shows it. Kept on this device: what one learner
// hears isn't shown to the others. Signed in, the marks also go to the server, where only the
// learner and admins can read them, to cut wrong recordings again (decision 250).

export type AudioCheck = 'ok' | 'wrong';

const KEY = 'kinyarwanda.audio-checks';
/** Before 0.10.0: only the recordings confirmed as right. */
const OLD_KEY = 'kinyarwanda.audio-ok';
const REQUESTS_KEY = 'kinyarwanda.rerecord-requests';
/** When each mark was made (decision 319), to list the newest first. Missing before 0.96.0. */
const AT_KEY = 'kinyarwanda.audio-checks-at';
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked; the check holds until the app is closed.
  }
}

let checks: Record<string, AudioCheck> = (() => {
  const saved = read<Record<string, AudioCheck> | null>(KEY, null);
  if (saved) return saved;
  const old = read<string[]>(OLD_KEY, []);
  return Object.fromEntries(old.map((id) => [id, 'ok' as const]));
})();
let requests: Record<string, string> = read(REQUESTS_KEY, {});
let markedAt: Record<string, number> = read(AT_KEY, {});
/** Bumped on every change, so React re-renders what reads it. */
let version = 0;

const changed = () => {
  version++;
  for (const fn of listeners) fn();
};

export const audioCheckOf = (formId: string): AudioCheck | null => checks[formId] ?? null;
export const isAudioOk = (formId: string) => checks[formId] === 'ok';
/** Marked wrong: the clip plays only when its button is tapped. */
export const isAudioWrong = (formId: string) => checks[formId] === 'wrong';
export const audioChecksVersion = () => version;
/** Every mark on this device, by form ID. */
export const allAudioChecks = (): Readonly<Record<string, AudioCheck>> => checks;

export function setAudioCheck(formId: string, value: AudioCheck | null): void {
  if ((checks[formId] ?? null) === value) return;
  checks = { ...checks };
  if (value) checks[formId] = value;
  else delete checks[formId];
  write(KEY, checks);
  markedAt = { ...markedAt };
  if (value) markedAt[formId] = Date.now();
  else delete markedAt[formId];
  write(AT_KEY, markedAt);
  changed();
}

/** When the mark on this form was made on this device, if known. */
export const markedAtOf = (formId: string): number | null => markedAt[formId] ?? null;

/**
 * The same recording, though its path changed: the server turns a new WAV into an MP3 of the
 * same name within the hour (convert-audio), and links may carry a query.
 */
export const sameRecording = (a: string | null | undefined, b: string | null | undefined) => {
  const norm = (p: string | null | undefined) =>
    (p ?? '').split('?')[0]!.replace(/\.(wav|mp3)$/i, '');
  return norm(a) === norm(b);
};

/**
 * Forgets the marks and re-record requests of forms whose recording changed (learner feedback
 * of 8 December, decision 263): a new recording needs hearing again.
 */
export function clearAudioChecks(formIds: readonly string[]): void {
  const gone = formIds.filter((id) => id in checks || id in requests);
  if (gone.length === 0) return;
  checks = { ...checks };
  requests = { ...requests };
  for (const id of gone) {
    delete checks[id];
    delete requests[id];
  }
  write(KEY, checks);
  write(REQUESTS_KEY, requests);
  changed();
}

/** Forgets a re-record request sent from this device, once it is withdrawn. */
export function clearRerecordRequest(formId: string): void {
  if (!(formId in requests)) return;
  requests = { ...requests };
  delete requests[formId];
  write(REQUESTS_KEY, requests);
  changed();
}

/** What became of a re-record request for this form, if one was sent from this device. */
export const rerecordRequest = (formId: string): string | null => requests[formId] ?? null;

export function setRerecordRequest(formId: string, status: string): void {
  requests = { ...requests, [formId]: status };
  write(REQUESTS_KEY, requests);
  changed();
}

export function onAudioChecks(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
