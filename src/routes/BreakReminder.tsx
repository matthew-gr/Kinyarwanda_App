// A reminder to take a short break after a long stretch of practice (learner feedback,
// 27 November 2026). Spaced short breaks help what was just practised settle; 25 minutes on,
// 5 off is the familiar rhythm. It waits until an exercise is over (decision 227): on an
// exercise's screen it shows only once its finish screen is up.

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { BREAK_GAP_MS, practisingFor } from '../data/activity';
import { betweenExercises } from './betweenExercises';

/** Practice without a break after which the reminder shows. */
export const BREAK_AFTER_MS = 25 * 60_000;
/** How often the reminder looks again, so it shows soon after an exercise ends. */
const CHECK_EVERY_MS = 3_000;

export function BreakReminder() {
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  /** Keep going asks again after another BREAK_AFTER_MS. */
  const [quietUntil, setQuietUntil] = useState(0);
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      const stretch = practisingFor(now);
      // A real break resets the snooze, so the next long stretch is reminded in full.
      if (stretch === 0 && quietUntil !== 0) setQuietUntil(0);
      setShow(
        stretch >= BREAK_AFTER_MS && now >= quietUntil && betweenExercises(pathname, document),
      );
    };
    check();
    const t = setInterval(check, CHECK_EVERY_MS);
    return () => clearInterval(t);
  }, [quietUntil, pathname]);
  if (!show) return null;
  return (
    <div className="update-banner break-banner" role="status">
      <p className="body-small">
        {Math.round(BREAK_AFTER_MS / 60_000)} minutes of practice. A{' '}
        {Math.round(BREAK_GAP_MS / 60_000)}-minute break helps it stick.
      </p>
      <button
        type="button"
        className="btn btn-missed update-btn"
        onClick={() => {
          setQuietUntil(Date.now() + BREAK_AFTER_MS);
          setShow(false);
        }}
      >
        Keep going
      </button>
    </div>
  );
}
