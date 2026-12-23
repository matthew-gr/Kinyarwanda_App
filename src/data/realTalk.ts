// Real conversations (decision 318): the learner's notes and minutes, kept on this device only,
// for each course language, and in the progress file the learner downloads themself. Nothing
// here goes to the server: the notes are about other people.

import {
  clampMinutes,
  MINUTE_MS,
  parseRealTalk,
  provenMinutes,
  type RealTalk,
  type TalkEntry,
  type TalkNote,
} from '../engine/realTalk';
import { perLanguageKey } from './language';

const KEY = perLanguageKey('kinyarwanda.realTalk');
const listeners = new Set<() => void>();
let version = 0;

function read(): RealTalk {
  try {
    return parseRealTalk(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return { notes: [], minutes: {} };
  }
}

let talk: RealTalk = read();

function save(next: RealTalk): void {
  talk = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the notes last until the app closes.
  }
  version++;
  for (const f of listeners) f();
}

export const onRealTalk = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const realTalkVersion = () => version;
export const getRealTalk = (): RealTalk => talk;

/** A day's proven conversation time, in ms, for the day's goal. */
export const talkMsOn = (day: string) => provenMinutes(talk, day) * MINUTE_MS;

export function setMinutes(day: string, minutes: number): void {
  save({ ...talk, minutes: { ...talk.minutes, [day]: clampMinutes(minutes) } });
}

const stamp = () => new Date().toISOString();

export function addNote(who: string): TalkNote {
  const note: TalkNote = {
    id: crypto.randomUUID(),
    who: who.trim(),
    entries: [],
    updatedAt: stamp(),
  };
  save({ ...talk, notes: [note, ...talk.notes] });
  return note;
}

function changeNote(id: string, f: (n: TalkNote) => TalkNote): void {
  save({
    ...talk,
    notes: talk.notes.map((n) => (n.id === id ? { ...f(n), updatedAt: stamp() } : n)),
  });
}

export const renameNote = (id: string, who: string) =>
  changeNote(id, (n) => ({ ...n, who: who.trim() || n.who }));

export function removeNote(id: string): void {
  save({ ...talk, notes: talk.notes.filter((n) => n.id !== id) });
}

/** A new line or missing word, proving a minute of `day`. */
export function addEntry(noteId: string, entry: Omit<TalkEntry, 'id'>): void {
  changeNote(noteId, (n) => ({
    ...n,
    entries: [...n.entries, { ...entry, text: entry.text.trim(), id: crypto.randomUUID() }],
  }));
}

/** Editing keeps the day it was written: it still proves that day's minute. */
export function editEntry(noteId: string, entryId: string, change: Partial<TalkEntry>): void {
  changeNote(noteId, (n) => ({
    ...n,
    entries: n.entries.map((e) =>
      e.id === entryId ? { ...e, ...change, id: e.id, day: e.day } : e,
    ),
  }));
}

export function removeEntry(noteId: string, entryId: string): void {
  changeNote(noteId, (n) => ({ ...n, entries: n.entries.filter((e) => e.id !== entryId) }));
}

/** The note missing words go in since decision 321: no person named. */
export const MISSING_NOTE = 'missing';

/** A word or phrase the learner was missing in a conversation: it proves a minute of `day`. */
export function addMissing(text: string, en: string, day: string): void {
  if (!talk.notes.some((n) => n.id === MISSING_NOTE))
    save({
      ...talk,
      notes: [{ id: MISSING_NOTE, who: '', entries: [], updatedAt: stamp() }, ...talk.notes],
    });
  addEntry(MISSING_NOTE, { kind: 'missing', text, ...(en.trim() ? { en: en.trim() } : {}), day });
}

/** Every missing word or phrase, newest first, with the note it is in. */
export const allMissing = (t: RealTalk = talk): { noteId: string; entry: TalkEntry }[] =>
  t.notes
    .flatMap((n) =>
      n.entries.filter((e) => e.kind === 'missing').map((entry) => ({ noteId: n.id, entry })),
    )
    .reverse()
    .sort((a, b) => b.entry.day.localeCompare(a.entry.day));

/** For the progress file (Backup). */
export const exportRealTalk = (): RealTalk => talk;
export function restoreRealTalk(v: unknown): void {
  if (v !== undefined) save(parseRealTalk(v));
}
