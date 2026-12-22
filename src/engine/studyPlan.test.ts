import { describe, expect, it } from 'vitest';
import {
  blocksOn,
  calendarFile,
  colourOf,
  freezeCap,
  rollFor,
  studyStreak,
  timelineRange,
  cutoffAt,
  dayStarted,
  validCutoff,
  type Colour,
  type StudyDay,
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
  frozenDays: [],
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
      frozenDays: [],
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

  it('yellow while it runs for any learning time, without answers (decision 310)', () => {
    expect(colourOf(b, [], [[t('09:02'), t('09:11')]], t('09:12'))).toBe('yellow');
    expect(colourOf(b, [], [], t('09:12'))).toBe('now');
    // A few seconds of taps, passing through, don't.
    expect(colourOf(b, [], [[t('09:02'), t('09:02') + 20_000]], t('09:12'))).toBe('now');
  });

  it('yellow for one answer, green for 10 minutes of learning', () => {
    expect(colourOf(b, [t('09:05')], [], t('09:06'))).toBe('yellow');
    expect(colourOf(b, [t('08:59')], [], t('10:30'))).toBe('red');
    expect(colourOf(b, [], [[t('09:10'), t('09:20')]], t('09:30'))).toBe('green');
    // Only the part inside the hour counts: 8 minutes, practised but not green (decision 310).
    expect(colourOf(b, [], [[t('08:52'), t('09:08')]], t('10:30'))).toBe('yellow');
    expect(colourOf(b, [], [[t('08:40'), t('08:58')]], t('10:30'))).toBe('red');
  });

  it('a short block needs half its length', () => {
    const short = { start: t('09:40'), end: t('10:00') };
    expect(colourOf(short, [], [[t('09:41'), t('09:51')]], t('10:00'))).toBe('green');
    const quarter = { start: t('09:00'), end: t('09:16') };
    expect(colourOf(quarter, [], [[t('09:01'), t('09:09')]], t('09:20'))).toBe('green');
  });
});

describe('study times: the streak and hour freezes (decision 298)', () => {
  const C = { y: 'yellow', g: 'green', r: 'red', o: 'off', n: 'now' } as const;
  let clock = 0;
  /** One day per string: its hours as letters, a capital G started on time; `+` met the goal. */
  const days = (...ds: string[]): StudyDay[] =>
    ds.map((d, i) => ({
      day: `2026-12-${String(i + 1).padStart(2, '0')}`,
      goal: d.endsWith('+'),
      hours: [...d.replace('+', '')].map((c) => ({
        start: (clock += 3_600_000),
        colour: C[c.toLowerCase() as keyof typeof C] as Colour,
        onTime: c === 'G',
      })),
    }));

  it('yellow and green add one, a frozen day and a running hour add nothing', () => {
    expect(studyStreak(days('ygyon'), 3).current).toBe(3);
  });

  it('starts with one freeze, which saves the first red hour', () => {
    const s = studyStreak(days('yyry'), 3);
    expect(s.current).toBe(3);
    expect(s.freezes).toBe(0);
    expect(s.colours[2]).toBe('frozen');
  });

  it('a red hour with no freeze ends the streak, keeping the best', () => {
    const s = studyStreak(days('yyyrry'), 3);
    expect(s.current).toBe(1);
    expect(s.best).toBe(3);
  });

  it('the first green hour after the streak ends earns a freeze at once', () => {
    const s = studyStreak(days('yrrg'), 3);
    expect(s.current).toBe(1);
    expect(s.freezes).toBe(1);
  });

  it('green hours win nothing on a day short of the goal', () => {
    const s = studyStreak(days('gggggg'), 3);
    expect(s.dice).toEqual([]);
    expect(s.freezes).toBe(1);
  });

  it('a goal day rolls a die per green hour, at better odds on time, up to the cap', () => {
    const s = studyStreak(days('ggyGGg+'), 3);
    const d = s.dice[0]!;
    expect(d.dice.map((x) => x.odds)).toEqual([1 / 3, 1 / 3, 1 / 2, 1 / 2, 1 / 3]);
    expect(s.freezes).toBe(Math.min(3, 1 + d.dice.filter((x) => x.win).length));
    expect(s.freezes).toBeLessThanOrEqual(3);
  });

  it('about one freeze for every three green hours over many goal days', () => {
    let wins = 0;
    let rolls = 0;
    for (let i = 0; i < 300; i++) {
      for (const d of studyStreak(days('gggggg+'), 100).dice)
        for (const x of d.dice) {
          rolls++;
          if (x.win && !x.sure) wins++;
        }
    }
    expect(wins / rolls).toBeGreaterThan(0.28);
    expect(wins / rolls).toBeLessThan(0.39);
  });

  it('after a goal day whose dice all miss, the next goal day’s first die is certain', () => {
    // Find a day whose dice all miss, then check the next goal day.
    for (let i = 0; i < 200; i++) {
      const s = studyStreak(days('g+', 'g+'), 5);
      if (!s.dice[0]!.dice[0]!.win) {
        expect(s.dice[1]!.dice[0]).toMatchObject({ win: true, sure: true });
        return;
      }
    }
    throw new Error('no missed die found');
  });

  it('keeps at most half the hours of the longest planned day', () => {
    expect(freezeCap(plan('09:00', '15:00'))).toBe(3);
    expect(freezeCap(plan('09:00', '10:00'))).toBe(1);
    expect(
      freezeCap({
        windows: [
          { days: [1], from: '09:00', to: '11:00' },
          { days: [6], from: '08:00', to: '18:00' },
        ],
      }),
    ).toBe(5);
  });

  it('a die is fixed by its hour', () => {
    expect(rollFor(1_000_000_000_000)).toBe(rollFor(1_000_000_000_000));
    expect(rollFor(1_000_000_000_000)).not.toBe(rollFor(1_000_003_600_000));
  });
});

