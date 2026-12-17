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
//   - frozen: red, but an hour freeze saved the streak; off: a day off, declared in advance.
// Yellow and green hours add one to the study streak, red ones end it. Hour freezes: one to
// start with, one more for every 3 green hours, at most 2 in hand; the first green hour after
// the streak ends earns one at once. A day off freezes all its hours.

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
  /** Days off, "2026-12-17", each declared in advance. */
  daysOff: string[];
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
/** Green hours per hour freeze, and the most freezes in hand. */
export const GREENS_PER_FREEZE = 3;
export const MAX_FREEZES = 2;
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
  if (learnedIn(stretches, b.start, to) >= greenNeed(b)) return 'green';
  if (answers.some((t) => t >= b.start && t < to)) return 'yellow';
  return now >= b.end ? 'red' : 'now';
}

export interface StudyStreak {
  current: number;
  best: number;
  freezes: number;
  /** Green hours towards the next freeze, 0 to GREENS_PER_FREEZE - 1. */
  progress: number;
  /** The colours, in order, with a red saved by a freeze turned "frozen". */
  colours: Colour[];
}

/** Walks the blocks in time order and keeps the study streak (decision 295). */
export function studyStreak(colours: readonly Colour[]): StudyStreak {
  let current = 0;
  let best = 0;
  let freezes = START_FREEZES;
  let progress = 0;
  /** The streak ended: the next green hour earns a freeze at once. */
  let comeback = false;
  const out: Colour[] = [];
  for (const c of colours) {
    let shown = c;
    if (c === 'yellow' || c === 'green') {
      current++;
      if (c === 'green') {
        if (comeback && freezes < MAX_FREEZES) {
          freezes++;
          progress = 0;
        } else {
          progress++;
          if (progress >= GREENS_PER_FREEZE) {
            // With freezes full, the count waits one short of the next.
            if (freezes < MAX_FREEZES) {
              freezes++;
              progress = 0;
            } else progress = GREENS_PER_FREEZE - 1;
          }
        }
        comeback = false;
      }
    } else if (c === 'red') {
      if (freezes > 0) {
        freezes--;
        shown = 'frozen';
      } else {
        if (current > 0) comeback = true;
        current = 0;
      }
    }
    best = Math.max(best, current);
    out.push(shown);
  }
  return { current, best, freezes, progress, colours: out };
}

/** The Monday of a day's week, for the one day off a week. */
export const weekStartOf = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));

/**
 * Whether `day` can be taken off at `now`: one a week, declared in advance: today only before
 * its first planned block starts, and at most 4 weeks ahead.
 */
export function canTakeOff(plan: StudyPlan, day: string, now: number): boolean {
  const today = dayOf(now);
  if (day < today || day > addDays(today, 28) || plan.daysOff.includes(day)) return false;
  const blocks = blocksOn(plan, day);
  if (blocks.length === 0) return false;
  if (day === today && blocks[0]!.start <= now) return false;
  const week = weekStartOf(day);
  return !plan.daysOff.some((d) => weekStartOf(d) === week);
}

/** Whether a day off can still be taken back: it hasn't begun yet. */
export function canTakeBack(plan: StudyPlan, day: string, now: number): boolean {
  if (!plan.daysOff.includes(day)) return false;
  const blocks = blocksOn(plan, day);
  return blocks.length === 0 || blocks[0]!.start > now;
}

/** The next planned block starting after `now`, within two weeks, or null. */
export function nextBlock(plan: StudyPlan, now: number): Block | null {
  const today = dayOf(now);
  for (let i = 0; i < 15; i++) {
    const day = addDays(today, i);
    if (plan.daysOff.includes(day)) continue;
    const b = blocksOn(plan, day).find((x) => x.start > now);
    if (b) return b;
  }
  return null;
}

/** The block `now` falls in, or null. */
export function blockAt(plan: StudyPlan, now: number): Block | null {
  const today = dayOf(now);
  if (plan.daysOff.includes(today)) return null;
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
