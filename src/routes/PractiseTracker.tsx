// Notes when each module was practised, for Home's suggestion (decision 227). Opening a module
// only makes it no longer new; it counts as practised after a minute of learning time on its
// screen, so a look and back doesn't move the suggestion on (learner feedback of 21 December,
// decision 303).

import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { loadStretches } from '../data/activity';
import { markOpened, markPractised, PRACTISED_MS } from '../data/practised';
import { learnedIn } from '../engine/studyPlan';

/** How often the learning time on the screen is looked at. */
const CHECK_MS = 10_000;

export function PractiseTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!markOpened(pathname)) return;
    const since = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      if (learnedIn(loadStretches(), since, now) < PRACTISED_MS) return;
      markPractised(pathname, now);
      clearInterval(t);
    }, CHECK_MS);
    return () => clearInterval(t);
  }, [pathname]);
  return null;
}
