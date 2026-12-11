// What a learner got wrong in the exercises comes back until it is known (learner feedback of
// 10 December: "repeat what I get wrong to make sure that I master everything"). Pure
// functions: no React, no storage.
//
// A miss puts a question in the book, due at once: it comes again later in the same session,
// and in the next one. Each right answer once it is due moves it on a box: again tomorrow, then
// in three days; right then, it leaves the book. A miss starts it over.

import { pickFresh } from './drill';
import type { Rng } from './random';

export interface RepeatEntry<Q = unknown> {
  /** The question as asked, to ask again; for the timed drills, the prompt's id. */
  q: Q;
  /** 0 just missed, 1 right once since, 2 right twice. */
  box: number;
  due: number;
}
export type RepeatBook = Record<string, RepeatEntry>;

const DAY = 86_400_000;
/** The wait after a right answer, by the box it moves to; right in the last box, it is known. */
const WAITS = [0, DAY, 3 * DAY];

/** Fields that change each time a question is dealt: the shuffled choices. */
const DEALT = new Set(['options', 'right']);

/** The same question gives the same key, however its choices were shuffled. */
export function questionKey(q: unknown): string {
  return JSON.stringify(q, (k, v: unknown) =>
    DEALT.has(k)
      ? undefined
      : v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
        : v,
  );
}

/** The book after an answer: a miss is due now; a right answer when due moves it on. */
export function noteAnswer(
  book: RepeatBook,
  key: string,
  q: unknown,
  right: boolean,
  now: number,
): RepeatBook {
  if (!right) return { ...book, [key]: { q, box: 0, due: now } };
  const e = book[key];
  if (!e || e.due > now) return book;
  const box = e.box + 1;
  const next = { ...book };
  if (box >= WAITS.length) delete next[key];
  else next[key] = { q: e.q, box, due: now + WAITS[box]! };
  return next;
}

/** The entries due now, longest waiting first. */
export function dueEntries(book: RepeatBook, now: number): [string, RepeatEntry][] {
  return Object.entries(book)
    .filter(([, e]) => e.due <= now)
    .sort(([, a], [, b]) => a.due - b.due);
}

export const dueCount = (book: RepeatBook, now: number) => dueEntries(book, now).length;

/**
 * A session's questions with the ones due put first, up to half the session, in place of fresh
 * ones; the session keeps its length.
 */
export function withRepeats<Q>(fresh: readonly Q[], book: RepeatBook, now: number): Q[] {
  const max = Math.ceil(fresh.length / 2);
  const due = dueEntries(book, now)
    .slice(0, max)
    .map(([, e]) => e.q as Q);
  const keys = new Set(due.map(questionKey));
  const rest = fresh.filter((q) => !keys.has(questionKey(q)));
  return [...due, ...rest].slice(0, Math.max(fresh.length, due.length));
}

/** The questions missed in a pass, each once, to ask again at the end of the session. */
export function missedIn<Q>(answers: readonly { question: Q; right: boolean }[]): Q[] {
  const seen = new Set<string>();
  const out: Q[] = [];
  for (const a of answers) {
    if (a.right) continue;
    const k = questionKey(a.question);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a.question);
  }
  return out;
}

/**
 * For the timed drills: every other prompt is one due again, if any, not among the last two
 * shown; the rest as before.
 */
export function pickWithRepeats<T extends { id: string }>(
  pool: readonly T[],
  recent: readonly string[],
  rng: Rng,
  book: RepeatBook,
  now: number,
  /** How many prompts came before in the session. */
  turn: number,
): T {
  const avoid = new Set(recent.slice(-2));
  const byId = new Map(pool.map((p) => [p.id, p]));
  const due = dueEntries(book, now)
    .map(([key]) => byId.get(key))
    .filter((p): p is T => p !== undefined && !avoid.has(p.id));
  if (due.length > 0 && turn % 2 === 1) return due[0]!;
  return pickFresh(pool, recent, rng);
}
