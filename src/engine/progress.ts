// Progress worked out from the answer log. Pure functions: no React, no storage, no clock.
//
// Every device keeps the whole log for its learner. Replaying it in time order gives every
// device the same Learn streaks, the same graduations and the same Review schedule, however
// the answers were split between devices, and however often a sync was retried.

import type { AnswerResult, LearnState, PoolCard } from './learn';
import { fsrsPlaced } from './fsrs';
import type { ReviewSchedule } from './review';
import { scheduleFirst, scheduleNext, type SchedulerKind } from './schedule';

export interface LogEvent {
  id: string;
  itemId: string;
  module: 'learn' | 'review' | 'placement' | 'cousins';
  result: AnswerResult;
  /** Epoch milliseconds. */
  answeredAt: number;
}

export interface ItemProgress {
  /** `got` answers in a row in Learn; 0 once graduated. */
  learnStreak: number;
  /** When Learn graduated the item, or null while it is still being learned. */
  graduatedAt: number | null;
  /** The Review schedule, once graduated. */
  review: ReviewSchedule | null;
  got: number;
  missed: number;
  /** True when the placement check, not Learn, put the item in Review. */
  placed?: boolean;
  /** True when Kinyarwanda Cousins, not Learn, put the item in Review (decision 314). */
  cousin?: boolean;
}

/** The Review stage a placed word starts at: a week between reviews, then a month. */
export const PLACED_STAGE = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A placed word's first review, on one of the next 30 days, so a few come due each day rather
 * than all at once. Taken from the event ID, so every device spreads them the same way.
 */
function placedSchedule(id: string, at: number, kind: SchedulerKind): ReviewSchedule {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const dueAt = at + (1 + (h % 30)) * DAY_MS;
  // FSRS: remembered for about the placed stage's week (decision 206).
  if (kind === 'fsrs') return fsrsPlaced(at, dueAt, 7);
  return { stage: PLACED_STAGE, recheckStep: 0, dueAt };
}

/** Time order, with the event ID breaking ties so every device sorts the same way. */
function byTime(a: LogEvent, b: LogEvent): number {
  return a.answeredAt - b.answeredAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Replays the log. A Learn answer after graduation, or a Review answer before it, can only come
 * from two devices disagreeing for a moment; it counts in the totals but moves nothing.
 * Repeated event IDs count once.
 */
export function rebuildProgress(
  events: readonly LogEvent[],
  graduateStreak: number,
  /** Which scheduler replays the Review answers (decision 206). */
  kind: SchedulerKind = 'ladder',
): Map<string, ItemProgress> {
  const seen = new Set<string>();
  const progress = new Map<string, ItemProgress>();
  for (const e of events.slice().sort(byTime)) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    let p = progress.get(e.itemId);
    if (!p) {
      p = { learnStreak: 0, graduatedAt: null, review: null, got: 0, missed: 0 };
      progress.set(e.itemId, p);
    }
    if (e.module === 'placement') {
      // A word the placement check found known: straight into Review (decision 177).
      if (p.graduatedAt === null) {
        p.graduatedAt = e.answeredAt;
        p.placed = true;
        p.review = placedSchedule(e.id, e.answeredAt, kind);
      }
      continue;
    }
    if (e.module === 'cousins') {
      // Answered right through its Kinyarwanda cousin: straight into Review at the first stage,
      // as Learn's graduation does (decision 314). A miss there is counted and moves nothing.
      if (e.result === 'got') p.got++;
      else p.missed++;
      if (p.graduatedAt === null && e.result === 'got') {
        p.learnStreak = 0;
        p.graduatedAt = e.answeredAt;
        p.cousin = true;
        p.review = scheduleFirst(kind, e.answeredAt);
      }
      continue;
    }
    if (e.result === 'got') p.got++;
    else p.missed++;

    if (e.module === 'learn' && p.graduatedAt === null) {
      p.learnStreak = e.result === 'got' ? p.learnStreak + 1 : 0;
      if (p.learnStreak >= graduateStreak) {
        p.learnStreak = 0;
        p.graduatedAt = e.answeredAt;
        p.review = scheduleFirst(kind, e.answeredAt);
      }
    } else if (e.module === 'review' && p.review) {
      p.review = scheduleNext(kind, p.review, e.result, e.answeredAt);
    }
  }
  return progress;
}

/**
 * Folds progress from the whole log into one device's Learn state. Items introduced on another
 * device join this pool (introductions are made in rank order, so the introduced items are
 * always the first ones in `order`); items graduated anywhere leave it; streaks come from the
 * log. This device keeps its own round order and the card on screen, when that item is still
 * being learned.
 */
export function mergeLearnState(
  state: LearnState,
  progress: ReadonlyMap<string, ItemProgress>,
): LearnState {
  const { order, tierEnds } = state;
  let nextIndex = state.nextIndex;
  order.forEach((id, i) => {
    if (progress.has(id) && i + 1 > nextIndex) nextIndex = i + 1;
  });

  const graduatedHere = new Set(state.graduated);
  const isGraduated = (id: string) =>
    graduatedHere.has(id) || (progress.get(id)?.graduatedAt ?? null) !== null;

  const localStreak = new Map(state.pool.map((c) => [c.itemId, c.streak]));
  const pool: PoolCard[] = order
    .slice(0, nextIndex)
    .filter((id) => !isGraduated(id))
    .map((itemId) => ({
      itemId,
      streak: progress.get(itemId)?.learnStreak ?? localStreak.get(itemId) ?? 0,
    }));
  const inPool = new Set(pool.map((c) => c.itemId));

  const graduated = [
    ...state.graduated,
    ...order.slice(0, nextIndex).filter((id) => isGraduated(id) && !graduatedHere.has(id)),
  ];

  let tier = state.tier;
  while (tier < tierEnds.length - 1 && nextIndex > tierEnds[tier]!) tier++;

  const current = state.current && inPool.has(state.current.itemId) ? state.current : null;

  return {
    ...state,
    tier,
    nextIndex,
    pool,
    intros: state.intros.filter((id) => inPool.has(id)),
    queue: state.queue.filter((id) => inPool.has(id)),
    current,
    graduated,
  };
}
