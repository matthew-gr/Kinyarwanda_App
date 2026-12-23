// Study times (decision 295): the learner's plan, kept on this device, and the colours of its
// hours. Answers (which sync) make an hour yellow; time learning (this device's stretches, kept
// two weeks) makes it green. Hours that have ended are settled here once, so the streak keeps
// them after the stretches are gone. Free: nothing leaves the device.

import {
  addDays,
  blockAt,
  blocksOn,
  colourOf,
  cutoffAt,
  dayStarted,
  freezeCap,
  startedOnTime,
  dayOf,
  greenNeed,
  learnedIn,
  nextBlock,
  studyStreak,
  type Block,
  type Colour,
  type StudyPlan,
  type StudyStreak,
  type StudyWindow,
} from '../engine/studyPlan';
import { loadStretches } from './activity';
import { db, type KinyaDb } from './db';
import { talkMsOn } from './realTalk';
import { loadStreak } from './progressStats';

const PLAN_KEY = 'kinyarwanda.studyPlan';
const SETTLED_KEY = 'kinyarwanda.studyHours';
const DAYS_KEY = 'kinyarwanda.studyDays';

/** Ended hours: colour, end, and whether started on time (decision 298). */
type Settled = Record<string, { c: 'green' | 'yellow' | 'red'; e: number; t?: boolean }>;
/** Ended days: planned and learned time, so the goal outlives the two weeks of stretches. */
type SettledDays = Record<string, { p: number; l: number }>;

const listeners = new Set<() => void>();
let version = 0;

/** For useSyncExternalStore: the plan changed. */
export const onStudyPlan = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const studyPlanVersion = () => version;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: the plan lasts until the app closes.
  }
}

/** Changes made after a day began, waiting for the next day (decision 305). */
interface Pending {
  windows: StudyWindow[];
  cutoffs: Record<string, string>;
  /** The day they apply from. */
  from: string;
}

type Stored = Omit<StudyPlan, 'frozenDays'> & { next?: Pending };

const midnight = (day: string) => new Date(`${day}T00:00:00`).getTime();

function readStored(now: number): Stored | null {
  const p = read<Stored>(PLAN_KEY);
  if (!p || !Array.isArray(p.windows)) return null;
  // Changes waiting for a day that has come take over (decision 305).
  if (p.next && p.next.from <= dayOf(now)) {
    const promoted: Stored = {
      windows: p.next.windows,
      cutoffs: p.next.cutoffs,
      since: Math.max(p.since ?? 0, midnight(p.next.from)),
    };
    writeStored(promoted);
    return promoted.windows.length ? promoted : null;
  }
  return p.windows.length ? p : null;
}

function writeStored(p: Stored | null): void {
  if (p && (p.windows.length || p.next)) write(PLAN_KEY, p);
  else {
    try {
      localStorage.removeItem(PLAN_KEY);
    } catch {
      // Nothing kept anyway.
    }
  }
}

export function loadPlan(now = Date.now()): StudyPlan | null {
  const p = readStored(now);
  return p && p.windows.length
    ? { windows: p.windows, since: p.since ?? 0, cutoffs: p.cutoffs ?? {}, frozenDays: [] }
    : null;
}

/** Changes waiting for tomorrow, if any: today had begun when they were made (decision 305). */
export function loadPending(now = Date.now()): Pending | null {
  return readStored(now)?.next ?? null;
}

function notify(): void {
  version++;
  for (const f of listeners) f();
}

/**
 * New study times and cut-offs. Before today's first counted hour starts (and before today's
 * cut-off), they apply now: hours from now on count, those before stay as they were. Once today
 * has begun they wait for tomorrow, so today's plan can't be made smaller (decision 305).
 */
export function setPlan(
  windows: StudyWindow[],
  cutoffs: Record<string, string>,
  now = Date.now(),
): void {
  const current = loadPlan(now);
  if (current && dayStarted(current, now)) {
    const stored = readStored(now)!;
    writeStored({ ...stored, next: { windows, cutoffs, from: addDays(dayOf(now), 1) } });
  } else writeStored(windows.length ? { windows, cutoffs, since: now } : null);
  notify();
}

/** The plan as it will be: changes waiting for tomorrow, or today's. */
export function latestPlan(now = Date.now()): {
  windows: StudyWindow[];
  cutoffs: Record<string, string>;
} {
  const next = loadPending(now);
  if (next) return { windows: next.windows, cutoffs: next.cutoffs };
  const p = loadPlan(now);
  return { windows: p?.windows ?? [], cutoffs: p?.cutoffs ?? {} };
}

/** New windows, keeping the cut-offs. */
export function setWindows(windows: StudyWindow[], now = Date.now()): void {
  setPlan(windows, latestPlan(now).cutoffs, now);
}

/** New cut-offs, keeping the windows. */
export function setCutoffs(cutoffs: Record<string, string>, now = Date.now()): void {
  setPlan(latestPlan(now).windows, cutoffs, now);
}

export interface HourView extends Block {
  colour: Colour;
  onTime: boolean;
}

export interface StudyStatus {
  plan: StudyPlan;
  streak: StudyStreak;
  /** Every planned hour known, oldest first, with its colour after freezes. */
  hours: HourView[];
  /** The hour now, with the time learned in it so far and what turns it green. */
  current: (HourView & { learned: number; need: number }) | null;
  next: Block | null;
  /**
   * Today's goal: the planned time, and the learning time so far, anywhere in the day; `talk`
   * is the part of it from real conversations (decision 318).
   */
  today: { planned: number; learned: number; reached: boolean; greens: number; talk: number };
}

