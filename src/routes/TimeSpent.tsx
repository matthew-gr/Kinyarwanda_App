// Time spent learning (decision 190), on the History tab: today, this week and this month, and
// bars for the last 14 days, 8 weeks or 6 months. Time counts while the app is open and in use.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadActivity, loadStretches } from '../data/activity';
import {
  dayOf,
  stretchesOn,
  totals,
  timeInWords,
  type Period,
  type PeriodTotal,
  type WeekStart,
} from '../engine/activity';
import { getWeekStart, onWeekStart, setWeekStart } from '../data/weekStart';
import { COLOUR_MARK, COLOUR_TEXT, hourText, useStudyStatus } from './studyParts';
import { hoursOn } from '../data/studyPlan';
import { timelineRange } from '../engine/studyPlan';

const PERIODS: { period: Period; label: string; count: number }[] = [
  { period: 'day', label: 'Daily', count: 14 },
  { period: 'week', label: 'Weekly', count: 8 },
  { period: 'month', label: 'Monthly', count: 6 },
];

const dateOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};
const DAY = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const LONG_DAY = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const MONTH = new Intl.DateTimeFormat(undefined, { month: 'short' });
const LONG_MONTH = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

function names(t: PeriodTotal, period: Period): { short: string; long: string } {
  const d = dateOf(t.start);
  if (period === 'day') return { short: DAY.format(d), long: LONG_DAY.format(d) };
  if (period === 'week') return { short: DAY.format(d), long: `Week of ${LONG_DAY.format(d)}` };
  return { short: MONTH.format(d), long: LONG_MONTH.format(d) };
}

const NOW_LABEL: Record<Period, string> = { day: 'Today', week: 'This week', month: 'This month' };

