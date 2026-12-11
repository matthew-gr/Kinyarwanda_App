// How the learner is doing with Review today, for Home and the end of a round (decision 201):
// how many review answers they have given today, and how long a card takes them.

import { heldBack } from './backlog';
import { secondsPerCard } from '../engine/rounds';
import { db, type KinyaDb } from './db';

export interface ReviewPace {
  /** Review answers given today, on this device or synced from another. */
  reviewedToday: number;
  /** Seconds a card takes this learner, from the last week's review answers. */
  secondsPerCard: number;
}

export async function loadReviewPace(now: number, d: KinyaDb = db): Promise<ReviewPace> {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const recent = (await d.answer_events.where('answered_at').above(weekAgo).toArray()).filter(
    (e) => e.module === 'review',
  );
  const times = recent.map((e) => Date.parse(e.answered_at));
  return {
    reviewedToday: times.filter((t) => t >= start.getTime()).length,
    secondsPerCard: secondsPerCard(times),
  };
}

/** Items due in Review now. */
/** Cards due now, less those of a big overdue pile held back to later days (decision 291). */
export async function countDue(now: number, d: KinyaDb = db): Promise<number> {
  const due = await d.review_items
    .where('due_at')
    .belowOrEqual(new Date(now).toISOString())
    .toArray();
  const held = heldBack(
    due.map((r) => ({ itemId: r.item_id, dueAt: Date.parse(r.due_at) })),
    now,
  );
  return due.filter((r) => !held.has(r.item_id)).length;
}