export async function loadStudyStatus(now: number, d: KinyaDb = db): Promise<StudyStatus | null> {
  const kept = loadPlan(now);
  if (!kept) return null;
  // A day the day streak's freeze covered freezes its hours too (decision 300).
  const plan = { ...kept, frozenDays: (await loadStreak(now, d)).freezesUsedOn };
  const settled = read<Settled>(SETTLED_KEY) ?? {};
  const stretches = loadStretches();
  const from = new Date(plan.since).toISOString();
  const answers = (await d.answer_events.where('answered_at').aboveOrEqual(from).toArray()).map(
    (e) => Date.parse(e.answered_at),
  );

  const hours = new Map<number, HourView>();
  for (const [start, s] of Object.entries(settled))
    hours.set(Number(start), { start: Number(start), end: s.e, colour: s.c, onTime: !!s.t });
  let changed = false;
  const today = dayOf(now);
  for (let day = dayOf(plan.since); day <= today; day = addDays(day, 1)) {
    const off = plan.frozenDays.includes(day);
    for (const b of blocksOn(plan, day)) {
      if (b.start < plan.since || hours.has(b.start)) continue;
      const colour = colourOf(b, answers, stretches, now, off);
      const onTime = !off && now >= b.start && startedOnTime(b, answers, stretches);
      hours.set(b.start, { ...b, colour, onTime });
      if (!off && now >= b.end && (colour === 'green' || colour === 'yellow' || colour === 'red')) {
        settled[String(b.start)] = { c: colour, e: b.end, t: onTime };
        changed = true;
      }
    }
  }
  if (changed) write(SETTLED_KEY, settled);
  // A day is only known to be frozen once it has ended, after its hours were settled red.
  for (const h of hours.values())
    if (plan.frozenDays.includes(dayOf(h.start)))
      hours.set(h.start, { ...h, colour: 'off', onTime: false });

  const list = [...hours.values()].sort((a, b) => a.start - b.start);
  // Each day's goal: its planned time, met by learning time anywhere in the day (decision 298).
  const settledDays = read<SettledDays>(DAYS_KEY) ?? {};
  let daysChanged = false;
  const byDay = new Map<string, HourView[]>();
  for (const h of list) {
    const day = dayOf(h.start);
    byDay.set(day, [...(byDay.get(day) ?? []), h]);
  }
  const goals = new Map<string, { planned: number; learned: number }>();
  for (const [day, hs] of byDay) {
    const kept = settledDays[day];
    let g = kept ? { planned: kept.p, learned: kept.l } : null;
    if (!g) {
      const start = new Date(`${day}T00:00:00`).getTime();
      // Learning after the day's cut-off doesn't count toward its goal (decision 305).
      const end = cutoffAt(plan, day) ?? new Date(`${addDays(day, 1)}T00:00:00`).getTime();
      g = {
        planned: hs.filter((h) => h.colour !== 'off').reduce((a, h) => a + h.end - h.start, 0),
        learned: learnedIn(stretches, start, Math.min(end, now)),
      };
      if (day < today) {
        settledDays[day] = { p: g.planned, l: g.learned };
        daysChanged = true;
      }
    }
    // Real conversations count toward the goal, not as time in the app (decision 318): added
    // when read, so notes written later still count for their day.
    goals.set(day, { ...g, learned: g.learned + talkMsOn(day) });
  }
  if (daysChanged) write(DAYS_KEY, settledDays);
  const reached = (g: { planned: number; learned: number } | undefined) =>
    !!g && g.planned > 0 && g.learned >= g.planned;
  const streak = studyStreak(
    [...byDay].map(([day, hs]) => ({ day, hours: hs, goal: reached(goals.get(day)) })),
    freezeCap(plan),
  );
  const shown = list.map((h, i) => ({ ...h, colour: streak.colours[i]! }));
  const todayGoal = goals.get(today) ?? {
    planned: plan.frozenDays.includes(today)
      ? 0
      : blocksOn(plan, today)
          .filter((b) => b.start >= plan.since)
          .reduce((a, b) => a + b.end - b.start, 0),
    learned: talkMsOn(today),
  };
  const at = blockAt(plan, now);
  const cur = at ? shown.find((h) => h.start === at.start) : undefined;
  return {
    plan,
    streak,
    hours: shown,
    current: cur
      ? {
          ...cur,
          learned: learnedIn(stretches, cur.start, Math.min(now, cur.end)),
          need: greenNeed(cur),
        }
      : null,
    next: nextBlock(plan, now),
    today: {
      ...todayGoal,
      reached: reached(todayGoal),
      talk: talkMsOn(today),
      greens: shown.filter((h) => dayOf(h.start) === today && h.colour === 'green').length,
    },
  };
}

/** The hours planned on a day, with their colours: known ones from the status, the rest ahead. */
export function hoursOn(status: StudyStatus, day: string): HourView[] {
  const known = status.hours.filter((h) => dayOf(h.start) === day);
  const off = status.plan.frozenDays.includes(day);
  const ahead = blocksOn(status.plan, day)
    .filter((b) => !known.some((k) => k.start === b.start) && b.start >= Date.now())
    .map((b) => ({ ...b, colour: (off ? 'off' : 'planned') as Colour, onTime: false }));
  return [...known, ...ahead].sort((a, b) => a.start - b.start);
}
