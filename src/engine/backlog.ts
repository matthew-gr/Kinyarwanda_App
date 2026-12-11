// A big overdue pile spread over several days (learner feedback: after a break, hundreds of
// cards due at once make people give up). Pure functions: no storage, no clock.
//
// When more than DAILY_BACKLOG cards were due before today began, today takes the ones that have
// waited longest, DAILY_BACKLOG of them; the rest are held back until tomorrow, when the next
// share is taken the same way. Cards that come due today are never held back. The plan is made
// once a day, so the share doesn't change while the learner works through it.

/** Overdue cards taken a day, at most: five rounds of 20. */
export const DAILY_BACKLOG = 100;

export interface BacklogRef {
  itemId: string;
  dueAt: number;
}

export interface BacklogPlan {
  /** The local day the plan is for, as YYYY-MM-DD. */
  day: string;
  /** Items held back until a later day. */
  held: string[];
}

export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Today's plan: the one made earlier today, or a new one from what is overdue now. */
export function planBacklog(
  refs: readonly BacklogRef[],
  now: number,
  prev: BacklogPlan | null,
  limit = DAILY_BACKLOG,
): BacklogPlan {
  const day = dayKey(now);
  if (prev?.day === day) return prev;
  const overdue = refs
    .filter((r) => r.dueAt < startOfDay(now))
    .sort((a, b) => a.dueAt - b.dueAt || a.itemId.localeCompare(b.itemId));
  return { day, held: overdue.slice(limit).map((r) => r.itemId) };
}

/** Days the held cards take, at DAILY_BACKLOG a day, after today. */
export const daysToClear = (held: number, limit = DAILY_BACKLOG) => Math.ceil(held / limit);
