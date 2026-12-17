import { describe, expect, it } from 'vitest';
import {
  blocksOn,
  calendarFile,
  canTakeOff,
  colourOf,
  studyStreak,
  type Colour,
  type StudyPlan,
} from './studyPlan';

// Thursday 17 December 2026.
const DAY = '2026-12-17';
const t = (hhmm: string, day = DAY) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, mo - 1, d, h, m).getTime();
};
const clock = (b: { start: number; end: number }) => {
  const f = (x: number) => {
    const d = new Date(x);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return `${f(b.start)}-${f(b.end)}`;
};
const plan = (from: string, to: string, days = [1, 2, 3, 4]): StudyPlan => ({
  windows: [{ days, from, to }],
  since: 0,
  daysOff: [],
});

describe('study times: hour blocks (decision 295)', () => {
  it('cuts a window into hours', () => {
    expect(blocksOn(plan('09:00', '13:00'), DAY).map(clock)).toEqual([
      '09:00-10:00',
      '10:00-11:00',
      '11:00-12:00',
      '12:00-13:00',
    ]);
  });

  it('keeps a piece of 15 minutes or more, and folds a shorter one into the next hour', () => {
    expect(blocksOn(plan('09:40', '11:00'), DAY).map(clock)).toEqual([
      '09:40-10:00',
      '10:00-11:00',
    ]);
    expect(blocksOn(plan('09:55', '11:00'), DAY).map(clock)).toEqual(['09:55-11:00']);
    expect(blocksOn(plan('09:00', '10:40'), DAY).map(clock)).toEqual([
      '09:00-10:00',
      '10:00-10:40',
    ]);
    expect(blocksOn(plan('09:00', '10:10'), DAY).map(clock)).toEqual(['09:00-10:10']);
  });

  it('only on the planned days, with overlapping windows as one', () => {
    expect(blocksOn(plan('09:00', '10:00', [1]), DAY)).toEqual([]);
    const p: StudyPlan = {
      windows: [
        { days: [4], from: '09:00', to: '10:30' },
        { days: [4], from: '10:00', to: '11:00' },
        { days: [4], from: '14:00', to: '16:00' },
      ],
      since: 0,
      daysOff: [],
    };
    expect(blocksOn(p, DAY).map(clock)).toEqual([
      '09:00-10:00',
      '10:00-11:00',
      '14:00-15:00',
      '15:00-16:00',
    ]);
  });
});

describe('study times: colours', () => {
  const b = { start: t('09:00'), end: t('10:00') };

  it('grey while it runs, red once it ends without practice', () => {
    expect(colourOf(b, [], [], t('08:00'))).toBe('planned');
    expect(colourOf(b, [], [], t('09:30'))).toBe('now');
    expect(colourOf(b, [], [], t('10:00'))).toBe('red');
    expect(colourOf(b, [], [], t('10:00'), true)).toBe('off');
  });

  it('yellow for one answer, green for 10 minutes of learning', () => {
    expect(colourOf(b, [t('09:05')], [], t('09:06'))).toBe('yellow');
    expect(colourOf(b, [t('08:59')], [], t('10:30'))).toBe('red');
    expect(colourOf(b, [], [[t('09:10'), t('09:20')]], t('09:30'))).toBe('green');
    // Only the part inside the hour counts.
    expect(colourOf(b, [], [[t('08:52'), t('09:08')]], t('10:30'))).toBe('red');
  });

  it('a short block needs half its length', () => {
    const short = { start: t('09:40'), end: t('10:00') };
    expect(colourOf(short, [], [[t('09:41'), t('09:51')]], t('10:00'))).toBe('green');
    const quarter = { start: t('09:00'), end: t('09:16') };
    expect(colourOf(quarter, [], [[t('09:01'), t('09:09')]], t('09:20'))).toBe('green');
  });
});

describe('study times: the streak and hour freezes', () => {
  const run = (s: string) =>
    studyStreak(
      [...s].map((c) => ({ y: 'yellow', g: 'green', r: 'red', o: 'off', n: 'now' })[c] as Colour),
    );

  it('yellow and green add one, a day off and a running hour add nothing', () => {
    expect(run('ygyon').current).toBe(3);
  });

  it('starts with one freeze, which saves the first red hour', () => {
    const s = run('yyry');
    expect(s.current).toBe(3);
    expect(s.freezes).toBe(0);
    expect(s.colours[2]).toBe('frozen');
  });

  it('a red hour with no freeze ends the streak, keeping the best', () => {
    const s = run('yyyrry');
    expect(s.current).toBe(1);
    expect(s.best).toBe(3);
  });

  it('earns a freeze for every 3 green hours, at most 2 in hand', () => {
    expect(run('ggg').freezes).toBe(2);
    const full = run('gggggggg');
    expect(full.freezes).toBe(2);
    // The count waits one short while full, so a freeze used is earned back by the next green.
    expect(full.progress).toBe(2);
    expect(run('ggggggggrg').freezes).toBe(2);
  });

  it('the first green hour after the streak ends earns a freeze at once', () => {
    const s = run('yrrg');
    expect(s.current).toBe(1);
    expect(s.freezes).toBe(1);
  });
});

describe('study times: days off and the calendar', () => {
  it('one day off a week, declared before the day’s first hour starts', () => {
    const p = plan('09:00', '13:00');
    expect(canTakeOff(p, DAY, t('08:00'))).toBe(true);
    expect(canTakeOff(p, DAY, t('09:00'))).toBe(false);
    // Friday isn't planned.
    expect(canTakeOff(p, '2026-12-18', t('08:00'))).toBe(false);
    const taken = { ...p, daysOff: ['2026-12-16'] };
    expect(canTakeOff(taken, DAY, t('08:00'))).toBe(false);
    expect(canTakeOff(taken, '2026-12-21', t('08:00'))).toBe(true);
  });

  it('makes a weekly event with a reminder for each window', () => {
    const ics = calendarFile(plan('09:00', '13:00'), t('15:00'));
    expect(ics).toContain('DTSTART:20261217T090000');
    expect(ics).toContain('DTEND:20261217T130000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH');
    expect(ics).toContain('TRIGGER:-PT5M');
    expect(ics.split('BEGIN:VEVENT')).toHaveLength(2);
  });
});
