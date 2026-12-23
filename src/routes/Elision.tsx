// Elision (decisions 221 and 294): when a vowel disappears and when it doesn't. Ten questions
// about the learner's own nouns: pick how it is written; after each, the rule in a line. The
// start screen explains the rules.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import { loadElisionNouns, OWNERS, PEOPLE } from '../data/elision';
import {
  buildElisionSession,
  MIN_NOUNS,
  RULES,
  type ElisionKind,
  type ElisionNoun,
  type ElisionQuestion,
} from '../engine/elision';
import { createAppRng } from '../engine/random';
import { DrillStart, RepeatsDue } from './DrillParts';
import { answerRun, endsRun, startRun, type RepeatRun } from './repeatSession';

interface Answer {
  question: ElisionQuestion;
  picked: string;
  right: boolean;
}

type Phase =
  | { type: 'start' }
  | { type: 'question'; run: RepeatRun<ElisionQuestion, Answer> }
  | { type: 'done'; answers: Answer[] };

export function Elision() {
  const navigate = useNavigate();
  const rng = useMemo(() => createAppRng(), []);
  const [nouns, setNouns] = useState<ElisionNoun[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: 'start' });

  useEffect(() => {
    let alive = true;
    void loadElisionNouns().then((n) => alive && setNouns(n));
    return () => {
      alive = false;
    };
  }, []);

  const start = () => {
    if (nouns)
      setPhase({
        type: 'question',
        run: startRun('elision', buildElisionSession(nouns, OWNERS, PEOPLE, rng)),
      });
  };

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Elision" onBack={() => navigate('/')} backLabel="Back to Home" />
      {nouns === null ? null : nouns.length < MIN_NOUNS ? (
        <section className="learn-done">
          <h2 className="h2-bold">Not open yet</h2>
          <p className="body">
            Elision asks about nouns you’ve learned. It opens once you’ve learned {MIN_NOUNS} nouns;{' '}
            {nouns.length} so far.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/learn/words')}
          >
            Go to Learn
          </button>
        </section>
      ) : phase.type === 'start' ? (
        <DrillStart title="When a vowel disappears" onStart={start}>
          <RepeatsDue drill="elision" />
          <p className="body">
            When two vowels meet, one often disappears: n’igitondo, mu gitondo. But not always: mu
            ishuri, Ndashaka amazi. Pick how each is written.
          </p>
          <Rules />
        </DrillStart>
      ) : phase.type === 'question' ? (
        <Question
          key={phase.run.answers.length}
          number={phase.run.answers.length + 1}
          total={phase.run.questions.length}
          ends={(right) => endsRun(phase.run, right)}
          again={phase.run.answers.length >= phase.run.firstPass}
          question={phase.run.questions[phase.run.answers.length]!}
          onDone={(a) => {
            const r = answerRun('elision', phase.run, a);
            setPhase('done' in r ? { type: 'done', answers: r.done } : { ...phase, run: r.run });
          }}
        />
      ) : (
        <section className="learn-done drill-results" role="status">
          <h2 className="h2-bold">Done</h2>
          <p className="body">
            {phase.answers.filter((a) => a.right).length} of {phase.answers.length} right.
          </p>
          {phase.answers.some((a) => !a.right) ? (
            <>
              <p className="body">To look at again:</p>
              <ul className="pair-compare body">
                {phase.answers
                  .filter((a) => !a.right)
                  .map((a) => (
                    <li key={a.question.answer}>
                      {a.question.en}:{' '}
                      <span lang="rw" className="body-bold">
                        {a.question.answer}
                      </span>
                    </li>
                  ))}
              </ul>
            </>
          ) : null}
          <button type="button" className="btn btn-primary" onClick={start}>
            Play again
          </button>
          <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
            Done for now
          </button>
        </section>
      )}
    </main>
  );
}

const KIND_NAMES: Record<ElisionKind, string> = {
  of: 'Of',
  and: 'And',
  like: 'Like',
  in: 'In, on',
  ni: 'Is',
  keep: 'Not a noun',
  verb: 'Verb',
};

/** The rules, with examples (learner feedback of 17 December, decision 294). */
export function Rules() {
  return (
    <details className="elision-rules">
      <summary className="body-bold">The rules: when a vowel disappears</summary>
      {RULES.map((r) => (
        <section key={r.kind} aria-label={r.title}>
          <h3 className="body-bold">{r.title}</h3>
          <p className="body-small">{r.text}</p>
          <ul className="body-small">
            {r.examples.map((e) => (
              <li key={e} lang="rw">
                {e}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="body-small meta-label">AI draft, not yet checked by a native speaker.</p>
    </details>
  );
}

function Question({
  number,
  total,
  ends,
  again = false,
  question: q,
  onDone,
}: {
  number: number;
  /** Asked again after a miss (learner feedback of 10 December). */
  again?: boolean;
  total: number;
  /** Whether this answer ends the run (decision 316). */
  ends?: (right: boolean) => boolean;
  question: ElisionQuestion;
  onDone: (a: Answer) => void;
}) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  return (
    <>
      <SessionHeader
        level={again ? `Again · ${number} of ${total}` : `${number} of ${total}`}
        meta={KIND_NAMES[q.kind]}
        progress={(number - 1) / total}
        progressLabel="Questions"
      />
      <section className="panel drill-card" aria-label="The question">
        <p className="meta-label">How do you write</p>
        <p className="drill-words recall-word">{q.en}</p>
      </section>
      <div className="recall-options chat-choices" role="group" aria-label="Choices">
        {q.options.map((o) => {
          const right = answer !== null && o === q.answer;
          const wrong = answer?.picked === o && !answer.right;
          return (
            <button
              key={o}
              type="button"
              lang="rw"
              className={cx(
                'kn-reset-btn recall-option',
                right && 'recall-option-right',
                wrong && 'recall-option-wrong',
              )}
              disabled={answer !== null}
              onClick={() => setAnswer({ question: q, picked: o, right: o === q.answer })}
            >
              {right ? (
                <span aria-hidden="true">✓ </span>
              ) : wrong ? (
                <span aria-hidden="true">✗ </span>
              ) : null}
              {o}
            </button>
          );
        })}
      </div>
      <p className="body-small recall-status" role="status">
        {answer === null ? ' ' : answer.right ? 'Right.' : `It’s ${q.answer}.`}
      </p>
      {answer ? (
        <>
          <p className="stem-panel body-small">{q.why}</p>
          <button type="button" className="btn btn-primary" onClick={() => onDone(answer)}>
            {ends?.(answer.right) ? 'See how it went' : 'Next'}
          </button>
        </>
      ) : null}
    </>
  );
}
