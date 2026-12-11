// Word Building (decision 255): split a word into its pieces, or say it is one piece; join
// pieces into a word and see the sound change that applied. Ten questions a session.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import { loadBuilding } from '../data/building';
import {
  buildSession,
  cutsOf,
  letterChanges,
  rightCuts,
  rightJoin,
  type BuildQuestion,
  type JoinQuestion,
  type SplitQuestion,
} from '../engine/building';
import { createAppRng } from '../engine/random';
import { DrillStart, RepeatsDue } from './DrillParts';
import { answerRun, startRun, type RepeatRun } from './repeatSession';

interface BuildAnswer {
  question: BuildQuestion;
  right: boolean;
}

type Phase =
  | { type: 'start' }
  | { type: 'question'; run: RepeatRun<BuildQuestion, BuildAnswer> }
  | { type: 'done'; total: number; right: number };

export function WordBuilding() {
  const navigate = useNavigate();
  const rng = useMemo(() => createAppRng(), []);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadBuilding>> | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: 'start' });

  useEffect(() => {
    let alive = true;
    void loadBuilding().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);

  const start = () => {
    if (data)
      setPhase({
        type: 'question',
        run: startRun('word_building', buildSession(data.splits, data.joins, rng)),
      });
  };

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Word Building" onBack={() => navigate('/')} backLabel="Back to Home" />
      {data === null ? null : phase.type === 'start' ? (
        <DrillStart title="Take words apart, put them together" onStart={start}>
          <RepeatsDue drill="word_building" />
          <p className="body">
            Split a word into its pieces, a prefix, a stem and an ending, or say it’s one piece;
            each piece then says what it means. Or join pieces into a word: n + ra + kin + a is
            ndakina, since the pieces change sound where they meet.
          </p>
        </DrillStart>
      ) : phase.type === 'question' ? (
        <QuestionView
          key={phase.run.answers.length}
          q={phase.run.questions[phase.run.answers.length]!}
          at={phase.run.answers.length}
          total={phase.run.questions.length}
          again={phase.run.answers.length >= phase.run.firstPass}
          onNext={(right) => {
            const q = phase.run.questions[phase.run.answers.length]!;
            const r = answerRun('word_building', phase.run, { question: q, right });
            setPhase(
              'done' in r
                ? {
                    type: 'done',
                    total: r.done.length,
                    right: r.done.filter((a) => a.right).length,
                  }
                : { ...phase, run: r.run },
            );
          }}
        />
      ) : (
        <section className="learn-done" aria-labelledby="build-done">
          <h2 id="build-done" className="h2-bold">
            Word Building done
          </h2>
          <p className="body">
            {phase.right} of {phase.total} right the first time.
          </p>
          <div className="round-actions">
            <button type="button" className="btn btn-primary" onClick={start}>
              Another session
            </button>
            <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
              Done for now
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

function QuestionView({
  q,
  at,
  total,
  again = false,
  onNext,
}: {
  q: BuildQuestion;
  at: number;
  total: number;
  /** Asked again after a miss (learner feedback of 10 December). */
  again?: boolean;
  onNext: (right: boolean) => void;
}) {
  const [result, setResult] = useState<boolean | null>(null);
  return (
    <>
      <SessionHeader
        level={`${again ? 'Again · ' : ''}Question ${at + 1} of ${total}`}
        meta={q.kind === 'split' ? 'Split' : 'Join'}
        progress={at / total}
      />
      {q.kind === 'split' ? (
        <SplitView q={q} result={result} onCheck={setResult} />
      ) : (
        <JoinView q={q} result={result} onCheck={setResult} />
      )}
      {result !== null ? (
        <>
          <p
            className={cx('body-bold build-verdict', result ? 'is-right' : 'is-wrong')}
            role="status"
          >
            {result ? '✓ Right.' : '✗ Not quite.'}
          </p>
          <Explanation q={q} />
          <div className="learn-actions">
            <button
              type="button"
              className="btn btn-primary"
              autoFocus
              onClick={() => onNext(result)}
            >
              {at + 1 < total ? 'Next' : 'Finish'}
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}

/** The word's letters with a gap between each pair: tap a gap to cut there. */
function SplitView({
  q,
  result,
  onCheck,
}: {
  q: SplitQuestion;
  result: boolean | null;
  onCheck: (right: boolean) => void;
}) {
  const [cuts, setCuts] = useState<number[]>([]);
  const letters = [...q.word];
  const answer = cutsOf(q);
  const shown = result === null ? cuts : answer;
  return (
    <section className="build-question" aria-label="Split the word">
      <p className="body-bold">
        Split <span lang="rw">{q.word}</span> ({q.en}) into its pieces, or say it’s one piece.
      </p>
      <p className="build-letters" lang="rw">
        {letters.map((ch, i) => (
          <span key={i} className="build-letter-wrap">
            {i > 0 ? (
              <button
                type="button"
                className={cx('kn-reset-btn build-gap', shown.includes(i) && 'is-cut')}
                aria-label={`Cut before letter ${i + 1}, ${ch}`}
                aria-pressed={shown.includes(i)}
                disabled={result !== null}
                onClick={() =>
                  setCuts(cuts.includes(i) ? cuts.filter((c) => c !== i) : [...cuts, i])
                }
              >
                {shown.includes(i) ? '|' : ''}
              </button>
            ) : null}
            <span className="build-letter">{ch}</span>
          </span>
        ))}
      </p>
      {result === null ? (
        <div className="round-actions">
          <button
            type="button"
            className="btn btn-missed"
            onClick={() => onCheck(rightCuts(q, []))}
          >
            One piece
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={cuts.length === 0}
            onClick={() => onCheck(rightCuts(q, cuts))}
          >
            Check
          </button>
        </div>
      ) : null}
    </section>
  );
}

function JoinView({
  q,
  result,
  onCheck,
}: {
  q: JoinQuestion;
  result: boolean | null;
  onCheck: (right: boolean) => void;
}) {
  const [typed, setTyped] = useState('');
  return (
    <section className="build-question" aria-label="Join the pieces">
      <p className="body-bold">Join the pieces into one word ({q.en}).</p>
      <p className="build-pieces" lang="rw">
        {q.pieces.map((p, i) => (
          <span key={i}>
            {i > 0 ? <span aria-hidden="true"> + </span> : null}
            <span className="verb-piece" title={p.meaning}>
              {p.text}
            </span>
          </span>
        ))}
      </p>
      <form
        className="build-join"
        onSubmit={(e) => {
          e.preventDefault();
          if (result === null && typed.trim()) onCheck(rightJoin(q, typed));
        }}
      >
        <input
          className="field-input body"
          lang="rw"
          aria-label="The joined word"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus
          value={typed}
          readOnly={result !== null}
          onChange={(e) => setTyped(e.target.value)}
        />
        {result === null ? (
          <button type="submit" className="btn btn-primary" disabled={!typed.trim()}>
            Check
          </button>
        ) : null}
      </form>
    </section>
  );
}

function Explanation({ q }: { q: BuildQuestion }) {
  const changes =
    q.kind === 'join'
      ? letterChanges(
          q.pieces.map((p) => p.text),
          q.word,
        )
      : [];
  return (
    <div className="build-explain body-small">
      <p className="body-bold" lang="rw">
        {q.pieces.map((p) => p.text).join(' + ')} = {q.word}
      </p>
      <ul>
        {q.pieces.map((p, i) => (
          <li key={i}>
            <span lang="rw" className="body-small-bold">
              {p.text}
            </span>
            : {p.meaning}
          </li>
        ))}
      </ul>
      {q.kind === 'join' ? (
        changes.length === 0 ? (
          <p>The pieces join as they are.</p>
        ) : (
          changes.map((c) => <p key={c}>{c}</p>)
        )
      ) : null}
    </div>
  );
}
