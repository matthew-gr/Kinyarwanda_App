// Reviewing a whole batch at once (decision 306; admin feedback of 22 December): the take a
// batch of words was recorded in, with every word's cut on it. Moving the cut between two words
// fixes both: a word's end can't pass the next word's start, so it pushes it along. Each word
// is then marked right, or queued for re-recording, and one save keeps every change.

import { useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '../components/cx';
import { errorText, queueRerecord, withdrawRerecord } from '../data/admin';
import { clearRerecordRequest, setAudioCheck } from '../data/audioChecks';
import { loadBatch, saveBatchCut, type BatchWord } from '../data/audioEdits';
import { cutOut, peaks, wav } from '../engine/trim';
import { audioContext, decode, type Decoded } from './audioDecode';
import { pushCuts, type Verdict } from './batchCuts';
import { isMineBatch, loadMyWordBatch, saveMyWordCut } from '../data/myWordTakes';

const BARS = 400;
const secs = (s: number) => `${s.toFixed(2)} s`;

export function BatchEditor({
  takePath,
  onClose,
  onSaved,
}: {
  takePath: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [take, setTake] = useState<Decoded | null>(null);
  const mine = isMineBatch(takePath);
  const [words, setWords] = useState<BatchWord[] | null>(null);
  /** Where each word was cut when the batch opened or was last saved, to see what changed. */
  const [saved, setSaved] = useState<BatchWord[]>([]);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<{ i: number; edge: 'start' | 'end' } | null>(null);
  const playing = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    let alive = true;
    // The learner's own words' batches are on this device (decision 322).
    const loading = isMineBatch(takePath)
      ? loadMyWordBatch(takePath).then(({ url, words: w }) =>
          decode(url).then((t) => [t, w] as const),
        )
      : Promise.all([decode(takePath), loadBatch(takePath)]);
    loading
      .then(([t, w]) => {
        if (!alive) return;
        setTake(t);
        setWords(w);
        setSaved(w);
        setSelected(
          Math.max(
            0,
            w.findIndex((x) => x.fromTake),
          ),
        );
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
      playing.current?.stop();
    };
  }, [takePath]);

  const length = take ? take.samples.length / take.rate : 0;
  const bars = useMemo(() => (take ? peaks(take.samples, BARS) : []), [take]);

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g || !take || !words) return;
    const w = el.width;
    const h = el.height;
    const style = getComputedStyle(el);
    const ink = style.getPropertyValue('--ink').trim() || '#003659';
    const dim = style.getPropertyValue('--line').trim() || '#ccc';
    g.clearRect(0, 0, w, h);
    const bw = w / bars.length;
    bars.forEach((p, i) => {
      const t = ((i + 0.5) / bars.length) * length;
      const k = words.findIndex((x) => x.fromTake && t >= x.start && t <= x.end);
      g.fillStyle = k === selected ? '#2d6a4f' : k >= 0 ? ink : dim;
      const bh = Math.max(1, p * (h - 4));
      g.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.5), bh);
    });
    words.forEach((x, i) => {
      if (!x.fromTake) return;
      g.fillStyle = i === selected ? '#d33' : '#e08a00';
      for (const at of [x.start, x.end]) g.fillRect((at / length) * w - 1, 0, 2, h);
    });
  }, [bars, take, words, selected, length]);

  if (error)
    return (
      <section className="panel audio-editor" aria-label="Batch">
        <p className="form-error" role="alert">
          {error}
        </p>
        <button type="button" className="btn btn-missed" onClick={onClose}>
          Close
        </button>
      </section>
    );
  if (!take || !words)
    return (
      <section className="panel audio-editor" aria-label="Batch">
        <p className="body-small">Loading the batch…</p>
      </section>
    );

  const play = (from: number, to: number) => {
    playing.current?.stop();
    const src = audioContext().createBufferSource();
    src.buffer = take.buffer;
    src.connect(audioContext().destination);
    src.start(0, from, Math.max(0, to - from));
    playing.current = src;
  };
  const move = (i: number, edge: 'start' | 'end', t: number) =>
    setWords(
      pushCuts(
        words,
        i,
        edge,
        Math.round(t * 100) / 100,
        length,
        // A word marked right keeps its cut (decision 317).
        (k) => verdicts[words[k]!.formId] === 'ok',
      ),
    );
  const atPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(length, ((e.clientX - box.left) / box.width) * length));
  };
  /** The cut nearest a tap, of any word still cut from this take. */
  const nearest = (t: number) => {
    let best: { i: number; edge: 'start' | 'end'; d: number } | null = null;
    words.forEach((x, i) => {
      // The word being edited, as the waveform sits in it (decision 317); its neighbours'
      // edges move with its own.
      if (!x.fromTake || i !== selected) return;
      for (const edge of ['start', 'end'] as const) {
        const d = Math.abs(x[edge] - t);
        if (!best || d < best.d) best = { i, edge, d };
      }
    });
    return best as { i: number; edge: 'start' | 'end'; d: number } | null;
  };

  const changed = (i: number) =>
    words[i]!.start !== saved[i]?.start || words[i]!.end !== saved[i]?.end;
  const cuts = words.filter((x, i) => x.fromTake && changed(i)).length;
  const marks = Object.keys(verdicts).length;

  const save = async () => {
    setBusy(true);
    setNote('');
    const next = [...words];
    let done = 0;
    let queued = 0;
    try {
      for (let i = 0; i < next.length; i++) {
        const x = next[i]!;
        if (!x.fromTake) continue;
        // A word to re-record isn't worth cutting first.
        if (changed(i) && verdicts[x.formId] !== 'rerecord' && mine) {
          const file = wav(cutOut(take.samples, take.rate, x.start, x.end, null), take.rate);
          await saveMyWordCut(takePath, x, file);
          done++;
        } else if (changed(i) && verdicts[x.formId] !== 'rerecord') {
          const file = wav(cutOut(take.samples, take.rate, x.start, x.end, null), take.rate);
          const url = await saveBatchCut(x, takePath, file);
          next[i] = { ...x, audioPath: url };
          setAudioCheck(x.formId, null);
          clearRerecordRequest(x.formId);
          await withdrawRerecord(x.formId).catch(() => false);
          done++;
        }
        const v = verdicts[x.formId];
        if (v === 'ok') setAudioCheck(x.formId, 'ok');
        if (v === 'rerecord' && mine) {
          // An own word marked wrong is said again with the next words recorded.
          setAudioCheck(x.formId, 'wrong');
          queued++;
        } else if (v === 'rerecord') {
          setAudioCheck(x.formId, 'wrong');
          await queueRerecord(x.formId);
          clearRerecordRequest(x.formId);
          queued++;
        }
      }
      setWords(next);
      setSaved(next);
      setVerdicts({});
      setNote(
        mine
          ? `Saved: ${done} ${done === 1 ? 'cut' : 'cuts'}, ${marks - queued} marked right, ${queued} to record again with your next words.`
          : `Saved: ${done} ${done === 1 ? 'cut' : 'cuts'}, ${marks - queued} marked right, ${queued} queued for re-recording.` +
              (done ? ' Cut recordings become MP3 within the hour.' : ''),
      );
      onSaved();
    } catch (e) {
      setWords(next);
      setNote(`Couldn’t save everything: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel audio-editor" aria-label="Batch">
      <p className="body-bold">The whole batch</p>
      <p className="body-small">
        The recording these {words.length} words were cut from, shown above the word you edit. Tap
        or drag to move the nearest cut; the next word’s edge moves with it, so one cut fixes both,
        but a word marked right keeps its cut. Then mark each word right or to re-record, and save
        once.
      </p>
      <div className="admin-actions">
        <button type="button" className="btn btn-missed btn-small" onClick={() => play(0, length)}>
          Play the batch
        </button>
      </div>
      <ul className="batch-words" aria-label="Words in the batch">
        {words.map((x, i) => (
          <li
            key={x.formId}
            className={cx(
              'batch-word',
              i === selected && 'batch-word-on',
              !x.fromTake && 'is-gone',
            )}
          >
            <button
              type="button"
              className="kn-reset-btn batch-word-name"
              aria-pressed={i === selected}
              disabled={!x.fromTake}
              onClick={() => {
                setSelected(i);
                play(x.start, x.end);
              }}
            >
              <span lang="rw" className="body-bold">
                {x.text}
              </span>{' '}
              <span className="body-small">{x.en}</span>
              {changed(i) ? <span className="caption"> · cut moved</span> : null}
            </button>
            {!x.fromTake ? (
              <p className="caption">Re-recorded or recorded again since: not from this batch.</p>
            ) : (
              <>
                {i === selected ? (
                  <>
                    {/* The waveform right above the word being edited (decision 317). */}
                    <canvas
                      ref={canvas}
                      className="audio-wave"
                      width={800}
                      height={96}
                      aria-label={`Batch waveform: tap or drag to move the nearest cut of ${x.text}`}
                      onPointerDown={(e) => {
                        const n = nearest(atPointer(e));
                        if (!n) return;
                        dragging.current = { i: n.i, edge: n.edge };
                        e.currentTarget.setPointerCapture(e.pointerId);
                        move(n.i, n.edge, atPointer(e));
                      }}
                      onPointerMove={(e) => {
                        const d = dragging.current;
                        if (d) move(d.i, d.edge, atPointer(e));
                      }}
                      onPointerUp={() => {
                        dragging.current = null;
                      }}
                    />
                    {(['start', 'end'] as const).map((edge) => (
                      <div key={edge} className="audio-nudge body-small">
                        <span>
                          {edge === 'start' ? 'Start' : 'End'} {secs(x[edge])}
                        </span>
                        <button
                          type="button"
                          className="btn btn-missed btn-small"
                          aria-label={`${x.text} ${edge}: 0.05 s earlier`}
                          onClick={() => move(i, edge, x[edge] - 0.05)}
                        >
                          ◀ 0.05 s
                        </button>
                        <button
                          type="button"
                          className="btn btn-missed btn-small"
                          aria-label={`${x.text} ${edge}: 0.05 s later`}
                          onClick={() => move(i, edge, x[edge] + 0.05)}
                        >
                          0.05 s ▶
                        </button>
                      </div>
                    ))}
                  </>
                ) : null}
                <div className="mywords-tags" role="group" aria-label={`${x.text}: mark`}>
                  <button
                    type="button"
                    className="btn btn-missed btn-small"
                    onClick={() => {
                      setSelected(i);
                      play(x.start, x.end);
                    }}
                  >
                    Play
                  </button>
                  {(
                    [
                      ['ok', '✓ Right'],
                      ['rerecord', '✗ Re-record'],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      className={cx('mywords-tag', verdicts[x.formId] === v && 'mywords-tag-on')}
                      aria-pressed={verdicts[x.formId] === v}
                      aria-label={`${x.text}: ${label}`}
                      onClick={() => {
                        const next = { ...verdicts };
                        if (next[x.formId] === v) delete next[x.formId];
                        else next[x.formId] = v;
                        setVerdicts(next);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="admin-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || (cuts === 0 && marks === 0)}
          onClick={() => void save()}
        >
          {busy
            ? 'Saving…'
            : `Save ${cuts} ${cuts === 1 ? 'cut' : 'cuts'} and ${marks} ${marks === 1 ? 'mark' : 'marks'}`}
        </button>
        <button
          type="button"
          className="btn btn-missed"
          onClick={() =>
            setVerdicts(
              Object.fromEntries(
                words
                  .filter((x) => x.fromTake)
                  .map((x) => [x.formId, verdicts[x.formId] ?? ('ok' as const)]),
              ),
            )
          }
        >
          Mark the rest right
        </button>
        <button type="button" className="btn btn-missed" onClick={onClose}>
          Close
        </button>
      </div>
      {note ? (
        <p className="body-small" role="status">
          {note}
        </p>
      ) : null}
    </section>
  );
}
