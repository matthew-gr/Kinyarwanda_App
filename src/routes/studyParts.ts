// Study times (decision 295): what the Home card, the Study times screen and History's timeline
// share.

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  hoursOn,
  loadStudyStatus,
  onStudyPlan,
  studyPlanVersion,
  type StudyStatus,
} from '../data/studyPlan';
import type { Colour } from '../engine/studyPlan';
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
  off: 'day off',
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
export function useHoursOn(day: string) {
  const status = useStudyStatus();
  return status ? hoursOn(status, day) : [];
}
