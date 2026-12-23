// Debug mode: fix broken recordings (decision 228; learner feedback of 30 November). Lists the
// course's recordings with what the learner said about each (✓ right, ✗ wrong, or not checked),
// and opens one in an editor: its waveform, a start and an end to drag, play, and save the cut;
// a piece can be taken out of the middle too (decision 292).

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import {
  decideAudioRequest,
  errorText,
  isAdmin,
  listAudioRequests,
  queueRerecord,
  runRerecords,
  withdrawRerecord,
  type AudioRequestView,
} from '../data/admin';
import { wrongMarkTimes } from '../data/audioChecksSync';
import {
  audioCheckOf,
  audioChecksVersion,
  clearRerecordRequest,
  markedAtOf,
  onAudioChecks,
  setAudioCheck,
} from '../data/audioChecks';
import { BatchEditor } from './BatchEditor';
import { isMineBatch, listMyWordBatches, loadMyWordBatch } from '../data/myWordTakes';
import {
  listBatches,
  listRecordings,
  type BatchSummary,
  loadCutSources,
  loadEditHistory,
  type CutFrom,
  type CutSources,
  restoreOriginal,
  saveCut,
  type EditHistory,
  type Gap,
  type Recording,
} from '../data/audioEdits';
import { cutOut, peaks, soundBounds, wav } from '../engine/trim';
import { suggestCut } from '../engine/suggestCut';
import { audioContext, decodeJoined, type Decoded } from './audioDecode';
import { useDebugMode } from './useDebugMode';

type Filter = 'wrong' | 'ok' | 'unchecked' | 'numbers' | 'all';
const FILTERS: [Filter, string][] = [
  ['wrong', 'Marked wrong'],
  ['ok', 'Marked right'],
  ['unchecked', 'Not checked'],
  ['numbers', 'Numbers'],
  ['all', 'All'],
];
/** Rows shown at once; a search narrows the rest. */
const SHOWN = 50;

type Row = Recording & { request: AudioRequestView | null };

/**
 * The marks are the words' and phrases'; the number drills' recordings are listed apart. Marked
 * wrong also holds the re-record requests waiting for an admin (decision 319): one list, where
 * Admin had a second.
 */
const matches = (r: Row, f: Filter) =>
  f === 'all' ||
  (f === 'numbers'
    ? r.table === 'number_phrases'
    : r.table === 'item_forms' &&
      (f === 'unchecked'
        ? r.mark === null && !r.request
        : f === 'wrong'
          ? r.mark === 'wrong' || r.request !== null
          : r.mark === f));

