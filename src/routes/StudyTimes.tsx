// Study times (decision 295; learner feedback of 17 December): plan when to study, hour by
// hour; each planned hour turns yellow for practice and green for 10 minutes of learning, and
// a study streak with hour freezes keeps the plan. Home shows the hour now and today's goal;
// History shows the streak (decision 298).

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { hoursOn, setDaysOff, setWindows, type StudyStatus } from '../data/studyPlan';
import {
  addDays,
  calendarFile,
  canTakeBack,
  canTakeOff,
  dayOf,
  DIE_ODDS,
  ON_TIME_MIN,
  ON_TIME_ODDS,
  validWindow,
  type StudyWindow,
} from '../engine/studyPlan';
import {
  CLOCK,
  COLOUR_MARK,
  diceUnseen,
  COLOUR_TEXT,
  goalLine,
  hourText,
  streakLine,
  useStudyStatus,
} from './studyParts';
import { Dice } from './StudyStreak';

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const DATE = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Monday first. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const minutes = (ms: number) => Math.floor(ms / 60_000);

function nowLine(s: StudyStatus): string {
  const c = s.current;
  if (c) {
    const until = `Study time now, until ${CLOCK.format(c.end - 60_000)}`;
    if (c.colour === 'green') return `${until}: green ✓, ${minutes(c.learned)} minutes learned.`;
    return `${until}: ${minutes(c.learned)} of ${minutes(c.need)} minutes${
      c.colour === 'yellow' ? ' (practised: yellow so far)' : ''
    }.`;
  }
  if (s.plan.daysOff.includes(dayOf(Date.now()))) return 'Day off today.';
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

/**
 * On Home: the hour now (or the next) and today's goal, and the dice the first time a goal day
 * rolls them; a row to plan when there's none. The streak is on History (decision 298).
 */
export function StudyCard() {
  const navigate = useNavigate();
  const status = useStudyStatus();
  if (status === undefined) return null;
  if (status === null)
    return (
      <button
        type="button"
        className="kn-reset-btn panel study-card study-card-empty body-small"
        onClick={() => navigate('/study')}
      >
        <span className="body-bold">Plan your study times</span>
        <span>Choose the days and hours you study; each hour you keep grows a streak.</span>
      </button>
    );
  return (
    <>
      <button
        type="button"
        className={cx(
          'kn-reset-btn panel study-card body-small',
          status.current && 'study-card-now',
        )}
        aria-label={`Study times. ${nowLine(status)} ${goalLine(status) ?? ''}`}
        onClick={() => navigate('/study')}
      >
        <span className="body-bold">{nowLine(status)}</span>
        {goalLine(status) ? <span>{goalLine(status)}</span> : null}
      </button>
      {diceUnseen(status) ? <Dice status={status} fresh /> : null}
    </>
  );
}

export function StudyTimes() {
  const navigate = useNavigate();
  const status = useStudyStatus();
  const now = Date.now();
  const plan = status?.plan ?? null;
  const windows = plan?.windows ?? [];

  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('10:00');
  const draft: StudyWindow = { days, from, to };

  const today = dayOf(now);
  const offChoices = plan
    ? Array.from({ length: 29 }, (_, i) => addDays(today, i)).filter((d) =>
        canTakeOff(plan, d, now),
      )
    : [];
  const [picked, setOffDay] = useState('');
  const offDay = offChoices.includes(picked) ? picked : (offChoices[0] ?? '');

  const download = () => {
    if (!plan) return;
    const url = URL.createObjectURL(
      new Blob([calendarFile(plan, Date.now())], { type: 'text/calendar' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kinyarwanda-study-times.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="screen screen-study">
      <AppBar title="Study times" onBack={() => navigate('/')} backLabel="Back to Home" />
      <div className="stack">
        {status ? (
          <section className="panel" aria-labelledby="study-now">
            <h2 id="study-now" className="h2-bold">
              Today
            </h2>
            <p className="body-bold">{nowLine(status)}</p>
            <p className="body-small">{streakLine(status)}</p>
            <ul className="study-hours body-small" aria-label="Today’s hours">
              {hoursOn(status, today).map((h) => (
                <li key={h.start} className={`study-hour study-hour-${h.colour}`}>
                  <span>{hourText(h)}</span>
                  <span>
                    {COLOUR_MARK[h.colour]} {COLOUR_TEXT[h.colour]}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="panel" aria-labelledby="study-plan">
          <h2 id="study-plan" className="h2-bold">
            When you study
          </h2>
          {windows.length ? (
            <ul className="study-windows body" aria-label="Your study times">
              {windows.map((w, i) => {
                const text = `${DAY_ORDER.filter((d) => w.days.includes(d))
                  .map((d) => DAY_NAMES[d])
                  .join(', ')} · ${w.from}–${w.to}`;
                return (
                  <li key={`${text}-${i}`}>
                    <span>{text}</span>
                    <button
                      type="button"
                      className="btn btn-missed"
                      aria-label={`Remove ${text}`}
                      onClick={() => setWindows(windows.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="body-small">
              No study times yet. Add the days and hours you mean to study, such as Monday to
              Thursday, 9:00 to 13:00.
            </p>
          )}
          <fieldset className="study-add">
            <legend className="body-bold">Add study times</legend>
            <div className="mywords-tags" role="group" aria-label="Days">
              {DAY_ORDER.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={cx('mywords-tag', days.includes(d) && 'mywords-tag-on')}
                  aria-pressed={days.includes(d)}
                  onClick={() =>
                    setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])
                  }
                >
                  {DAY_NAMES[d]}
                </button>
              ))}
            </div>
            <div className="study-times-row">
              <label className="field">
                <span className="body-small">From</span>
                <input
                  type="time"
                  className="field-input body"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="body-small">To</span>
                <input
                  type="time"
                  className="field-input body"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!validWindow(draft)}
              onClick={() => setWindows([...windows, { ...draft, days: [...days].sort() }])}
            >
              Add
            </button>
          </fieldset>
          {plan ? (
            <button type="button" className="btn btn-missed" onClick={download}>
              Add to my calendar
            </button>
          ) : null}
          {plan ? (
            <p className="caption">
              Your calendar then reminds you 5 minutes before each study time.
            </p>
          ) : null}
        </section>

        {plan ? (
          <section className="panel" aria-labelledby="study-off">
            <h2 id="study-off" className="h2-bold">
              Days off
            </h2>
            <p className="body-small">
              One a week, chosen before the day’s first study hour starts. A day off freezes all its
              hours: the streak neither grows nor ends.
            </p>
            {plan.daysOff.filter((d) => d >= today).length ? (
              <ul className="study-windows body" aria-label="Your days off">
                {plan.daysOff
                  .filter((d) => d >= today)
                  .map((d) => (
                    <li key={d}>
                      <span>{DATE.format(new Date(`${d}T12:00:00`))}</span>
                      {canTakeBack(plan, d, now) ? (
                        <button
                          type="button"
                          className="btn btn-missed"
                          onClick={() => setDaysOff(plan.daysOff.filter((x) => x !== d))}
                        >
                          Take back
                        </button>
                      ) : null}
                    </li>
                  ))}
              </ul>
            ) : null}
            {offChoices.length ? (
              <div className="study-times-row">
                <label className="field">
                  <span className="body-small">Day</span>
                  <select
                    className="field-input field-select body"
                    value={offDay}
                    onChange={(e) => setOffDay(e.target.value)}
                  >
                    {offChoices.map((d) => (
                      <option key={d} value={d}>
                        {d === today ? 'Today' : DATE.format(new Date(`${d}T12:00:00`))}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-missed"
                  onClick={() => setDaysOff([...plan.daysOff, offDay])}
                >
                  Take the day off
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="panel body-small" aria-labelledby="study-rules">
          <h2 id="study-rules" className="h2-bold">
            How it works
          </h2>
          <ul className="study-rules">
            <li>Your study times are cut into hours: 9:00–9:59, 10:00–10:59.</li>
            <li>
              One answer in Learn or Review in an hour turns it yellow; 10 minutes of learning turn
              it green. An hour that ends without either turns red.
            </li>
            <li>Yellow and green hours add one to your study streak; a red hour ends it.</li>
            <li>
              Hour freezes save the streak from a red hour. You start with one, and after the streak
              ends your first green hour earns one at once.
            </li>
            <li>
              The rest are won on days you reach your goal: as much learning time that day as you
              planned, anywhere in the day. Then each green hour rolls a die: a freeze{' '}
              {Math.round(DIE_ODDS * 3)} time in 3, or 1 in {Math.round(1 / ON_TIME_ODDS)} if you
              started it within its first {ON_TIME_MIN} minutes ⏱. A day just short of the goal
              rolls nothing. If all a day’s dice miss, the next goal day’s first die is certain.
            </li>
            <li>
              You hold at most half the hours of your longest study day
              {status ? ` (${status.streak.cap} now)` : ''}.
            </li>
            <li>
              Kept on this device: learning time on another device makes its hours yellow here, not
              green.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
