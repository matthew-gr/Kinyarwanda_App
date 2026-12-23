// The study streak on History (decisions 298 and 300; learner feedback of 17 and 21 December:
// the hour streak and the hour now on History, not Home): the hour now, the streak and hour
// freezes, today's goal, the hours started on time this week, and the dice a goal day rolled.

import { useEffect } from 'react';
import { Link } from 'react-router';
import { cx } from '../components/cx';
import type { StudyStatus } from '../data/studyPlan';
import { dayOf, weekStartOf } from '../engine/studyPlan';
import {
  DICE_SEEN_KEY,
  diceUnseen,
  goalLine,
  nowLine,
  streakLine,
  todaysDice,
  useStudyStatus,
} from './studyParts';

/**
 * The dice a goal day rolled, turning over one by one (❄ a freeze won, · none; ⏱ on time, at
 * better odds). `fresh` plays the turn the first time they are shown on this device.
 */
export function Dice({ status, fresh = false }: { status: StudyStatus; fresh?: boolean }) {
  const d = todaysDice(status);
  const day = d?.day;
  useEffect(() => {
    if (!fresh || !day) return;
    try {
      localStorage.setItem(DICE_SEEN_KEY, day);
    } catch {
      // It may turn over once more.
    }
  }, [fresh, day]);
  if (!d || d.dice.length === 0) return null;
  return (
    <ol className="study-dice" aria-label="Today’s dice">
      {d.dice.map((x, i) => (
        <li
          key={x.start}
          className={`study-die ${x.win ? 'study-die-win' : ''} ${fresh ? 'study-die-turn' : ''}`}
          style={{ animationDelay: `${i * 0.35}s` }}
          aria-label={`${x.win ? 'A freeze' : 'No freeze'}${x.sure ? ' (certain)' : ''}${
            x.odds > 1 / 3 ? ', started on time' : ''
          }`}
        >
          <span aria-hidden="true">{x.win ? '❄' : '·'}</span>
          {x.odds > 1 / 3 ? (
            <span className="study-die-time" aria-hidden="true">
              ⏱
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function StudyStreakPanel() {
  const status = useStudyStatus();
  if (status === undefined) return null;
  if (status === null)
    return (
      <section className="panel study-streak" aria-labelledby="study-streak">
        <h2 id="study-streak" className="h3-bold">
          Study times
        </h2>
        <p className="body-small">
          Choose the days and hours you study: each hour you keep grows a streak.
        </p>
        <Link className="btn btn-missed" to="/study">
          Plan your study times
        </Link>
        <Link className="body-small" to="/talk">
          Real conversations: minutes and missing words
        </Link>
      </section>
    );
  const week = weekStartOf(dayOf(Date.now()));
  const thisWeek = status.hours.filter((h) => dayOf(h.start) >= week);
  const onTime = thisWeek.filter((h) => h.onTime).length;
  const started = thisWeek.filter((h) => h.colour !== 'planned' && h.colour !== 'off').length;
  const goal = goalLine(status);
  return (
    <section className="panel study-streak" aria-labelledby="study-streak">
      <h2 id="study-streak" className="h3-bold">
        Study streak
      </h2>
      <p className={cx('body-bold', status.current && 'study-now')}>{nowLine(status)}</p>
      <p className="body-bold">{streakLine(status).replace(/^Study streak: /, '')}</p>
      {goal ? <p className="body-small">{goal}</p> : null}
      <Dice status={status} fresh={diceUnseen(status)} />
      <p className="body-small">
        Started on time ⏱ this week: {onTime} of {started} planned{' '}
        {started === 1 ? 'hour' : 'hours'}.
      </p>
      <Link className="body-small" to="/study">
        Study times and how it works
      </Link>
      <Link className="body-small" to="/talk">
        Real conversations: today’s minutes and missing words
      </Link>
    </section>
  );
}