export function TimeSpent({ version }: { version: number }) {
  const [byDay, setByDay] = useState<Map<string, number> | null>(null);
  const [period, setPeriod] = useState<Period>('day');
  const [now, setNow] = useState(() => Date.now());
  const weekStart = useSyncExternalStore(onWeekStart, getWeekStart, getWeekStart);

  useEffect(() => {
    let alive = true;
    void loadActivity().then((m) => {
      if (alive) setByDay(m);
    });
    return () => {
      alive = false;
    };
  }, [version, now]);

  // The time on screen keeps up while the tab is open.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!byDay) return null;
  const spec = PERIODS.find((p) => p.period === period)!;
  const bars = totals(byDay, period, now, spec.count, weekStart);
  const current = (p: Period) => totals(byDay, p, now, 1, weekStart)[0]!.ms;
  const max = Math.max(60_000, ...bars.map((b) => b.ms));
  const all = bars.reduce((a, b) => a + b.ms, 0);

  return (
    <section className="stack" aria-labelledby="time-spent">
      <div>
        <h2 id="time-spent" className="h3-bold">
          Time learning
        </h2>
        <p className="body-small history-note">
          Counted while the app is open and you tap at least once a minute.
        </p>
      </div>
      <dl className="time-totals">
        {(['day', 'week', 'month'] as const).map((p) => (
          <div key={p}>
            <dt className="body-small">{NOW_LABEL[p]}</dt>
            <dd className="body-bold">{timeInWords(current(p))}</dd>
          </div>
        ))}
      </dl>
      <DayTimeline now={now} />
      <nav className="deck-switch time-switch" aria-label="Time by">
        {PERIODS.map((p) => (
          <button
            key={p.period}
            type="button"
            className="kn-reset-btn deck-switch-option body-bold"
            aria-current={p.period === period ? 'page' : undefined}
            onClick={() => setPeriod(p.period)}
          >
            {p.label}
          </button>
        ))}
      </nav>
      {period === 'week' ? (
        <label className="field time-week-start" htmlFor="week-start">
          <span className="body-small">Weeks start on</span>
          <select
            id="week-start"
            className="field-input field-select body-small"
            value={weekStart}
            onChange={(e) => setWeekStart(Number(e.target.value) as WeekStart)}
          >
            <option value={1}>Monday</option>
            <option value={0}>Sunday</option>
          </select>
        </label>
      ) : null}
      <figure className="daybars" aria-labelledby="time-bars">
        <figcaption id="time-bars" className="daybars-head">
          <span className="h3-bold">{spec.label} time</span>
          <span className="body-small daybars-total">
            {timeInWords(all)} in {spec.count} {period === 'day' ? 'days' : `${period}s`}
          </span>
        </figcaption>
        <div className="daybars-plot" aria-hidden="true">
          <span className="daybars-max caption">{timeInWords(max)}</span>
          {bars.map((b) => (
            <div
              key={b.start}
              className="daybars-col"
              data-tip={`${names(b, period).short}: ${timeInWords(b.ms)}`}
            >
              <span
                className="daybars-bar daybars-green"
                style={{ height: `${(b.ms / max) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <div className="daybars-axis caption" aria-hidden="true">
          <span>{bars[0] ? names(bars[0], period).short : ''}</span>
          <span>{NOW_LABEL[period]}</span>
        </div>
        <table className="sr-only">
          <caption>{spec.label} time learning</caption>
          <tbody>
            {bars.map((b) => (
              <tr key={b.start}>
                <th scope="row">{names(b, period).long}</th>
                <td>{timeInWords(b.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    </section>
  );
}

const CLOCK = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/**
 * When the learner learned on one day (decision 276): a blue bar for each stretch without a
 * pause of over a minute, on a line from midnight to midnight. Kept on this device for two
 * weeks. Behind them, the planned study hours in pale colours (decision 295). The line runs over
 * the week's study times only, once there is a plan (decision 300).
 */
function DayTimeline({ now }: { now: number }) {
  const today = dayOf(now);
  const [back, setBack] = useState(0);
  const d = dateOf(today);
  d.setDate(d.getDate() - back);
  const day = dayOf(d.getTime());
  const list = stretchesOn(loadStretches(), day).filter(([s, e]) => e - s >= 1000);
  const total = list.reduce((a, [s, e]) => a + e - s, 0);
  const status = useStudyStatus();
  const planned = status ? hoursOn(status, day) : [];
  // Zoomed to the week's study times, widened for learning outside them (decision 300).
  const range = timelineRange(status?.plan ?? null, list, day);
  const midnight = new Date(dateOf(day).setHours(0, 0, 0, 0)).getTime();
  const at = (t: number) =>
    Math.min(
      1,
      Math.max(0, (t - midnight - range.from * 3_600_000) / ((range.to - range.from) * 3_600_000)),
    ) * 100;
  const tip = ([s, e]: readonly [number, number]) =>
    `${CLOCK.format(s)}–${CLOCK.format(e)}: ${timeInWords(e - s)}`;
  return (
    <figure className="daybars timeline" aria-labelledby="timeline-head">
      <figcaption id="timeline-head" className="daybars-head">
        <span className="h3-bold">{back === 0 ? 'Today' : LONG_DAY.format(d)}</span>
        <span className="body-small daybars-total">
          {list.length === 0
            ? 'No learning'
            : `${list.length === 1 ? '1 stretch' : `${list.length} stretches`}, ${timeInWords(total)}`}
        </span>
      </figcaption>
      <div className="timeline-track" aria-hidden="true">
        {range.labels.slice(1, -1).map((h) => (
          <span
            key={h}
            className="timeline-tick"
            style={{ left: `${((h - range.from) / (range.to - range.from)) * 100}%` }}
          />
        ))}
        {planned.map((h) => (
          <span
            key={`h${h.start}`}
            className={`timeline-hour timeline-hour-${h.colour}`}
            title={`${hourText(h)}: ${COLOUR_TEXT[h.colour]}`}
            style={{
              left: `${at(h.start)}%`,
              width: `${at(h.end) - at(h.start)}%`,
            }}
          >
            {COLOUR_MARK[h.colour]}
            {h.onTime ? '⏱' : ''}
          </span>
        ))}
        {list.map((x) => (
          <span
            key={x[0]}
            className="timeline-bar timeline-stretch"
            data-tip={tip(x)}
            title={tip(x)}
            style={{
              left: `${at(x[0])}%`,
              width: `${at(x[1]) - at(x[0])}%`,
            }}
          />
        ))}
      </div>
      <div className="daybars-axis timeline-axis caption" aria-hidden="true">
        {range.labels.map((h) => (
          <span key={h} style={{ left: `${((h - range.from) / (range.to - range.from)) * 100}%` }}>
            {String(h).padStart(2, '0')}:00
          </span>
        ))}
      </div>
      <ul className="sr-only">
        {list.map((x) => (
          <li key={x[0]}>{tip(x)}</li>
        ))}
      </ul>
      {planned.length ? (
        <ul className="sr-only" aria-label="Planned study hours">
          {planned.map((h) => (
            <li key={h.start}>
              {hourText(h)}: {COLOUR_TEXT[h.colour]}
              {h.onTime ? ', started on time' : ''}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="timeline-nav">
        <button
          type="button"
          className="btn btn-missed timeline-step"
          disabled={back >= 13}
          onClick={() => setBack(back + 1)}
        >
          Day before
        </button>
        <button
          type="button"
          className="btn btn-missed timeline-step"
          disabled={back === 0}
          onClick={() => setBack(back - 1)}
        >
          Day after
        </button>
      </div>
      <p className="caption timeline-note">
        Each blue bar is a stretch of learning without a pause of over a minute. Kept on this device
        for two weeks.
        {planned.length
          ? ' Planned study hours behind them: green ✓ for 10 minutes or more, yellow · for practice, red ✗ for missed, ❄ saved by a freeze, grey while it runs; ⏱ started on time.'
          : ''}
      </p>
    </figure>
  );
}