export function AudioEditor() {
  const navigate = useNavigate();
  const debug = useDebugMode();
  const [list, setList] = useState<Recording[] | null>(null);
  const [filter, setFilter] = useState<Filter>('wrong');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Recording | null>(null);
  const [admin, setAdmin] = useState(false);
  const [reload, setReload] = useState(0);
  // ?form= opens that recording: Cut it first, in Admin's Re-recording (decision 286).
  const [params] = useSearchParams();
  const wanted = params.get('form');
  /** A batch open in the batch editor (decision 306), by its take. */
  const [batch, setBatch] = useState<string | null>(params.get('take'));
  const [batches, setBatches] = useState<BatchSummary[] | null>(null);
  const [showBatches, setShowBatches] = useState(false);
  /** Your own words' batches' words, which aren't course recordings. */
  const [mineTexts, setMineTexts] = useState<Record<string, string[]>>({});
  useEffect(() => {
    if (!batches) return;
    let alive = true;
    void Promise.all(
      batches
        .filter((b) => isMineBatch(b.takePath))
        .map((b) =>
          loadMyWordBatch(b.takePath).then(({ url, words }) => {
            URL.revokeObjectURL(url);
            return [b.takePath, words.map((w) => w.text)] as const;
          }),
        ),
    ).then((pairs) => alive && setMineTexts(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [batches]);
  /** Re-record requests waiting, and when this learner's wrong marks reached the server. */
  const [requests, setRequests] = useState<AudioRequestView[]>([]);
  const [serverTimes, setServerTimes] = useState<Record<string, number>>({});
  const [rowError, setRowError] = useState('');
  useEffect(() => {
    let alive = true;
    void wrongMarkTimes()
      .then((t) => alive && setServerTimes(t))
      .catch(() => undefined);
    if (admin)
      void listAudioRequests()
        .then((r) => alive && setRequests(r))
        .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [admin, reload]);
  useEffect(() => {
    if (!showBatches || !admin) return;
    let alive = true;
    // The course's batches and, kept on this device, those of your own words (decision 322).
    void Promise.all([listBatches().catch(() => []), listMyWordBatches().catch(() => [])]).then(
      ([course, mine]) =>
        alive &&
        setBatches([...course, ...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    );
    return () => {
      alive = false;
    };
  }, [showBatches, admin, reload]);

  useEffect(() => {
    let alive = true;
    void listRecordings().then((l) => {
      if (!alive) return;
      setList(l);
      if (wanted) setOpen((o) => o ?? l.find((r) => r.formId === wanted) ?? null);
    });
    void isAdmin().then((a) => alive && setAdmin(a));
    return () => {
      alive = false;
    };
  }, [reload, wanted]);

  // Marks change while the page is open (the editor clears one after a save).
  const version = useSyncExternalStore(onAudioChecks, audioChecksVersion);
  const rows = useMemo<Row[]>(
    () =>
      (list ?? []).map((r) => ({
        ...r,
        mark: audioCheckOf(r.formId),
        request: requests.find((q) => q.form_id === r.formId) ?? null,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, version, requests],
  );
  /** When a row was marked wrong or asked for again, newest first (decision 319). */
  const markedWhen = (r: Row) =>
    Math.max(
      markedAtOf(r.formId) ?? 0,
      serverTimes[r.formId] ?? 0,
      r.request ? Date.parse(r.request.created_at) : 0,
    );
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      matches(r, filter) &&
      (!q || r.text.toLowerCase().includes(q) || r.en.toLowerCase().includes(q)),
  );
  const shown =
    filter === 'wrong' ? [...filtered].sort((a, b) => markedWhen(b) - markedWhen(a)) : filtered;
  const decide = async (r: Row, approve: boolean) => {
    setRowError('');
    try {
      await decideAudioRequest(r.request!.id, approve);
      if (approve) {
        setAudioCheck(r.formId, 'wrong');
        await runRerecords(false);
      } else setAudioCheck(r.formId, 'ok');
      setReload((n) => n + 1);
    } catch (e) {
      setRowError(errorText(e));
    }
  };

  return (
    <main className="screen screen-learn">
      <AppBar title="Recordings" onBack={() => navigate('/profile')} backLabel="Back to Profile" />
      {!debug && !admin ? (
        <p className="body">Turn on debug mode in Profile, Settings, to see this list.</p>
      ) : (
        <section className="stack audio-list">
          <p className="body-small">
            The course’s recordings, by what you said about them on this device, and the number
            drills’ recordings: cut one where it should start and end.{' '}
            {admin ? '' : 'Saving a cut needs an admin account.'}
          </p>
          {batch && admin ? (
            <BatchEditor
              key={batch}
              takePath={batch}
              onClose={() => setBatch(null)}
              onSaved={() => setReload((n) => n + 1)}
            />
          ) : open ? (
            <ClipEditor
              key={open.formId}
              rec={open}
              admin={admin}
              onClose={() => setOpen(null)}
              onSaved={() => setReload((n) => n + 1)}
              onBatch={(take) => {
                setOpen(null);
                setBatch(take);
              }}
            />
          ) : null}
          {admin ? (
            <button
              type="button"
              className="btn btn-missed"
              aria-pressed={showBatches}
              onClick={() => setShowBatches(!showBatches)}
            >
              {showBatches ? 'Hide batches' : 'Review whole batches'}
            </button>
          ) : null}
          {showBatches && admin ? (
            batches === null ? (
              <p className="body-small">Loading the batches…</p>
            ) : batches.length === 0 ? (
              <p className="body-small">No batches with a saved take.</p>
            ) : (
              <ul className="audio-rows" aria-label="Batches">
                {batches.map((b) => {
                  const texts = isMineBatch(b.takePath)
                    ? (mineTexts[b.takePath] ?? [])
                    : b.formIds.map((id) => rows.find((r) => r.formId === id)?.text ?? '');
                  const wrong = b.formIds.filter((id) => audioCheckOf(id) === 'wrong').length;
                  const right = b.formIds.filter((id) => audioCheckOf(id) === 'ok').length;
                  // Highlighted while a word still from this take has no mark: one marked
                  // wrong is queued, one re-recorded since isn't in it now (decision 320).
                  const todo = b.live.filter((id) => audioCheckOf(id) === null).length;
                  return (
                    <li
                      key={b.takePath}
                      className={cx('audio-row', todo > 0 && 'audio-batch-todo')}
                      aria-label={`Batch of ${b.createdAt.slice(0, 10)}${todo ? `, ${todo} to review` : ', reviewed'}`}
                    >
                      <span className="audio-row-text body-small">
                        <span className="body-bold">{b.createdAt.slice(0, 10)}</span>{' '}
                        {isMineBatch(b.takePath) ? (
                          <span className="body-small-bold">Your words: </span>
                        ) : null}
                        <span lang="rw">{texts.filter(Boolean).slice(0, 4).join(', ')}…</span> (
                        {b.formIds.length} words{wrong ? `, ${wrong} ✗` : ''}
                        {right ? `, ${right} ✓` : ''})
                        {todo > 0 ? (
                          <span className="audio-batch-flag body-small-bold">
                            {' '}
                            {todo} to review
                          </span>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        className="btn btn-missed btn-small"
                        onClick={() => {
                          setBatch(b.takePath);
                          window.scrollTo(0, 0);
                        }}
                      >
                        Review
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}
          <div className="mywords-tags" role="group" aria-label="Show">
            {FILTERS.map(([f, label]) => (
              <button
                key={f}
                type="button"
                className={cx('mywords-tag', filter === f && 'mywords-tag-on')}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {label} ({rows.filter((r) => matches(r, f)).length})
              </button>
            ))}
          </div>
          <input
            className="field-input body"
            type="search"
            aria-label="Search recordings"
            placeholder="Search a word or its meaning"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {rowError ? (
            <p className="form-error" role="alert">
              {rowError}
            </p>
          ) : null}
          {list === null ? null : shown.length === 0 ? (
            <p className="body-small">None here.</p>
          ) : (
            <ul className="audio-rows" aria-label="Recordings">
              {shown.slice(0, SHOWN).map((r) => (
                <li key={r.formId} className="audio-row">
                  <span className={cx('audio-mark', r.mark && `audio-mark-${r.mark}`)}>
                    {r.mark === 'ok' ? '✓' : r.mark === 'wrong' ? '✗' : '·'}
                  </span>
                  <span className="audio-row-text">
                    <span lang="rw" className="body-bold">
                      {r.text}
                    </span>
                    <span className="body-small"> {r.en}</span>
                    {r.request?.note ? (
                      <span className="body-small walk-rule-meta"> · “{r.request.note}”</span>
                    ) : null}
                    {r.request ? (
                      <span className="audio-row-actions">
                        <button
                          type="button"
                          className="report-link body-small"
                          aria-label={`Re-record ${r.text}`}
                          onClick={() => void decide(r, true)}
                        >
                          Re-record
                        </button>{' '}
                        <button
                          type="button"
                          className="report-link body-small"
                          aria-label={`${r.text} is fine`}
                          onClick={() => void decide(r, false)}
                        >
                          It’s fine
                        </button>
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className="report-link body-small"
                    aria-label={`Edit ${r.text}`}
                    onClick={() => {
                      setOpen(r);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
          {shown.length > SHOWN ? (
            <p className="body-small">
              {SHOWN} of {shown.length} shown; search to find the others.
            </p>
          ) : null}
        </section>
      )}
    </main>
  );
}

const secs = (s: number) => `${s.toFixed(2)} s`;
/** The marks on the waveform: the cut's start and end, and the piece taken out (decision 292). */
type Mark = 'start' | 'end' | 'gapStart' | 'gapEnd';

/** Width of the waveform, in drawn bars. */
const BARS = 300;

function ClipEditor({
  rec,
  admin,
  onClose,
  onSaved,
  onBatch,
}: {
  rec: Recording;
  admin: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Opens the batch this clip was cut from, to review all its words (decision 306). */
  onBatch: (takePath: string) => void;
}) {
  const [clip, setClip] = useState<(Decoded & { starts?: number[] }) | null>(null);
  const [error, setError] = useState('');
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  /** A piece to take out of the middle (decision 292); it counts only while inside the cut. */
  const [gap, setGap] = useState<Gap | null>(null);
  const [busy, setBusy] = useState(false);
  /** The recording the form has now, which changes with each save. */
  const [current, setCurrent] = useState(rec.audioPath);
  /** The original it was cut from, and the part kept (decision 235). */
  const [history, setHistory] = useState<EditHistory | null>(null);
  /** What else it can be cut from (decision 247), and what it is cut from now. */
  const [sources, setSources] = useState<CutSources | null>(null);
  const [from, setFrom] = useState<{ cutFrom: CutFrom; paths: string[] }>({
    cutFrom: 'clip',
    paths: [],
  });
  const [note, setNote] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<Mark | null>(null);
  const playing = useRef<AudioBufferSourceNode[]>([]);

  useEffect(() => {
    let alive = true;
    // Always the original: a cut is made from it again, so nothing cut off is lost.
    loadEditHistory({ formId: rec.formId, audioPath: rec.audioPath })
      .then(async (h) => {
        // A cut made from the clip's neighbours or its take opens on them again.
        const paths = h.cutFrom !== 'clip' && h.cutPaths?.length ? h.cutPaths : [h.original];
        const d = await decodeJoined(paths);
        if (!alive) return;
        setHistory(h);
        setFrom({ cutFrom: paths.length > 1 || h.cutFrom === 'take' ? h.cutFrom : 'clip', paths });
        setClip(d);
        setStart(h.cut?.start ?? 0);
        setEnd(h.cut?.end ?? d.samples.length / d.rate);
        setGap(h.cut ? h.gap : null);
        const s = await loadCutSources(h.original).catch(() => null);
        if (alive) setSources(s);
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
      for (const p of playing.current) p.stop();
    };
  }, [rec.formId, rec.audioPath]);

  const length = clip ? clip.samples.length / clip.rate : 0;
  const piece = gap && gap.start > start && gap.end < end && gap.end > gap.start ? gap : null;
  const kept = end - start - (piece ? piece.end - piece.start : 0);
  const bars = useMemo(() => (clip ? peaks(clip.samples, BARS) : []), [clip]);

  // The waveform, with what is cut away dimmed.
  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g || !clip) return;
    const w = el.width;
    const h = el.height;
    const style = getComputedStyle(el);
    const ink = style.getPropertyValue('--ink').trim() || '#003659';
    const dim = style.getPropertyValue('--line').trim() || '#ccc';
    g.clearRect(0, 0, w, h);
    const bw = w / bars.length;
    bars.forEach((p, i) => {
      const t = ((i + 0.5) / bars.length) * length;
      const out = piece && t > piece.start && t < piece.end;
      g.fillStyle = t >= start && t <= end && !out ? ink : dim;
      const bh = Math.max(1, p * (h - 4));
      g.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.5), bh);
    });
    // Where joined clips meet (decision 247).
    g.fillStyle = dim;
    for (const at of clip.starts?.slice(1) ?? []) g.fillRect((at / length) * w, 0, 1, h);
    g.fillStyle = '#d33';
    for (const at of [start, end]) g.fillRect((at / length) * w - 1, 0, 2, h);
    g.fillStyle = '#e08a00';
    for (const at of piece ? [piece.start, piece.end] : [])
      g.fillRect((at / length) * w - 1, 0, 2, h);
  }, [bars, clip, start, end, piece, length]);

  /** Plays the parts one after the other, as the saved recording will sound. */
  const play = (parts: [number, number][]) => {
    if (!clip) return;
    for (const p of playing.current) p.stop();
    const ctx = audioContext();
    let at = ctx.currentTime;
    playing.current = parts.map(([from, to]) => {
      const src = ctx.createBufferSource();
      src.buffer = clip.buffer;
      src.connect(ctx.destination);
      const span = Math.max(0, to - from);
      src.start(at, from, span);
      at += span;
      return src;
    });
  };
  const keptParts = (): [number, number][] =>
    piece
      ? [
          [start, piece.start],
          [piece.end, end],
        ]
      : [[start, end]];

  /** A tap or drag on the waveform moves the nearer cut. */
  const atPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(length, ((e.clientX - box.left) / box.width) * length));
  };
  const moveTo = (which: Mark, t: number) => {
    if (which === 'start') setStart(Math.min(t, end - 0.05));
    else if (which === 'end') setEnd(Math.max(t, start + 0.05));
    else if (gap && which === 'gapStart') setGap({ ...gap, start: Math.min(t, gap.end - 0.02) });
    else if (gap) setGap({ ...gap, end: Math.max(t, gap.start + 0.02) });
  };
  /** A mark's time, with buttons moving it 0.05 s earlier or later (decision 304). */
  const nudge = (label: string, which: Mark, at: number) => (
    <div className="audio-nudge body-small">
      <span>
        {label} {secs(at)}
      </span>
      <button
        type="button"
        className="btn btn-missed btn-small"
        aria-label={`${label}: 0.05 s earlier`}
        onClick={() => moveTo(which, Math.max(0, Math.round((at - 0.05) * 100) / 100))}
      >
        ◀ 0.05 s
      </button>
      <button
        type="button"
        className="btn btn-missed btn-small"
        aria-label={`${label}: 0.05 s later`}
        onClick={() => moveTo(which, Math.min(length, Math.round((at + 0.05) * 100) / 100))}
      >
        0.05 s ▶
      </button>
    </div>
  );
  /** The mark nearest a tap: the cut's ends, and the piece's while there is one. */
  const nearest = (t: number): Mark => {
    const marks: [Mark, number][] = [
      ['start', start],
      ['end', end],
    ];
    if (gap) marks.push(['gapStart', gap.start], ['gapEnd', gap.end]);
    return marks.reduce((a, b) => (Math.abs(b[1] - t) < Math.abs(a[1] - t) ? b : a))[0];
  };

  const save = async () => {
    if (!clip) return;
    setBusy(true);
    setNote('');
    try {
      const file = wav(cutOut(clip.samples, clip.rate, start, end, piece), clip.rate);
      const original = history?.original ?? current;
      const cutPaths = from.cutFrom === 'clip' ? null : from.paths;
      const url = await saveCut(
        { ...rec, audioPath: current },
        original,
        { start, end },
        file,
        {
          cutFrom: from.cutFrom,
          cutPaths,
        },
        piece,
      );
      setCurrent(url);
      setHistory({ original, cut: { start, end }, gap: piece, cutFrom: from.cutFrom, cutPaths });
      // The cut is a new recording: it needs hearing again.
      setAudioCheck(rec.formId, null);
      // The cut fixed it: its re-record request leaves the list (decision 286).
      clearRerecordRequest(rec.formId);
      const withdrawn =
        rec.table === 'item_forms' ? await withdrawRerecord(rec.formId).catch(() => false) : false;
      setNote(
        'Saved. Every device gets the cut recording; it becomes MP3 within the hour.' +
          (withdrawn ? ' Its re-record request is withdrawn.' : ''),
      );
      onSaved();
    } catch (e) {
      setNote(`Couldn’t save: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  /**
   * Cuts from the clip alone, from it with the clips made just before and after it in its
   * batch, or from the batch's whole take (decision 247), with the clip itself marked.
   */
  const switchTo = async (cutFrom: CutFrom) => {
    if (!history) return;
    const original = history.original;
    const paths =
      cutFrom === 'take' && sources?.take
        ? [sources.take.path]
        : cutFrom === 'neighbours'
          ? [sources?.before, original, sources?.after].filter((p): p is string => !!p)
          : [original];
    setBusy(true);
    try {
      const d = await decodeJoined(paths);
      setClip(d);
      setFrom({ cutFrom, paths });
      setGap(null);
      let a: number;
      let b: number;
      if (cutFrom === 'take' && sources?.take) {
        a = sources.take.start;
        b = sources.take.end;
      } else {
        const i = paths.indexOf(original);
        a = d.starts[i] ?? 0;
        b = d.starts[i + 1] ?? d.samples.length / d.rate;
      }
      if (cutFrom === 'clip') {
        setStart(a);
        setEnd(b);
      } else {
        // From the take or the neighbours, the word's own speech, as far as it really goes
        // (decision 262): what was cut off is in there now.
        const c = suggestCut(d.samples, d.rate, a, b);
        setStart(c.start);
        setEnd(c.end);
        setNote(
          'A cut is suggested from where the word’s speech starts and ends: play it, then save.',
        );
      }
    } catch (e) {
      setNote(`Couldn’t load it: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  /** No cut fixes it: the paid voice makes it again (decision 286). */
  const rerecord = async () => {
    setBusy(true);
    try {
      const r = await queueRerecord(rec.formId);
      clearRerecordRequest(rec.formId);
      setNote(
        r.waiting !== undefined
          ? `Queued for re-recording (${r.waiting} of ${r.batch ?? 15} wait).`
          : `Re-recorded ${r.rerecorded ?? 0} clips with the queue.`,
      );
    } catch (e) {
      setNote(`Couldn’t queue it: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!history) return;
    setBusy(true);
    try {
      await restoreOriginal({ ...rec, audioPath: current }, history.original);
      setCurrent(history.original);
      setHistory({
        original: history.original,
        cut: null,
        gap: null,
        cutFrom: 'clip',
        cutPaths: null,
      });
      void switchTo('clip');
      setAudioCheck(rec.formId, null);
      setNote('The original recording is back, whole.');
      onSaved();
    } catch (e) {
      setNote(`Couldn’t put it back: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel audio-editor" aria-label={`Editing ${rec.text}`}>
      <p>
        <span lang="rw" className="body-bold">
          {rec.text}
        </span>
        <span className="body-small"> {rec.en}</span>
      </p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : !clip ? (
        <p className="body-small">Loading the recording…</p>
      ) : (
        <>
          {sources && (sources.take || sources.before || sources.after) ? (
            <div className="mywords-tags" role="group" aria-label="Cut from">
              {(
                [
                  ['clip', 'This clip', true],
                  ['neighbours', 'With the clips beside it', !!(sources.before || sources.after)],
                  ['take', 'The whole batch', !!sources.take],
                ] as const
              ).map(([key, label, ok]) =>
                ok ? (
                  <button
                    key={key}
                    type="button"
                    className={cx('mywords-tag', from.cutFrom === key && 'mywords-tag-on')}
                    aria-pressed={from.cutFrom === key}
                    disabled={busy}
                    onClick={() => void switchTo(key)}
                  >
                    {label}
                  </button>
                ) : null,
              )}
            </div>
          ) : null}
          {admin && sources?.take ? (
            <button
              type="button"
              className="btn btn-missed btn-small"
              onClick={() => onBatch(sources.take!.path)}
            >
              Review all words of this batch
            </button>
          ) : null}
          {from.cutFrom !== 'clip' ? (
            <p className="body-small">
              {from.cutFrom === 'take'
                ? 'The whole recording this word was cut from: move the cuts to take back what was cut off.'
                : 'This clip with the ones made just before and after it, joined (thin lines): a piece cut off this word may be at the end of one or the start of the other.'}
            </p>
          ) : null}
          <canvas
            ref={canvas}
            className="audio-wave"
            width={600}
            height={96}
            aria-label="Waveform: tap or drag to move the nearest mark"
            onPointerDown={(e) => {
              const t = atPointer(e);
              dragging.current = nearest(t);
              e.currentTarget.setPointerCapture(e.pointerId);
              moveTo(dragging.current, t);
            }}
            onPointerMove={(e) => {
              if (dragging.current) moveTo(dragging.current, atPointer(e));
            }}
            onPointerUp={() => {
              dragging.current = null;
            }}
          />
          {/* Moved by 0.05 s at a time; the waveform takes taps and drags (decision 304). */}
          {nudge('Start', 'start', start)}
          {nudge('End', 'end', end)}
          {gap ? (
            <>
              {nudge('Piece out from', 'gapStart', gap.start)}
              {nudge('Piece out to', 'gapEnd', gap.end)}
            </>
          ) : null}
          <p className="body-small">
            Keeps {secs(kept)} of {secs(length)}
            {history?.cut ? ' of the original recording, as cut before' : ''}
            {piece ? `, with ${secs(piece.end - piece.start)} cut out of the middle` : ''}
            {gap && !piece ? ' (the piece to cut out has to be inside the part kept)' : ''}.
          </p>
          <div className="admin-actions">
            <button type="button" className="btn btn-primary" onClick={() => play(keptParts())}>
              Play the cut
            </button>
            <button type="button" className="btn btn-missed" onClick={() => play([[0, length]])}>
              Play all
            </button>
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => {
                const b = soundBounds(clip.samples, clip.rate);
                setStart(b.start);
                setEnd(b.end);
              }}
            >
              Trim silence
            </button>
            <button
              type="button"
              className="btn btn-missed"
              onClick={() => {
                // Follows the word's speech from the cut there is now (decision 262).
                const c = suggestCut(clip.samples, clip.rate, start, end);
                setStart(c.start);
                setEnd(c.end);
              }}
            >
              Suggest a cut
            </button>
            <button
              type="button"
              className="btn btn-missed"
              aria-pressed={!!gap}
              onClick={() =>
                // The middle third of the part kept, to move onto the stray sound.
                setGap(
                  gap
                    ? null
                    : { start: start + (end - start) / 3, end: start + ((end - start) * 2) / 3 },
                )
              }
            >
              {gap ? 'Keep the middle' : 'Cut out a piece'}
            </button>
          </div>
          <div className="admin-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                !admin ||
                busy ||
                // Nothing to save: the whole original (Restore does that), or the cut it has.
                (start === 0 && end === length && !piece) ||
                (history?.cut?.start === start &&
                  history.cut.end === end &&
                  history.gap?.start === piece?.start &&
                  history.gap?.end === piece?.end)
              }
              onClick={() => void save()}
            >
              {busy ? 'Saving…' : 'Save the cut'}
            </button>
            {history && current !== history.original ? (
              <button
                type="button"
                className="btn btn-missed"
                disabled={busy}
                onClick={() => void restore()}
              >
                Restore the original
              </button>
            ) : null}
            {admin && rec.table === 'item_forms' ? (
              <button
                type="button"
                className="btn btn-missed"
                disabled={busy}
                onClick={() => void rerecord()}
              >
                Re-record instead
              </button>
            ) : null}
            <button type="button" className="btn btn-missed" onClick={onClose}>
              Close
            </button>
          </div>
          {note ? (
            <p className="body-small" role="status">
              {note}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
