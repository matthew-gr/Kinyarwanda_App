// Real conversations (decision 318; learner feedback of 23 December): the minutes spent talking
// with people today, and the notes that prove them, one note per person. The minutes count
// toward today's goal, not as time in the app. The notes stay on this device.

import { useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { addMyWord, InCourseError } from '../data/myWords';
import {
  addEntry,
  addNote,
  editEntry,
  getRealTalk,
  onRealTalk,
  removeEntry,
  removeNote,
  renameNote,
  setMinutes,
} from '../data/realTalk';
import {
  linesToWrite,
  MAX_MINUTES,
  proofOn,
  provenMinutes,
  type TalkEntry,
  type TalkNote,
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
  const [who, setWho] = useState('');

  return (
    <main className="screen screen-learn">
      <AppBar title="Real conversations" onBack={() => navigate(-1)} backLabel="Back" />
      <div className="stack">
        <p className="body">
          Time you spent talking with people counts toward today’s goal, as long as your notes prove
          it: each line you write today, and each word or phrase you were missing, proves a minute.
          Writing them down also helps you remember what you learned and what to learn next. It
          doesn’t count as time in the app or colour your study hours.
        </p>
        <div className="panel body-small real-talk-privacy" aria-label="About your notes">
          <p className="body-small-bold">Your notes are about other people</p>
          <ul>
            <li>They stay on this device; they are never sent to the server.</li>
            <li>Name people as you like, without full names: “the tailor”, “my neighbour”.</li>
            <li>
              Note the language, not private matters: no health, religion, politics, money, family
              matters or ethnicity.
            </li>
            <li>They are in the progress file you download on Profile: keep that file private.</li>
          </ul>
        </div>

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
              ? `${proof} ${proof === 1 ? 'line' : 'lines'} written today.`
              : toWrite > 0
                ? `${counted} of ${claimed} minutes proven: write ${toWrite} more ${toWrite === 1 ? 'line or missing word' : 'lines or missing words'}.`
                : `All ${claimed} minutes proven: they count toward today’s goal.`}
          </p>
        </section>

        <form
          className="real-talk-new"
          onSubmit={(e) => {
            e.preventDefault();
            if (!who.trim()) return;
            addNote(who);
            setWho('');
          }}
        >
          <label className="field">
            <span className="body-small-bold">Who did you talk with?</span>
            <input
              className="field-input body"
              placeholder="The tailor, a neighbour…"
              maxLength={60}
              value={who}
              onChange={(e) => setWho(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-missed btn-small" disabled={!who.trim()}>
            New note
          </button>
        </form>

        {talk.notes.length ? (
          <ul className="real-talk-notes" aria-label="Your notes">
            {talk.notes.map((n) => (
              <NoteCard key={n.id} note={n} today={today} />
            ))}
          </ul>
        ) : (
          <p className="body-small">No notes yet: start one for each person you talk with.</p>
        )}
      </div>
    </main>
  );
}

function NoteCard({ note, today }: { note: TalkNote; today: string }) {
  const [line, setLine] = useState('');
  const [missing, setMissing] = useState('');
  const [missingEn, setMissingEn] = useState('');
  const [renaming, setRenaming] = useState(false);
  const lines = note.entries.filter((e) => e.kind === 'line');
  const missed = note.entries.filter((e) => e.kind === 'missing');
  return (
    <li className="panel stack-tight real-talk-note" aria-label={`Note: ${note.who}`}>
      {renaming ? (
        <form
          className="real-talk-new"
          onSubmit={(e) => {
            e.preventDefault();
            renameNote(note.id, String(new FormData(e.currentTarget).get('who') ?? ''));
            setRenaming(false);
          }}
        >
          <input
            name="who"
            className="field-input body"
            aria-label="Who"
            defaultValue={note.who}
            maxLength={60}
          />
          <button type="submit" className="btn btn-missed btn-small">
            Rename
          </button>
        </form>
      ) : (
        <p className="body-bold">{note.who}</p>
      )}

      {lines.length ? (
        <ul className="real-talk-lines body-small" aria-label={`What you noted about ${note.who}`}>
          {lines.map((e) => (
            <EntryRow key={e.id} note={note} entry={e} today={today} />
          ))}
        </ul>
      ) : null}
      <form
        className="real-talk-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (!line.trim()) return;
          addEntry(note.id, { kind: 'line', text: line, day: today });
          setLine('');
        }}
      >
        <input
          className="field-input body"
          aria-label={`A new line for ${note.who}`}
          placeholder="What you talked about, a phrase you heard…"
          value={line}
          onChange={(e) => setLine(e.target.value)}
        />
        <button type="submit" className="btn btn-missed btn-small" disabled={!line.trim()}>
          Add line
        </button>
      </form>

      <p className="body-small-bold">Words and phrases you were missing</p>
      {missed.length ? (
        <ul className="real-talk-lines body-small" aria-label={`Missing with ${note.who}`}>
          {missed.map((e) => (
            <EntryRow key={e.id} note={note} entry={e} today={today} />
          ))}
        </ul>
      ) : null}
      <form
        className="real-talk-missing"
        onSubmit={(e) => {
          e.preventDefault();
          if (!missing.trim()) return;
          addEntry(note.id, {
            kind: 'missing',
            text: missing,
            ...(missingEn.trim() ? { en: missingEn.trim() } : {}),
            day: today,
          });
          setMissing('');
          setMissingEn('');
        }}
      >
        <input
          className="field-input body"
          aria-label={`A missing word or phrase, with ${note.who}`}
          placeholder="The word or phrase, as far as you know it"
          value={missing}
          onChange={(e) => setMissing(e.target.value)}
        />
        <input
          className="field-input body"
          aria-label={`Its meaning in English, with ${note.who}`}
          placeholder="Its meaning in English"
          value={missingEn}
          onChange={(e) => setMissingEn(e.target.value)}
        />
        <button type="submit" className="btn btn-missed btn-small" disabled={!missing.trim()}>
          Add missing
        </button>
      </form>

      <div className="admin-actions">
        <button
          type="button"
          className="btn btn-missed btn-small"
          onClick={() => setRenaming(!renaming)}
        >
          Rename
        </button>
        <button
          type="button"
          className="btn btn-missed btn-small"
          onClick={() => {
            if (confirm(`Delete the note “${note.who}” and everything in it?`)) removeNote(note.id);
          }}
        >
          Delete note
        </button>
      </div>
    </li>
  );
}

function EntryRow({ note, entry: e, today }: { note: TalkNote; entry: TalkEntry; today: string }) {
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
            editEntry(note.id, e.id, { text, ...(e.kind === 'missing' ? { en } : {}) });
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
                removeEntry(note.id, e.id);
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
                .then(() => editEntry(note.id, e.id, { added: true }))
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
