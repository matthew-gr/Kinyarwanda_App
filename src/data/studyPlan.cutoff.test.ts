// @vitest-environment jsdom
// The day lock (decision 305): once today has begun, changes wait for tomorrow.
import { beforeEach, describe, expect, it } from 'vitest';
import { latestPlan, loadPending, loadPlan, setCutoffs, setWindows } from './studyPlan';

const t = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00`).getTime();
const THU = '2026-12-17';

describe('study plan changes', () => {
  beforeEach(() => localStorage.clear());

  it('apply at once before today’s first hour', () => {
    setWindows([{ days: [4], from: '09:00', to: '12:00' }], t(THU, '08:00'));
    setCutoffs({ 4: '21:00' }, t(THU, '08:30'));
    expect(loadPlan(t(THU, '08:30'))?.cutoffs).toEqual({ 4: '21:00' });
    expect(loadPending(t(THU, '08:30'))).toBeNull();
  });

  it('wait for tomorrow once today has begun, then take over', () => {
    setWindows([{ days: [4, 5], from: '09:00', to: '12:00' }], t(THU, '08:00'));
    setCutoffs({ 4: '21:00' }, t(THU, '08:10'));
    // Smaller hours and a later cut-off, at 10:00: today stays as it was.
    setWindows([{ days: [4, 5], from: '09:00', to: '10:00' }], t(THU, '10:00'));
    setCutoffs({ 4: '23:00' }, t(THU, '10:05'));
    const today = loadPlan(t(THU, '10:10'))!;
    expect(today.windows[0]!.to).toBe('12:00');
    expect(today.cutoffs).toEqual({ 4: '21:00' });
    expect(latestPlan(t(THU, '10:10'))).toEqual({
      windows: [{ days: [4, 5], from: '09:00', to: '10:00' }],
      cutoffs: { 4: '23:00' },
    });
    // Friday: the changes are the plan, counting from midnight.
    const friday = loadPlan(t('2026-12-18', '07:00'))!;
    expect(friday.windows[0]!.to).toBe('10:00');
    expect(friday.cutoffs).toEqual({ 4: '23:00' });
    expect(friday.since).toBe(t('2026-12-18', '00:00'));
    expect(loadPending(t('2026-12-18', '07:00'))).toBeNull();
  });
});
