// Walk through Nyamirambo (decision 231; learner feedback of 1 December): a street-view walk
// round a square of twelve checkpoints, on a clock from the time the learner goes out. People
// sit at the roadside and greet; turn to them and answer, and they reply by the learner's own
// rules. A missing rule stops the clock and asks for the reply.

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import {
  deleteWalkRule,
  onWalkRules,
  putWalkRule,
  restoreDraftRules,
  walkRules,
  walkRulesVersion,
} from '../data/walkRules';
import {
  addMinutes,
  ahead,
  CHECKPOINTS,
  clockAt,
  clockText,
  DIR_NAMES,
  forward,
  greetingAt,
  MINUTES_PER_STEP,
  parseClock,
  periodAt,
  POSITION,
  runClock,
  sceneAt,
  scenePrompt,
  sideOf,
  START,
  startClock,
  stopClock,
  turnAround,
  turnLeft,
  turnRight,
  type Period,
  type Place,
  type Scene,
  type WalkClock,
} from '../engine/walk';
import { findRule, type WalkRule } from '../engine/walkRules';
import { isTyping } from './typing';

type Phase =
  | { type: 'start' }
  | { type: 'rules' }
  | { type: 'walk'; startAt: number }
  | { type: 'done'; summary: Summary };

interface Summary {
  steps: number;
  talks: number;
  rulesAdded: number;
}

const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export function Walk() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>({ type: 'start' });
  const [time, setTime] = useState(() => clockText(nowMinutes()));
  useSyncExternalStore(onWalkRules, walkRulesVersion);
  const startAt = parseClock(time);

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Nyamirambo Walk" onBack={() => navigate('/')} backLabel="Back to Home" />
      {phase.type === 'start' ? (
        <section className="learn-done walk-start">
          <h2 className="h2-bold">A walk through Nyamirambo</h2>
          <p className="body">
            Walk round a square of four streets, twelve stops in all, three minutes apart. People
            sit by the road and greet you: turn to them, answer, and talk. They reply by your rules;
            when no rule fits, the clock stops and you write their reply.
          </p>
          <label className="field body" htmlFor="walk-time">
            When do you go out today?
            <input
              id="walk-time"
              className="field-input body"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={startAt === null}
            onClick={() => startAt !== null && setPhase({ type: 'walk', startAt })}
          >
            Go out
          </button>
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => setPhase({ type: 'rules' })}
          >
            Your rules ({walkRules().length})
          </button>
        </section>
      ) : phase.type === 'rules' ? (
        <RuleList onBack={() => setPhase({ type: 'start' })} />
      ) : phase.type === 'walk' ? (
        <WalkView
          startAt={phase.startAt}
          onEnd={(summary) => setPhase({ type: 'done', summary })}
        />
      ) : (
        <section className="learn-done drill-results" role="status">
          <h2 className="h2-bold">Back home</h2>
          <p className="body">
            {phase.summary.steps} {phase.summary.steps === 1 ? 'stop' : 'stops'} walked,{' '}
            {phase.summary.talks} {phase.summary.talks === 1 ? 'conversation' : 'conversations'}
            {phase.summary.rulesAdded > 0
              ? `, ${phase.summary.rulesAdded} new ${phase.summary.rulesAdded === 1 ? 'rule' : 'rules'}`
              : ''}
            .
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setPhase({ type: 'start' })}
          >
            Walk again
          </button>
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => setPhase({ type: 'rules' })}
          >
            Your rules
          </button>
          <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
            Done for now
          </button>
        </section>
      )}
    </main>
  );
}

interface Line {
  who: 'you' | 'them';
  text: string;
}

interface Talk {
  scene: Scene;
  lines: Line[];
}

const peopleText = (s: Scene, place: Place) => {
  const who = s.people === 1 ? 'A man sits' : 'Two men sit';
  const where = sideOf(place, s);
  return where === 'ahead'
    ? `${who} in front of you.`
    : where === 'behind'
      ? `${who} behind you.`
      : `${who} on your ${where}.`;
};

