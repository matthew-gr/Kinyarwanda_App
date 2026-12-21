// Study times (decision 295; learner feedback of 17 December): plan when to study, hour by
// hour; each planned hour turns yellow for practice and green for 10 minutes of learning, and
// a study streak with hour freezes keeps the plan. History shows the hour now, today's goal and
// the streak (decisions 298 and 300).

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { hoursOn, setWindows } from '../data/studyPlan';
import {
  calendarFile,
  dayOf,
  DIE_ODDS,
  ON_TIME_MIN,
  ON_TIME_ODDS,
  validWindow,
  type StudyWindow,
} from '../engine/studyPlan';
import {
  COLOUR_MARK,
  COLOUR_TEXT,
  hourText,
  nowLine,
  streakLine,
  useStudyStatus,
} from './studyParts';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Monday first. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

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
              A day the day streak’s weekly freeze covers freezes its hours too: they neither add to
              the study streak nor end it.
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
