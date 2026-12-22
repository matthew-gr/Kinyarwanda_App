// Study times (decision 295; learner feedback of 17 December). Pure functions: no React, no
// storage; the clock comes in as `now`.
//
// The learner plans when they study: windows of days and times (Monday to Thursday, 9:00 to
// 13:00). Each window is cut into hour blocks (9:00 to 9:59, 10:00 to 10:59); a piece shorter
// than 15 minutes at either end joins its neighbour (a plan from 9:55 starts with 9:55 to
// 10:59). Each block takes a colour:
//   - yellow: the learner answered at least once in it (what also keeps the day streak);
//   - green: they learned for at least 10 minutes in it (half the block, if it's shorter than
//     20 minutes);
//   - grey while it runs without either, red once it has ended without either;
//   - frozen: red, but an hour freeze saved the streak; off: a day the day streak's freeze
//     covered, which freezes all its hours (decision 300).
// Yellow and green hours add one to the study streak, red ones end it unless an hour freeze
// saves it. A day the day streak's weekly freeze covers freezes all its hours (decision 300).
//
// Hour freezes (decision 298; learner feedback of 17 and 21 December): one to start with, and
// the first green hour after the streak ends earns one at once. Otherwise they are won on days
// the daily goal is reached: learning time that day, anywhere in it, at least the day's planned
// time. Then each green hour rolls a die: a freeze 1 time in 3, or 1 in 2 if the learner started
// in its first 5 minutes. 5 hours 54 minutes of a 6-hour day win nothing. A goal day whose dice
// all miss makes the next goal day's first die certain. At most half the hours of the longest
// planned day are kept (3 for 6 hours), at least 1.

export interface StudyWindow {
  /** Days of the week, 0 for Sunday to 6 for Saturday, as Date.getDay(). */
  days: number[];
  /** "09:00": the start, local time. */
  from: string;
  /** "13:00": the end, local time; "24:00" for midnight. */
  to: string;
}

export interface StudyPlan {
  windows: StudyWindow[];
  /** When the plan was last changed: blocks before it don't count unless already settled. */
  since: number;
  /**
   * Days the day streak's freeze covered ("2026-12-17"), which freeze all their hours too
   * (decision 300). Worked out from the day streak when the status loads, not kept.
   */
  frozenDays: string[];
  /**
   * Each weekday's cut-off ("21:30"), by Date.getDay() as a string (decision 305): learning time
   * after it doesn't count toward that day's goal. None: the whole day counts.
   */
  cutoffs?: Record<string, string>;
}

export interface Block {
  start: number;
  /** Exclusive: 10:00 for the 9:00 to 9:59 block. */
  end: number;
}

export type Colour = 'planned' | 'now' | 'yellow' | 'green' | 'red' | 'frozen' | 'off';

const MINUTE = 60_000;
/** A piece of an hour shorter than this joins the hour next to it. */
export const FOLD_MIN = 15;
/** Learning this long in a block makes it green. */
export const GREEN_MIN = 10;
/** A green hour's chance of a freeze on a goal day; started on time, the better one. */
export const DIE_ODDS = 1 / 3;
export const ON_TIME_ODDS = 1 / 2;
/** Starting within this long of an hour's start is on time. */
export const ON_TIME_MIN = 5;
/** A new plan starts with this many freezes. */
export const START_FREEZES = 1;

/** "09:40" → 580. */
export function minutesOf(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

const dateOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return { y, m: m - 1, d };
};
const at = (day: string, minutes: number) => {
  const { y, m, d } = dateOf(day);
  return new Date(y, m, d, 0, minutes).getTime();
};

