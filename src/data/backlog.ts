// Today's share of a big overdue pile (engine/backlog.ts), the plan kept on this device for the
// day so the share holds while the learner works through it.

import { planBacklog, type BacklogPlan, type BacklogRef } from '../engine/backlog';
import { perLanguageKey } from './language';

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
