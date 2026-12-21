// Today's share of a big overdue pile (engine/backlog.ts), the plan kept on this device for the
// day so the share holds while the learner works through it.

import { dayKey, planBacklog, type BacklogPlan, type BacklogRef } from '../engine/backlog';
import { perLanguageKey } from './language';
import { progressChanged } from './signals';

const KEY = perLanguageKey('kinyarwanda.backlog');

function read(): BacklogPlan | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as BacklogPlan | null;
  } catch {
    return null;
  }
}

/** The items held back to a later day, as of `now`. */
export function heldBack(refs: readonly BacklogRef[], now: number): Set<string> {
  const prev = read();
  // Nothing loaded yet: no plan to keep for the day.
  if (refs.length === 0) return new Set(prev?.held ?? []);
  const plan = planBacklog(refs, now, prev);
  if (plan !== prev) {
    try {
      localStorage.setItem(KEY, JSON.stringify(plan));
    } catch {
      // Storage blocked: the plan is made again on each look, from what is overdue then.
    }
  }
  return new Set(plan.held);
}

/** How many cards today's plan holds back, without loading the reviews (History). */
export function heldToday(now: number): number {
  const plan = read();
  return plan?.day === dayKey(now) ? plan.held.length : 0;
}

/**
 * Brings the held cards back into today's reviews (learner feedback of 21 December, decision
 * 300). Tomorrow plans afresh from whatever is overdue then.
 */
export function releaseHeld(now: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day: dayKey(now), held: [] } satisfies BacklogPlan));
  } catch {
    // Storage blocked: nothing was kept either, so the plan is made again on each look.
  }
  progressChanged.emit();
}