function WalkView({ startAt, onEnd }: { startAt: number; onEnd: (s: Summary) => void }) {
  const [place, setPlace] = useState<Place>(START);
  const [clock, setClock] = useState<WalkClock>(() => startClock(startAt, Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [talk, setTalk] = useState<Talk | null>(null);
  const [said, setSaid] = useState('');
  const [asking, setAsking] = useState<{ said: string; reply: string } | null>(null);
  const [summary, setSummary] = useState<Summary>({ steps: 0, talks: 0, rulesAdded: 0 });

  // The walk's clock runs in real time.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // The tick can be up to a second older than the clock's last start; never read before it.
  const minutes = clockAt(clock, Math.max(now, clock.since ?? 0));
  const period: Period = periodAt(minutes);
  const scene = sceneAt(place.at);
  const facingThem = scene !== null && sideOf(place, scene) === 'ahead';
  const next = ahead(place);

  const walkOn = () => {
    const to = forward(place);
    if (!to || asking) return;
    setPlace(to);
    const at = addMinutes(clock, MINUTES_PER_STEP);
    setClock(at);
    setSaid('');
    // Leaving ends a conversation; whoever sits at the next stop greets.
    const s = sceneAt(to.at);
    setTalk(
      s ? { scene: s, lines: [{ who: 'them', text: greetingAt(clockAt(at, Date.now())) }] } : null,
    );
    setSummary((x) => ({ ...x, steps: x.steps + 1 }));
  };
  const turn = (f: (p: Place) => Place) => !asking && setPlace(f(place));

  const speak = () => {
    const text = said.trim();
    if (!text || !talk || !facingThem) return;
    const rule = findRule(walkRules(), text, period);
    const first = !talk.lines.some((l) => l.who === 'you');
    setTalk({
      ...talk,
      lines: [
        ...talk.lines,
        { who: 'you', text },
        ...(rule ? [{ who: 'them' as const, text: rule.reply }] : []),
      ],
    });
    if (first) setSummary((x) => ({ ...x, talks: x.talks + 1 }));
    setSaid('');
    if (!rule) {
      // No rule yet: the clock stops while the learner writes the reply.
      setClock(stopClock(clock, Date.now()));
      setAsking({ said: text, reply: '' });
    }
  };

  const answerAsked = (reply: string | null) => {
    if (!asking || !talk) return;
    if (reply) {
      putWalkRule({ when: asking.said, reply });
      setTalk({ ...talk, lines: [...talk.lines, { who: 'them', text: reply }] });
      setSummary((x) => ({ ...x, rulesAdded: x.rulesAdded + 1 }));
    }
    setAsking(null);
    setClock(runClock(clock, Date.now()));
  };

  // Arrows walk and turn, unless the learner is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      if (e.key === 'ArrowUp') walkOn();
      else if (e.key === 'ArrowLeft') turn(turnLeft);
      else if (e.key === 'ArrowRight') turn(turnRight);
      else if (e.key === 'ArrowDown') turn(turnAround);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <div className="walk-status">
        <span className="h3-bold" aria-label={`Walk time ${clockText(minutes)}`}>
          🕐 {clockText(minutes)}
        </span>
        <span className="body-small">
          {place.at}, facing {DIR_NAMES[place.facing]}
          {clock.since === null ? ' · clock stopped' : ''}
        </span>
      </div>
      <Photo place={place} scene={facingThem ? scene : null} />
      <div className="walk-controls" role="group" aria-label="Walk">
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn left"
          disabled={!!asking}
          onClick={() => turn(turnLeft)}
        >
          ↩️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label={next ? `Walk on to ${next}` : 'No road ahead'}
          disabled={!next || !!asking}
          onClick={walkOn}
        >
          ⬆️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn right"
          disabled={!!asking}
          onClick={() => turn(turnRight)}
        >
          ↪️
        </button>
        <button
          type="button"
          className="walk-btn"
          aria-label="Turn around"
          disabled={!!asking}
          onClick={() => turn(turnAround)}
        >
          🔄
        </button>
      </div>
      <MiniMap place={place} />
      {scene ? <p className="body-small walk-where">{peopleText(scene, place)}</p> : null}
      {talk ? (
        <section className="panel walk-talk" aria-label="Conversation">
          <ul className="walk-lines">
            {talk.lines.map((l, i) => (
              <li key={i} className={`walk-line walk-line-${l.who}`}>
                <span aria-hidden="true">{l.who === 'you' ? '🙂' : '🧔🏾'}</span>{' '}
                <span lang="rw">{l.text}</span>
              </li>
            ))}
          </ul>
          {asking ? (
            <form
              className="walk-ask"
              onSubmit={(e) => {
                e.preventDefault();
                answerAsked(asking.reply.trim() || null);
              }}
            >
              <label className="body-small-bold" htmlFor="walk-reply">
                No rule yet for “{asking.said}”. What{' '}
                {talk.scene.people === 1 ? 'does he' : 'do they'} answer?
              </label>
              <input
                id="walk-reply"
                className="field-input body"
                lang="rw"
                autoFocus
                value={asking.reply}
                onChange={(e) => setAsking({ ...asking, reply: e.target.value })}
              />
              <div className="admin-actions">
                <button type="submit" className="btn btn-primary" disabled={!asking.reply.trim()}>
                  Save the reply
                </button>
                <button type="button" className="btn btn-missed" onClick={() => answerAsked(null)}>
                  No answer
                </button>
              </div>
            </form>
          ) : facingThem ? (
            <form
              className="walk-say"
              onSubmit={(e) => {
                e.preventDefault();
                speak();
              }}
            >
              <input
                className="field-input body"
                lang="rw"
                aria-label="What you say"
                placeholder="Say something"
                value={said}
                onChange={(e) => setSaid(e.target.value)}
              />
              <button
                type="submit"
                className="walk-btn"
                aria-label="Say it"
                disabled={!said.trim()}
              >
                💬
              </button>
            </form>
          ) : (
            <p className="body-small">Turn to them to answer.</p>
          )}
        </section>
      ) : null}
      <button type="button" className="btn btn-missed" onClick={() => onEnd(summary)}>
        Go home
      </button>
    </>
  );
}

/** The photo of this stop in this direction: a placeholder until the photos come. */
function Photo({ place, scene }: { place: Place; scene: Scene | null }) {
  return (
    <figure className="walk-photo">
      <div
        className="walk-photo-frame"
        role="img"
        aria-label={`Photo of ${place.at}, facing ${DIR_NAMES[place.facing]}`}
      >
        <span className="body-small">
          Photo {place.at} · facing {DIR_NAMES[place.facing]}
        </span>
        {scene ? (
          <span className="walk-people" aria-hidden="true">
            {scene.people === 1 ? '🧔🏾' : '🧔🏾🧔🏿'}
          </span>
        ) : null}
      </div>
      {scene ? (
        <details className="walk-prompt body-small">
          <summary>Prompt for Gemini, to add the people to this photo</summary>
          <p>{scenePrompt(scene)}</p>
          <button
            type="button"
            className="report-link body-small"
            onClick={() =>
              void navigator.clipboard?.writeText(scenePrompt(scene)).catch(() => undefined)
            }
          >
            Copy
          </button>
        </details>
      ) : null}
    </figure>
  );
}

const ARROW: Readonly<Record<Place['facing'], string>> = { N: '▲', E: '▶', S: '▼', W: '◀' };

/** The square from above: the stops, where people sit, and where the learner is. */
function MiniMap({ place }: { place: Place }) {
  const at = (c: (typeof CHECKPOINTS)[number]) => {
    const [x, y] = POSITION[c];
    return { cx: 14 + x * 34, cy: 116 - y * 34 };
  };
  return (
    <svg
      className="walk-map"
      viewBox="0 0 130 130"
      role="img"
      aria-label={`Map: you are at ${place.at}`}
    >
      <rect x="14" y="14" width="102" height="102" className="walk-map-road" />
      {CHECKPOINTS.map((c) => {
        const p = at(c);
        const here = c === place.at;
        return (
          <g key={c}>
            <circle {...p} r={here ? 7 : 4} className={here ? 'walk-map-here' : 'walk-map-stop'} />
            {here ? (
              <text x={p.cx} y={p.cy + 3} textAnchor="middle" className="walk-map-arrow">
                {ARROW[place.facing]}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

const PERIODS: [Period | '', string][] = [
  ['', 'Any time'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
];

/** The learner's rules: what they say, what the people answer, and when. */
function RuleList({ onBack }: { onBack: () => void }) {
  useSyncExternalStore(onWalkRules, walkRulesVersion);
  const rules = walkRules();
  const [editing, setEditing] = useState<WalkRule | 'new' | null>(null);
  const sorted = useMemo(
    () => [...rules].sort((a, b) => a.when.localeCompare(b.when, 'rw', { sensitivity: 'base' })),
    [rules],
  );
  return (
    <section className="stack walk-rules">
      <h2 className="h2-bold">Your rules</h2>
      <p className="body-small">
        When you say the first, they answer the second. Small differences don’t matter: capitals,
        punctuation, a typo, or extra words (Mwiriwe neza fits Mwiriwe). Drafts came with the app
        and wait for a native speaker’s check.
      </p>
      {editing ? (
        <RuleForm rule={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          Add a rule
        </button>
      )}
      <ul className="walk-rule-list" aria-label="Rules">
        {sorted.map((r) => (
          <li key={r.id} className="walk-rule">
            <span>
              <span lang="rw" className="body-bold">
                {r.when}
              </span>{' '}
              → <span lang="rw">{r.reply}</span>
              <span className="body-small walk-rule-meta">
                {r.period ? ` · ${r.period}` : ''}
                {r.draft ? ' · draft' : ''}
              </span>
            </span>
            <span className="walk-rule-actions">
              <button
                type="button"
                className="report-link body-small"
                aria-label={`Change ${r.when}`}
                onClick={() => setEditing(r)}
              >
                Change
              </button>
              <button
                type="button"
                className="report-link body-small"
                aria-label={`Remove ${r.when}`}
                onClick={() => deleteWalkRule(r.id)}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="report-link body-small" onClick={restoreDraftRules}>
        Put back the app’s drafts
      </button>
      <button type="button" className="btn btn-missed" onClick={onBack}>
        Back
      </button>
    </section>
  );
}

function RuleForm({ rule, onDone }: { rule: WalkRule | null; onDone: () => void }) {
  const [when, setWhen] = useState(rule?.when ?? '');
  const [reply, setReply] = useState(rule?.reply ?? '');
  const [period, setPeriod] = useState<Period | ''>(rule?.period ?? '');
  return (
    <form
      className="panel walk-rule-form"
      onSubmit={(e) => {
        e.preventDefault();
        putWalkRule({
          id: rule?.id,
          when: when.trim(),
          reply: reply.trim(),
          period: period || undefined,
        });
        onDone();
      }}
    >
      <label className="field body-small" htmlFor="rule-when">
        When you say
        <input
          id="rule-when"
          className="field-input body"
          lang="rw"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
        />
      </label>
      <label className="field body-small" htmlFor="rule-reply">
        They answer
        <input
          id="rule-reply"
          className="field-input body"
          lang="rw"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
      </label>
      <label className="field body-small" htmlFor="rule-period">
        When
        <select
          id="rule-period"
          className="field-input body field-select"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period | '')}
        >
          {PERIODS.map(([v, label]) => (
            <option key={label} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={!when.trim() || !reply.trim()}>
          Save
        </button>
        <button type="button" className="btn btn-missed" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