describe('study times: the calendar', () => {
  it('makes a weekly event with a reminder for each window', () => {
    const ics = calendarFile(plan('09:00', '13:00'), t('15:00'));
    expect(ics).toContain('DTSTART:20261217T090000');
    expect(ics).toContain('DTEND:20261217T130000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH');
    expect(ics).toContain('TRIGGER:-PT5M');
    expect(ics.split('BEGIN:VEVENT')).toHaveLength(2);
  });
});

describe('study times: the timeline’s range (decision 300)', () => {
  const week = (): StudyPlan => ({
    windows: [
      { days: [1, 2], from: '09:30', to: '12:00' },
      { days: [4], from: '14:00', to: '16:45' },
    ],
    since: 0,
    frozenDays: [],
  });

  it('shows the whole day without a plan', () => {
    expect(timelineRange(null, [], DAY)).toEqual({ from: 0, to: 24, labels: [0, 6, 12, 18, 24] });
  });

  it('runs from the week’s earliest start to its latest end, in whole hours', () => {
    expect(timelineRange(week(), [], DAY)).toEqual({
      from: 9,
      to: 17,
      labels: [9, 11, 13, 15, 17],
    });
  });

  it('widens by whole hours for learning outside the study times', () => {
    const r = timelineRange(week(), [[t('07:40'), t('07:55')]], DAY);
    expect(r.from).toBe(7);
    expect(r.to).toBe(17);
    expect(r.labels).toEqual([7, 9, 11, 13, 15, 17]);
    expect(timelineRange(week(), [[t('21:10'), t('21:20')]], DAY)).toMatchObject({
      to: 22,
      labels: [9, 12, 15, 18, 22],
    });
  });
});

describe('cut-offs (decision 305)', () => {
  // Thursday is weekday 4.
  const plan = (cutoffs?: Record<string, string>): StudyPlan => ({
    windows: [{ days: [4], from: '09:00', to: '13:00' }],
    since: 0,
    frozenDays: [],
    cutoffs,
  });

  it('is no earlier than the day’s last study time', () => {
    expect(validCutoff(plan(), 4, '13:00')).toBe(true);
    expect(validCutoff(plan(), 4, '21:30')).toBe(true);
    expect(validCutoff(plan(), 4, '12:30')).toBe(false);
    // A day with nothing planned takes any time.
    expect(validCutoff(plan(), 5, '08:00')).toBe(true);
  });

  it('falls on its weekday only', () => {
    expect(cutoffAt(plan({ 4: '21:30' }), DAY)).toBe(t('21:30'));
    expect(cutoffAt(plan({ 5: '21:30' }), DAY)).toBeNull();
  });

  it('a day has begun once its first hour starts, or its cut-off has passed', () => {
    expect(dayStarted(plan(), t('08:59'))).toBe(false);
    expect(dayStarted(plan(), t('09:00'))).toBe(true);
    // A day with no hours of its own begins at its cut-off.
    const friday = { ...plan({ 5: '20:00' }), windows: [] };
    expect(dayStarted(friday, t('19:59', '2026-12-18'))).toBe(false);
    expect(dayStarted(friday, t('20:00', '2026-12-18'))).toBe(true);
  });

  it('the timeline runs to the day’s cut-off', () => {
    expect(timelineRange(plan({ 4: '21:30' }), [], DAY)).toMatchObject({ from: 9, to: 22 });
    expect(timelineRange(plan({ 5: '21:30' }), [], DAY)).toMatchObject({ from: 9, to: 13 });
  });
});