/** The local day of a time, "2026-12-17". */
export function dayOf(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(day: string, n: number): string {
  const { y, m, d } = dateOf(day);
  return dayOf(new Date(y, m, d + n, 12).getTime());
}

export const weekdayOf = (day: string) => {
  const { y, m, d } = dateOf(day);
  return new Date(y, m, d, 12).getDay();
};

/** A window is usable when it has days and ends after it starts. */
export const validWindow = (w: StudyWindow) => {
  const a = minutesOf(w.from);
  const b = minutesOf(w.to);
  return w.days.length > 0 && a >= 0 && b <= 24 * 60 && b > a;
};

/** The day's planned hour blocks, in order. */
export function blocksOn(plan: Pick<StudyPlan, 'windows'>, day: string): Block[] {
  const weekday = weekdayOf(day);
  const spans = plan.windows
    .filter((w) => validWindow(w) && w.days.includes(weekday))
    .map((w) => [minutesOf(w.from), minutesOf(w.to)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  // Overlapping or touching windows are one.
  const merged: [number, number][] = [];
  for (const s of spans) {
    const last = merged.at(-1);
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else merged.push([...s]);
  }
  const out: Block[] = [];
  for (const [a, b] of merged) {
    const pieces: [number, number][] = [];
    for (let t = a; t < b; t = Math.min(b, (Math.floor(t / 60) + 1) * 60)) {
      pieces.push([t, Math.min(b, (Math.floor(t / 60) + 1) * 60)]);
    }
    if (pieces.length > 1 && pieces[0]![1] - pieces[0]![0] < FOLD_MIN) {
      const [first] = pieces.splice(0, 1);
      pieces[0]![0] = first![0];
    }
    const last = pieces.at(-1)!;
    if (pieces.length > 1 && last[1] - last[0] < FOLD_MIN) {
      pieces.pop();
      pieces.at(-1)![1] = last[1];
    }
    for (const [s, e] of pieces) out.push({ start: at(day, s), end: at(day, e) });
  }
  return out;
}

/** How long a block needs learning to turn green. */
export const greenNeed = (b: Block) => Math.min(GREEN_MIN * MINUTE, (b.end - b.start) / 2);

/** Time learned within [from, to), from the stretches of learning. */
export function learnedIn(
  stretches: readonly (readonly [number, number])[],
  from: number,
  to: number,
): number {
  let ms = 0;
  for (const [s, e] of stretches) ms += Math.max(0, Math.min(e, to) - Math.max(s, from));
  return ms;
}

/**
 * A block's colour before freezes: from the answers given (times, sorted or not) and the
 * stretches of learning, at `now`.
 */
/** Learning time without answers that makes an hour yellow (decision 310). */
export const YELLOW_MS = 60_000;

export function colourOf(
  b: Block,
  answers: readonly number[],
  stretches: readonly (readonly [number, number])[],
  now: number,
  off = false,
): Colour {
  if (off) return 'off';
  if (now < b.start) return 'planned';
  const to = Math.min(b.end, now);
  const learned = learnedIn(stretches, b.start, to);
  if (learned >= greenNeed(b)) return 'green';
  // Practice makes it yellow, as it runs too (decision 310): an answer, or a minute of learning,
  // such as typing a story, which gives no answers; a few taps passing through don't count.
  if (learned >= YELLOW_MS || answers.some((t) => t >= b.start && t < to)) return 'yellow';
  return now >= b.end ? 'red' : 'now';
}

/** Whether the learner started an hour on time: an answer or learning in its first 5 minutes. */
export function startedOnTime(
  b: Block,
  answers: readonly number[],
  stretches: readonly (readonly [number, number])[],
): boolean {
  const by = b.start + ON_TIME_MIN * MINUTE;
  return answers.some((t) => t >= b.start && t < by) || learnedIn(stretches, b.start, by) > 0;
}

/** The planned time of each day of the week, in ms, from Sunday. */
export function plannedByWeekday(plan: Pick<StudyPlan, 'windows'>): number[] {
  // Any week does: 4 to 10 January 2027 runs Monday to Sunday.
  return Array.from({ length: 7 }, (_, wd) => {
    const day = `2027-01-${String(3 + (wd === 0 ? 7 : wd)).padStart(2, '0')}`;
    return blocksOn(plan, day).reduce((a, b) => a + b.end - b.start, 0);
  });
}

/** The most hour freezes in hand: half the hours of the longest planned day, at least 1. */
export function freezeCap(plan: Pick<StudyPlan, 'windows'>): number {
  const longest = Math.max(...plannedByWeekday(plan));
  return Math.max(1, Math.ceil(longest / (60 * MINUTE) / 2));
}

/** A die's roll, in [0, 1): fixed by the hour, so opening the app again can't roll again. */
export function rollFor(start: number): number {
  let h = 2166136261 ^ Math.floor(start / MINUTE);
  for (let i = 0; i < 4; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
  }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface StudyHour {
  start: number;
  colour: Colour;
  onTime: boolean;
}

export interface StudyDay {
  day: string;
  hours: StudyHour[];
  /** The goal was reached: learning time that day at least its planned time. */
  goal: boolean;
}

export interface Die {
  /** The green hour it was rolled for. */
  start: number;
  odds: number;
  win: boolean;
  /** Certain, after a goal day whose dice all missed. */
  sure: boolean;
}

export interface StudyStreak {
  current: number;
  best: number;
  freezes: number;
  cap: number;
  /** The colours, hour by hour in order, with a red saved by a freeze turned "frozen". */
  colours: Colour[];
  /** Each goal day's dice, and the freezes they won after the cap. */
  dice: { day: string; dice: Die[]; won: number }[];
  /** The next goal day's first die is certain. */
  sureNext: boolean;
}

/** Walks the days and their hours in time order and keeps the study streak (decision 298). */
export function studyStreak(days: readonly StudyDay[], cap: number): StudyStreak {
  let current = 0;
  let best = 0;
  let freezes = Math.min(cap, START_FREEZES);
  /** The streak ended: the next green hour earns a freeze at once. */
  let comeback = false;
  let sure = false;
  const colours: Colour[] = [];
  const dice: StudyStreak['dice'] = [];
  for (const d of days) {
    for (const h of d.hours) {
      let shown = h.colour;
      if (h.colour === 'yellow' || h.colour === 'green') {
        current++;
        if (h.colour === 'green' && comeback) {
          freezes = Math.min(cap, freezes + 1);
          comeback = false;
        }
      } else if (h.colour === 'red') {
        if (freezes > 0) {
          freezes--;
          shown = 'frozen';
        } else {
          if (current > 0) comeback = true;
          current = 0;
        }
      }
      best = Math.max(best, current);
      colours.push(shown);
    }
    if (!d.goal) continue;
    const rolled: Die[] = d.hours
      .filter((h) => h.colour === 'green')
      .map((h, i) => {
        const odds = h.onTime ? ON_TIME_ODDS : DIE_ODDS;
        const certain = sure && i === 0;
        return { start: h.start, odds, win: certain || rollFor(h.start) < odds, sure: certain };
      });
    const wins = rolled.filter((x) => x.win).length;
    const before = freezes;
    freezes = Math.min(cap, freezes + wins);
    if (rolled.length) sure = wins === 0;
    dice.push({ day: d.day, dice: rolled, won: freezes - before });
  }
  return { current, best, freezes, cap, colours, dice, sureNext: sure };
}

/** The Monday of a day's week. */
export const weekStartOf = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));

/** The next planned block starting after `now`, within two weeks, or null. */
export function nextBlock(plan: StudyPlan, now: number): Block | null {
  const today = dayOf(now);
  for (let i = 0; i < 15; i++) {
    const day = addDays(today, i);
    if (plan.frozenDays.includes(day)) continue;
    const b = blocksOn(plan, day).find((x) => x.start > now);
    if (b) return b;
  }
  return null;
}

/** The block `now` falls in, or null. */
export function blockAt(plan: StudyPlan, now: number): Block | null {
  const today = dayOf(now);
  if (plan.frozenDays.includes(today)) return null;
  return blocksOn(plan, today).find((b) => b.start <= now && now < b.end) ?? null;
}

const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const icsTime = (day: string, minutes: number) => {
  const { y, m, d } = dateOf(day);
  const t = new Date(y, m, d, 0, minutes);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}T${p(t.getHours())}${p(t.getMinutes())}00`;
};

/**
 * A calendar file with each window as a weekly event and a reminder 5 minutes before, so the
 * learner's own calendar reminds them (free: no server, no notifications from the app).
 */
export function calendarFile(plan: Pick<StudyPlan, 'windows'>, now: number): string {
  const today = dayOf(now);
  const stamp = icsTime(today, 0);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kinyarwanda app//Study times//EN'];
  plan.windows.filter(validWindow).forEach((w, i) => {
    let first = today;
    while (!w.days.includes(weekdayOf(first))) first = addDays(first, 1);
    lines.push(
      'BEGIN:VEVENT',
      `UID:study-${i}-${stamp}@kinyarwanda-app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsTime(first, minutesOf(w.from))}`,
      `DTEND:${icsTime(first, minutesOf(w.to))}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${[...w.days]
        .sort()
        .map((d) => ICS_DAYS[d])
        .join(',')}`,
      'SUMMARY:Kinyarwanda study time',
      'DESCRIPTION:10 minutes in each hour turns it green.',
      'BEGIN:VALARM',
      'TRIGGER:-PT5M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Kinyarwanda study time',
      'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** The steps between the timeline's hour labels, so that at most six gaps show. */
const STEPS = [1, 2, 3, 4, 6];

/**
 * The part of a day History's timeline shows (decision 300): from the week's earliest planned
 * start to its latest planned end, in whole hours, widened by whole hours on a day with learning
 * outside it. Without a plan, the whole day. Labels every one to six hours, and at both ends.
 */
export function timelineRange(
  plan: Pick<StudyPlan, 'windows' | 'cutoffs'> | null,
  stretches: readonly (readonly [number, number])[],
  day: string,
): { from: number; to: number; labels: number[] } {
  const spans = (plan?.windows ?? [])
    .filter(validWindow)
    .map((w) => [minutesOf(w.from), minutesOf(w.to)] as const);
  if (!spans.length) return { from: 0, to: 24, labels: [0, 6, 12, 18, 24] };
  let from = Math.floor(Math.min(...spans.map((s) => s[0])) / 60);
  // To the day's cut-off when it has one (decision 305), else the last planned hour.
  const cutoff = plan?.cutoffs?.[String(weekdayOf(day))];
  let to = Math.ceil(
    (cutoff && minutesOf(cutoff) >= 0 ? minutesOf(cutoff) : Math.max(...spans.map((s) => s[1]))) /
      60,
  );
  const midnight = at(day, 0);
  for (const [s, e] of stretches) {
    from = Math.min(from, Math.max(0, Math.floor((s - midnight) / 3_600_000)));
    to = Math.max(to, Math.min(24, Math.ceil((e - midnight) / 3_600_000)));
  }
  to = Math.max(to, from + 1);
  const step = STEPS.find((n) => (to - from) / n <= 6) ?? 6;
  const labels: number[] = [];
  for (let h = from; h < to; h += step) labels.push(h);
  // The end gets a label; one too close before it gives way.
  if (labels.length > 1 && to - labels.at(-1)! < step / 2) labels.pop();
  labels.push(to);
  return { from, to, labels };
}

/** A weekday's latest planned end, in minutes, or null when nothing is planned that day. */
export function lastEndOn(plan: Pick<StudyPlan, 'windows'>, weekday: number): number | null {
  const ends = plan.windows
    .filter((w) => validWindow(w) && w.days.includes(weekday))
    .map((w) => minutesOf(w.to));
  return ends.length ? Math.max(...ends) : null;
}

/**
 * A cut-off fits its weekday when it is a time no earlier than the day's last planned end
 * (decision 305): it says when the day's learning has to be done by.
 */
export function validCutoff(
  plan: Pick<StudyPlan, 'windows'>,
  weekday: number,
  cutoff: string,
): boolean {
  const m = minutesOf(cutoff);
  if (!(m >= 0 && m <= 24 * 60)) return false;
  const last = lastEndOn(plan, weekday);
  return last === null || m >= last;
}

/** When a day's goal stops counting learning time (decision 305), or null without a cut-off. */
export function cutoffAt(plan: Pick<StudyPlan, 'cutoffs'>, day: string): number | null {
  const c = plan.cutoffs?.[String(weekdayOf(day))];
  return c && minutesOf(c) >= 0 ? at(day, minutesOf(c)) : null;
}

/**
 * Today has begun for the plan (decision 305): its first counted hour has started, or its
 * cut-off has passed. From then on, today's hours and cut-off stay as they are; changes apply
 * from tomorrow, so a day that is going badly can't be planned smaller.
 */
export function dayStarted(plan: StudyPlan, now: number): boolean {
  const day = dayOf(now);
  const cut = cutoffAt(plan, day);
  if (cut !== null && now >= cut) return true;
  return blocksOn(plan, day).some((b) => b.start >= plan.since && b.start <= now);
}
