import { describe, expect, it } from 'vitest';
import { daysToClear, planBacklog } from './backlog';

const DAY = 86_400_000;
const now = new Date(2026, 11, 11, 10).getTime();

describe('a big overdue pile is spread over days', () => {
  const refs = [
    ...Array.from({ length: 250 }, (_, i) => ({ itemId: `old${i}`, dueAt: now - 5 * DAY + i })),
    { itemId: 'today', dueAt: now - 1000 },
  ];

  it('takes the 100 waiting longest today and holds the rest, never today’s', () => {
    const plan = planBacklog(refs, now, null);
    expect(plan.held).toHaveLength(150);
    expect(plan.held).not.toContain('old0');
    expect(plan.held).toContain('old100');
    expect(plan.held).not.toContain('today');
    expect(daysToClear(plan.held.length)).toBe(2);
  });

  it('keeps the day’s plan, and makes a new one the next day', () => {
    const plan = planBacklog(refs, now, null);
    expect(planBacklog(refs.slice(0, 10), now + 1000, plan)).toBe(plan);
    expect(planBacklog(refs.slice(100), now + DAY, plan).held).toHaveLength(51);
  });

  it('holds nothing back below the limit', () => {
    expect(planBacklog(refs.slice(0, 80), now, null).held).toEqual([]);
  });
});
