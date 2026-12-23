// Study times (decisions 295 and 300): what the Study times screen and History share.

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  loadStudyStatus,
  onStudyPlan,
  studyPlanVersion,
  type StudyStatus,
} from '../data/studyPlan';
import { addDays, dayOf, type Colour } from '../engine/studyPlan';
import { useProgressVersion } from './useProgressVersion';

export const CLOCK = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/** "09:00–09:59": the last minute of the hour, as the learner said it. */
export const hourText = (b: { start: number; end: number }) =>
  `${CLOCK.format(b.start)}–${CLOCK.format(b.end - 60_000)}`;

export const COLOUR_TEXT: Record<Colour, string> = {
  planned: 'planned',
  now: 'in progress',
  yellow: 'practised',
  green: '10 minutes or more',
  red: 'missed',
  frozen: 'missed, saved by a freeze',
  off: 'day frozen by the weekly streak freeze',
};

/** The mark on a coloured hour, so it doesn't rest on colour alone. */
export const COLOUR_MARK: Record<Colour, string> = {
  planned: '',
  now: '',
  yellow: '·',
  green: '✓',
  red: '✗',
  frozen: '❄',
  off: '',
};

/** The study status, kept up to date: undefined while loading, null without a plan. */
export function useStudyStatus(): StudyStatus | null | undefined {
  const [status, setStatus] = useState<StudyStatus | null | undefined>(undefined);
  const plan = useSyncExternalStore(onStudyPlan, studyPlanVersion, studyPlanVersion);
  const progress = useProgressVersion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let alive = true;
    void loadStudyStatus(Date.now()).then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, [plan, progress, tick]);
  return status;
}

/** The day's planned hours as coloured blocks, for the timeline on History. */
const hoursText = (n: number) => `${n} hour${n === 1 ? '' : 's'}`;

/** "4 h 10 min", "6 h", "25 min". */
export function hm(ms: number): string {
  const total = Math.floor(ms / 60_000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "Study streak: 12 hours · best 20 hours · ❄ 2 of 3 hour freezes". */
export function streakLine(s: StudyStatus): string {
  const { current, best, freezes, cap } = s.streak;
  return [
    `Study streak: ${hoursText(current)}`,
    best > current ? `best ${hoursText(best)}` : null,
    `❄ ${freezes} of ${cap} hour freezes`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Today's dice, once the goal is reached (decision 298). */
export const todaysDice = (s: StudyStatus) =>
  s.streak.dice.find((d) => d.day === dayOf(Date.now()));

/** The part of the goal's time from real conversations (decision 318). */
const talkPart = (ms: number) => (ms > 0 ? `, ${hm(ms)} of it in conversations` : '');

/** Today's goal: how far, and what reaching it gives. */
export function goalLine(s: StudyStatus): string | null {
  const t = s.today;
  if (t.planned === 0) return null;
  if (t.reached) {
    const d = todaysDice(s);
    const won = d ? d.dice.filter((x) => x.win).length : 0;
    return `Today’s goal reached: ${hm(t.learned)} of ${hm(t.planned)}${talkPart(t.talk)}. ${
      d && d.dice.length
        ? `${d.dice.length} ${d.dice.length === 1 ? 'die' : 'dice'} rolled, ${won} hour ${won === 1 ? 'freeze' : 'freezes'} won${won > d.won ? ` (${d.won} kept: freezes full)` : ''}.`
        : 'No green hours, so no dice today.'
    }`;
  }
  return `Today’s goal: ${hm(t.learned)} of ${hm(t.planned)} learned${talkPart(t.talk)}. Reach it to roll a die for each green hour (${t.greens} so far)${
    s.streak.sureNext ? '; your first die is certain' : ''
  }.`;
}

export const DICE_SEEN_KEY = 'kinyarwanda.diceSeen';

function seen(): string | null {
  try {
    return localStorage.getItem(DICE_SEEN_KEY);
  } catch {
    return null;
  }
}

/** Whether today's dice haven't been shown on this device yet: Home turns them over once. */
export const diceUnseen = (s: StudyStatus) => {
  const d = todaysDice(s);
  return !!d && d.dice.length > 0 && seen() !== d.day;
};

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const wholeMinutes = (ms: number) => Math.floor(ms / 60_000);

/** The hour now and the minutes learned in it, or when the next study time is. */
export function nowLine(s: StudyStatus): string {
  const c = s.current;
  if (c) {
    const until = `Study time now, until ${CLOCK.format(c.end - 60_000)}`;
    if (c.colour === 'green')
      return `${until}: green ✓, ${wholeMinutes(c.learned)} minutes learned.`;
    return `${until}: ${wholeMinutes(c.learned)} of ${wholeMinutes(c.need)} minutes${
      c.colour === 'yellow' ? ' (practised: yellow so far)' : ''
    }.`;
  }
  if (!s.next) return 'No study time in the next two weeks.';
  const day = dayOf(s.next.start);
  const when =
    day === dayOf(Date.now())
      ? 'today'
      : day === addDays(dayOf(Date.now()), 1)
        ? 'tomorrow'
        : WEEKDAY.format(s.next.start);
  return `Next study time: ${when} at ${CLOCK.format(s.next.start)}.`;
}
