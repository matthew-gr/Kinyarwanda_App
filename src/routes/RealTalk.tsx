// Real conversations (decisions 318 and 321; learner feedback of 23 December): the minutes
// spent talking with people today, proven by the words and phrases the learner was missing in
// them, each proving a minute. The minutes count toward today's goal, not as time in the app.
// Nothing about the people talked with is asked; it all stays on this device.

import { useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { addMyWord, InCourseError } from '../data/myWords';
import {
  addMissing,
  allMissing,
  editEntry,
  getRealTalk,
  MISSING_NOTE,
  onRealTalk,
  removeEntry,
  removeNote,
  setMinutes,
} from '../data/realTalk';
import {
  linesToWrite,
  MAX_MINUTES,
  proofOn,
  provenMinutes,
  type TalkEntry,
} from '../engine/realTalk';
import { dayOf } from '../engine/studyPlan';
import { errorText } from '../data/admin';

const dayText = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

export function RealTalk() {
  const navigate = useNavigate();
  useSyncExternalStore(
    onRealTalk,
    () => getRealTalk(),
    () => getRealTalk(),
  );
  const talk = getRealTalk();
  const today = dayOf(Date.now());
  const claimed = talk.minutes[today] ?? 0;
  const proof = proofOn(talk, today);
  const counted = provenMinutes(talk, today);
  const toWrite = linesToWrite(talk, today);
  const [minutes, setMinutesText] = useState(claimed ? String(claimed) : '');
  const [missing, setMissing] = useState('');
  const [missingEn, setMissingEn] = useState('');
  const missed = allMissing(talk);
  // Notes about people, from before decision 321: still readable, and can be deleted.
  const older = talk.notes.filter(
    (n) => n.id !== MISSING_NOTE && n.entries.some((e) => e.kind === 'line'),
  );

  return (
    <main className="screen screen-learn">
      <AppBar title="Real conversations" onBack={() => navigate(-1)} backLabel="Back" />
      <div className="stack">
        <p className="body">
          Time you spent talking with people counts toward today’s goal, as long as you prove it:
          each word or phrase you were missing, noted today, proves a minute. Noting them also shows
          you what to learn next. It doesn’t count as time in the app or colour your study hours.
        </p>
        <p className="body-small real-talk-privacy">
          Only words and phrases: nothing about the people you talked with. They stay on this
          device, and are in the progress file you download on Profile.
        </p>

        <section className="panel stack-tight" aria-label="Today">
          <form
            className="real-talk-minutes"
            onSubmit={(e) => {
              e.preventDefault();
              setMinutes(today, Number(minutes));
            }}
          >
            <label className="field">
              <span className="body-small-bold">Minutes you talked today</span>
              <input
                className="field-input body"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_MINUTES}
                value={minutes}
                onChange={(e) => setMinutesText(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-primary btn-small">
              Save
            </button>
          </form>
          <p className="body-small" role="status">
            {claimed === 0
              ? `${proof} ${proof === 1 ? 'word or phrase' : 'words and phrases'} noted today.`
              : toWrite > 0
                ? `${counted} of ${claimed} minutes proven: note ${toWrite} more ${toWrite === 1 ? 'word or phrase' : 'words or phrases'}.`
                : `All ${claimed} minutes proven: they count toward today’s goal.`}
          </p>
        </section>

        <section className="panel stack-tight" aria-label="Words and phrases you were missing">
          <p className="body-small-bold">Words and phrases you were missing</p>
          <form
            className="real-talk-missing"
            onSubmit={(e) => {
              e.preventDefault();
              if (!missing.trim()) return;
              addMissing(missing, missingEn, today);
              setMissing('');
              setMissingEn('');
            }}
          >
            <input
              className="field-input body"
              aria-label="A missing word or phrase"
              placeholder="The word or phrase, as far as you know it"
              value={missing}
              onChange={(e) => setMissing(e.target.value)}
            />
            <input
              className="field-input body"
              aria-label="Its meaning in English"
              placeholder="Its meaning in English"
              value={missingEn}
              onChange={(e) => setMissingEn(e.target.value)}
            />
            <button type="submit" className="btn btn-missed btn-small" disabled={!missing.trim()}>
              Add
            </button>
          </form>
          {missed.length ? (
            <ul className="real-talk-lines body-small" aria-label="Missing words and phrases">
              {missed.map(({ noteId, entry }) => (
                <EntryRow key={entry.id} noteId={noteId} entry={entry} today={today} />
              ))}
            </ul>
          ) : (
            <p className="body-small">None yet.</p>
          )}
        </section>

        {older.length ? (
          <section className="panel stack-tight" aria-label="Earlier notes">
            <p className="body-small-bold">Earlier notes</p>
            <p className="body-small">
              Notes from before only words and phrases were asked for. They still prove their days’
              minutes; delete them once you no longer need them.
            </p>
            {older.map((n) => (
              <div key={n.id} className="stack-tight">
                <p className="body-bold">{n.who}</p>
                <ul className="real-talk-lines body-small">
                  {n.entries
                    .filter((e) => e.kind === 'line')
                    .map((e) => (
                      <li key={e.id}>
                        {e.text} <span className="walk-rule-meta">· {dayText(e.day)}</span>
                      </li>
                    ))}
                </ul>
                <button
                  type="button"
                  className="btn btn-missed btn-small"
                  onClick={() => {
                    if (confirm(`Delete the note “${n.who}”? Its missing words go too.`))
                      removeNote(n.id);
                  }}
                >
                  Delete this note
                </button>
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </main>
  );
}

function EntryRow({
  noteId,
  entry: e,
  today,
}: {
  noteId: string;
  entry: TalkEntry;
  today: string;
}) {
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState('');
  if (editing)
    return (
      <li>
        <form
          className="real-talk-missing"
          onSubmit={(ev) => {
            ev.preventDefault();
            const f = new FormData(ev.currentTarget);
            const text = String(f.get('text') ?? '').trim();
            const en = String(f.get('en') ?? '').trim();
            if (!text) return;
            editEntry(noteId, e.id, { text, ...(e.kind === 'missing' ? { en } : {}) });
            setEditing(false);
          }}
        >
          <input name="text" className="field-input body" aria-label="Edit" defaultValue={e.text} />
          {e.kind === 'missing' ? (
            <input
              name="en"
              className="field-input body"
              aria-label="Edit its meaning in English"
              defaultValue={e.en ?? ''}
            />
          ) : null}
          <button type="submit" className="btn btn-missed btn-small">
            Save
          </button>
          <button
            type="button"
            className="btn btn-missed btn-small"
            onClick={() => {
              if (confirm('Delete this line? It no longer proves its minute.'))
                removeEntry(noteId, e.id);
            }}
          >
            Delete
          </button>
        </form>
      </li>
    );
  return (
    <li>
      <span lang={e.kind === 'missing' ? 'rw' : undefined}>{e.text}</span>
      {e.en ? <span className="walk-rule-meta"> · {e.en}</span> : null}
      <span className="walk-rule-meta"> · {e.day === today ? 'today' : dayText(e.day)}</span>{' '}
      <button
        type="button"
        className="kn-reset-btn real-talk-edit"
        aria-label={`Edit ${e.text}`}
        onClick={() => setEditing(true)}
      >
        Edit
      </button>
      {e.kind === 'missing' && e.en && !e.added ? (
        <>
          {' '}
          <button
            type="button"
            className="kn-reset-btn real-talk-edit"
            onClick={() =>
              void addMyWord({ rw: e.text, en: e.en!, tags: ['conversation'] })
                .then(() => editEntry(noteId, e.id, { added: true }))
                .catch((err: unknown) =>
                  setProblem(
                    err instanceof InCourseError
                      ? `It’s in the course as ${err.item.base}: learn it there.`
                      : errorText(err),
                  ),
                )
            }
          >
            Add to My words
          </button>
        </>
      ) : e.added ? (
        <span className="walk-rule-meta"> · in My words</span>
      ) : null}
      {problem ? (
        <span className="form-error" role="alert">
          {' '}
          {problem}
        </span>
      ) : null}
    </li>
  );
}
