// Study times (decision 295): the learner's plan, kept on this device, and the colours of its
// hours. Answers (which sync) make an hour yellow; time learning (this device's stretches, kept
// two weeks) makes it green. Hours that have ended are settled here once, so the streak keeps
// them after the stretches are gone. Free: nothing leaves the device.

import {
  addDays,
  blockAt,
  blocksOn,
  colourOf,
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

const PLAN_KEY = 'kinyarwanda.studyPlan';
const SETTLED_KEY = 'kinyarwanda.studyHours';

type Settled = Record<string, { c: 'green' | 'yellow' | 'red'; e: number }>;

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

export function loadPlan(): StudyPlan | null {
  const p = read<StudyPlan>(PLAN_KEY);
  return p && Array.isArray(p.windows) && p.windows.length > 0
    ? { windows: p.windows, since: p.since ?? 0, daysOff: p.daysOff ?? [] }
    : null;
}

function savePlan(p: StudyPlan | null): void {
  if (p && p.windows.length) write(PLAN_KEY, p);
  else {
    try {
      localStorage.removeItem(PLAN_KEY);
    } catch {
      // Nothing kept anyway.
    }
  }
  version++;
  for (const f of listeners) f();
}

/** New windows: hours from now on count; those before stay as they were. */
export function setWindows(windows: StudyWindow[], now = Date.now()): void {
  const old = loadPlan();
  savePlan({ windows, since: now, daysOff: old?.daysOff ?? [] });
}

export function setDaysOff(daysOff: string[]): void {
  const old = loadPlan();
  if (old) savePlan({ ...old, daysOff: [...new Set(daysOff)].sort() });
}

export interface HourView extends Block {
  colour: Colour;
}

export interface StudyStatus {
  plan: StudyPlan;
  streak: StudyStreak;
  /** Every planned hour known, oldest first, with its colour after freezes. */
  hours: HourView[];
  /** The hour now, with the time learned in it so far and what turns it green. */
  current: (HourView & { learned: number; need: number }) | null;
  next: Block | null;
}

export async function loadStudyStatus(now: number, d: KinyaDb = db): Promise<StudyStatus | null> {
  const plan = loadPlan();
  if (!plan) return null;
  const settled = read<Settled>(SETTLED_KEY) ?? {};
  const stretches = loadStretches();
  const from = new Date(plan.since).toISOString();
  const answers = (await d.answer_events.where('answered_at').aboveOrEqual(from).toArray()).map(
    (e) => Date.parse(e.answered_at),
  );

  const hours = new Map<number, HourView>();
  for (const [start, s] of Object.entries(settled))
    hours.set(Number(start), { start: Number(start), end: s.e, colour: s.c });
  let changed = false;
  const today = dayOf(now);
  // From the plan's start to two weeks ahead (for the timeline and what's next).
  for (let day = dayOf(plan.since); day <= today; day = addDays(day, 1)) {
    const off = plan.daysOff.includes(day);
    for (const b of blocksOn(plan, day)) {
      if (b.start < plan.since || hours.has(b.start)) continue;
      const colour = colourOf(b, answers, stretches, now, off);
      hours.set(b.start, { ...b, colour });
      if (!off && now >= b.end && (colour === 'green' || colour === 'yellow' || colour === 'red')) {
        settled[String(b.start)] = { c: colour, e: b.end };
        changed = true;
      }
    }
  }
  if (changed) write(SETTLED_KEY, settled);

  const list = [...hours.values()].sort((a, b) => a.start - b.start);
  const streak = studyStreak(list.map((h) => h.colour));
  const shown = list.map((h, i) => ({ ...h, colour: streak.colours[i]! }));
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
  };
}

/** The hours planned on a day, with their colours: known ones from the status, the rest ahead. */
export function hoursOn(status: StudyStatus, day: string): HourView[] {
  const known = status.hours.filter((h) => dayOf(h.start) === day);
  const off = status.plan.daysOff.includes(day);
  const ahead = blocksOn(status.plan, day)
    .filter((b) => !known.some((k) => k.start === b.start) && b.start >= Date.now())
    .map((b) => ({ ...b, colour: (off ? 'off' : 'planned') as Colour }));
  return [...known, ...ahead].sort((a, b) => a.start - b.start);
}
