// Real conversations (decision 318; learner feedback of 23 December): time spent speaking the
// language with people, outside the app. It counts toward the day's goal, not as time in the
// app, so the app and real conversations don't compete. The proof is the learner's notes: one
// note per person talked with, and every line written on a day, or word or phrase found
// missing, proves one minute of that day. Pure: no React, no storage.

/** A line of a note, or a word or phrase the learner was missing. */
export interface TalkEntry {
  id: string;
  kind: 'line' | 'missing';
  text: string;
  /** For a missing word: its meaning in English, if the learner knows it. */
  en?: string;
  /** The day it was written, YYYY-MM-DD: the day whose minutes it proves. */
  day: string;
  /** Added to My words. */
  added?: boolean;
}

/** One note per person talked with, named however the learner likes ("the tailor"). */
export interface TalkNote {
  id: string;
  who: string;
  entries: TalkEntry[];
  updatedAt: string;
}

export interface RealTalk {
  notes: TalkNote[];
  /** Minutes the learner said they talked, by day. */
  minutes: Record<string, number>;
}

export const MINUTE_MS = 60_000;
/** The most minutes a day can claim: a whole day of conversations is already plenty. */
export const MAX_MINUTES = 600;

/** Lines and missing words written on a day: each proves a minute. */
export const proofOn = (t: RealTalk, day: string) =>
  t.notes.reduce(
    (n, note) => n + note.entries.filter((e) => e.day === day && e.text.trim()).length,
    0,
  );

/** A day's minutes that count: those claimed, as far as the notes prove them. */
export function provenMinutes(t: RealTalk, day: string): number {
  return Math.min(t.minutes[day] ?? 0, proofOn(t, day));
}

/** The minutes claimed but not yet proven: lines still to write. */
export const linesToWrite = (t: RealTalk, day: string) =>
  Math.max(0, (t.minutes[day] ?? 0) - proofOn(t, day));

/** Claimed minutes kept whole and within 0 to MAX_MINUTES. */
export const clampMinutes = (n: number) =>
  Math.max(0, Math.min(MAX_MINUTES, Math.round(Number.isFinite(n) ? n : 0)));

/** Reads a stored or restored value, keeping only what has the right shape. */
export function parseRealTalk(v: unknown): RealTalk {
  const o = (v ?? {}) as Partial<RealTalk>;
  const notes = Array.isArray(o.notes)
    ? o.notes.filter(
        (n): n is TalkNote =>
          !!n && typeof n.id === 'string' && typeof n.who === 'string' && Array.isArray(n.entries),
      )
    : [];
  const minutes: Record<string, number> = {};
  if (o.minutes && typeof o.minutes === 'object')
    for (const [day, n] of Object.entries(o.minutes))
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof n === 'number') minutes[day] = clampMinutes(n);
  return { notes, minutes };
}
