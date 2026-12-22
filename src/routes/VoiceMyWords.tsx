// Recordings for one's own words from the course's voice (decision 307): admins only, as the
// voice is paid for. Shows what it will cost first, and records only when asked.

import { useEffect, useRef, useState } from 'react';
import { errorText, isAdmin } from '../data/admin';
import type { MyWordRow } from '../data/db';
import { isKinyarwanda } from '../data/language';
import { estimate, voiceMyWords, wordsToVoice, type VoiceProgress } from '../data/myWordVoice';

export function VoiceMyWords({ version }: { version: number }) {
  const [admin, setAdmin] = useState(false);
  const [replace, setReplace] = useState(false);
  const [rows, setRows] = useState<MyWordRow[]>([]);
  const [progress, setProgress] = useState<VoiceProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState('');
  const stop = useRef(false);

  useEffect(() => {
    let alive = true;
    void isAdmin().then((a) => alive && setAdmin(a));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (running) return;
    let alive = true;
    void wordsToVoice(replace).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [replace, version, running]);

  // Pindo speaks Kinyarwanda only.
  if (!admin || !isKinyarwanda) return null;
  const cost = estimate(rows);

  const run = async () => {
    stop.current = false;
    setRunning(true);
    setNote('');
    setProgress({ done: 0, total: rows.length, requests: 0, failed: 0 });
    try {
      const why = await voiceMyWords(rows, setProgress, () => stop.current);
      setNote(
        why
          ? `Ended early: ${why}`
          : 'Done. Each recording plays on its card, here and on your other devices after the next sync.',
      );
    } catch (e) {
      setNote(`Couldn’t record them: ${errorText(e)}`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="voice-mine">
      <h2 id="voice-mine" className="h3-bold">
        Recordings from the course’s voice
      </h2>
      <p className="body-small">
        Pindo says your words and phrases in batches, as it does the course’s, so you pay per batch
        rather than per word. Each recording is kept with your word, like one you record yourself,
        and you can record over it.
      </p>
      <label className="story-english-toggle body-small">
        <input
          type="checkbox"
          checked={replace}
          disabled={running}
          onChange={(e) => setReplace(e.target.checked)}
        />
        Also replace the recordings your words have now
      </label>
      {progress ? (
        <p className="body-small" role="status">
          {progress.done} of {progress.total} recorded · {progress.requests}{' '}
          {progress.requests === 1 ? 'request' : 'requests'} ($
          {(progress.requests * 0.12).toFixed(2)})
          {progress.failed ? ` · ${progress.failed} the voice couldn’t say` : ''}
        </p>
      ) : null}
      {running ? (
        <button type="button" className="btn btn-missed" onClick={() => (stop.current = true)}>
          Stop after this batch
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          disabled={rows.length === 0}
          onClick={() => void run()}
        >
          {rows.length === 0
            ? 'Every word has a recording'
            : `Get ${rows.length} ${rows.length === 1 ? 'recording' : 'recordings'} (about ${cost.requests} ${cost.requests === 1 ? 'request' : 'requests'}, $${cost.dollars.toFixed(2)})`}
        </button>
      )}
      {note ? <p className="body-small">{note}</p> : null}
    </section>
  );
}
