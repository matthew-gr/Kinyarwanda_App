// Debug mode: where a story's one recording splits into its sentences (decision 233; learner
// feedback of 1 December). The waveform with a marker between each two sentences, to drag;
// each sentence to play; Find pauses moves the markers onto the pauses near them.

import { useEffect, useMemo, useRef, useState } from 'react';
import { errorText } from '../data/admin';
import type { StoryRow } from '../data/db';
import { saveStorySplits } from '../data/stories';
import { estimateSplits, findPauses, snapToPauses, span, storySplits } from '../engine/storySplit';
import { peaks } from '../engine/trim';
import { decode, playPart, stopPlaying, type Decoded } from './audioDecode';

const splitsOf = (s: StoryRow) =>
  storySplits(
    s.sentences.map((x) => x.rw),
    s.splits,
  );

/** Markers keep at least this far apart, as a share of the recording. */
const MIN_GAP = 0.005;
const BARS = 300;

export function StorySplit({
  story,
  audioPath,
  onClose,
}: {
  story: StoryRow;
  audioPath: string;
  onClose: (saved: StoryRow | null) => void;
}) {
  const [clip, setClip] = useState<Decoded | null>(null);
  const [error, setError] = useState('');
  const [splits, setSplits] = useState<number[]>(() => splitsOf(story));
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<number | null>(null);
  /** The split being moved; the waveform sits right above its sentence (decision 317). */
  const [current, setCurrent] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    decode(audioPath)
      .then((d) => alive && setClip(d))
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
      stopPlaying();
    };
  }, [audioPath]);

  const length = clip ? clip.samples.length / clip.rate : 0;
  const bars = useMemo(() => (clip ? peaks(clip.samples, BARS) : []), [clip]);

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g || !clip) return;
    const w = el.width;
    const h = el.height;
    const style = getComputedStyle(el);
    const ink = style.getPropertyValue('--ink').trim() || '#003659';
    g.clearRect(0, 0, w, h);
    const bw = w / bars.length;
    g.fillStyle = ink;
    bars.forEach((p, i) => {
      const bh = Math.max(1, p * (h - 18));
      g.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.5), bh);
    });
    g.font = '12px sans-serif';
    splits.forEach((s, i) => {
      g.fillStyle = current === null || i === current ? '#d33' : '#e08a00';
      g.fillRect(s * w - 1, 0, 2, h);
      g.fillText(String(i + 1), s * w + 3, 12);
    });
  }, [bars, clip, splits, current]);

  const shareAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
  };
  /** Moves marker `i`, kept between its neighbours. */
  const move = (i: number, share: number) =>
    setSplits((cur) => {
      const lo = (i === 0 ? 0 : cur[i - 1]!) + MIN_GAP;
      const hi = (i === cur.length - 1 ? 1 : cur[i + 1]!) - MIN_GAP;
      return cur.map((s, j) => (j === i ? Math.min(hi, Math.max(lo, share)) : s));
    });

  const save = async (next: number[] | null) => {
    setBusy(true);
    try {
      onClose(await saveStorySplits(story.id, next));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const wave = (
    <canvas
      ref={canvas}
      className="audio-wave"
      width={600}
      height={96}
      aria-label="Waveform: drag the nearest line"
      onPointerDown={(e) => {
        const at = shareAt(e);
        let near = 0;
        splits.forEach((s, i) => {
          if (Math.abs(s - at) < Math.abs(splits[near]! - at)) near = i;
        });
        dragging.current = near;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(near, at);
      }}
      onPointerMove={(e) => {
        if (dragging.current !== null) move(dragging.current, shareAt(e));
      }}
      onPointerUp={() => {
        // Then the waveform moves above that sentence: not while dragging, which it would end.
        if (dragging.current !== null) setCurrent(dragging.current);
        dragging.current = null;
      }}
    />
  );

  return (
    <section className="panel audio-editor" aria-label="Where the sentences split">
      <p className="body-small">
        A red line between each two sentences. Drag one, play a sentence to check it, or let Find
        pauses move each line to the pause nearest it.
      </p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : !clip ? (
        <p className="body-small">Loading the recording…</p>
      ) : (
        <>
          {current === null ? wave : null}
          <ol className="split-sentences body-small">
            {story.sentences.map((s, i) => {
              const [a, b] = span(splits, i);
              return (
                <li key={i}>
                  {/* Above the sentence whose split, after it, is being moved. */}
                  {current === i ? wave : null}
                  <button
                    type="button"
                    className="btn btn-missed btn-small"
                    aria-label={`Play sentence ${i + 1}`}
                    onClick={() => playPart(clip, a * length, b * length)}
                  >
                    ▶
                  </button>{' '}
                  <span lang="rw">{s.rw}</span>{' '}
                  <span className="walk-rule-meta">
                    {(a * length).toFixed(2)}–{(b * length).toFixed(2)} s
                  </span>
                  {i < splits.length ? (
                    // The split after this sentence, by a tenth of a second (learner
                    // feedback of 8 December, decision 263).
                    <span className="split-nudge">
                      <button
                        type="button"
                        className="btn btn-missed btn-small"
                        aria-label={`Move the split after sentence ${i + 1} 0.1 s earlier`}
                        onClick={() => {
                          setCurrent(i);
                          move(i, splits[i]! - 0.1 / length);
                        }}
                      >
                        ◀ 0.1 s
                      </button>
                      <button
                        type="button"
                        className="btn btn-missed btn-small"
                        aria-label={`Move the split after sentence ${i + 1} 0.1 s later`}
                        onClick={() => {
                          setCurrent(i);
                          move(i, splits[i]! + 0.1 / length);
                        }}
                      >
                        0.1 s ▶
                      </button>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div className="admin-actions">
            <button
              type="button"
              className="btn btn-missed"
              onClick={() =>
                setSplits((cur) => snapToPauses(cur, findPauses(clip.samples, clip.rate), length))
              }
            >
              Find pauses
            </button>
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => setSplits(estimateSplits(story.sentences.map((x) => x.rw)))}
            >
              By length
            </button>
          </div>
          <div className="admin-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void save(splits)}
            >
              Save the splits
            </button>
            <button type="button" className="btn btn-missed" onClick={() => onClose(null)}>
              Close
            </button>
          </div>
        </>
      )}
    </section>
  );
}
