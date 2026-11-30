// Elision (decision 221): "of" and "and" before a vowel. Ten questions about the learner's own
// nouns: pick how it is written; after each, the rule in a line.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import { loadElisionNouns, OWNERS, PEOPLE } from '../data/elision';
import {
  buildElisionSession,
  MIN_NOUNS,
  type ElisionNoun,
  type ElisionQuestion,
} from '../engine/elision';
import { createAppRng } from '../engine/random';
import { DrillStart } from './DrillParts';

interface Answer {
  question: ElisionQuestion;
  picked: string;
  right: boolean;
}

type Phase =
  | { type: 'start' }
  | { type: 'question'; questions: ElisionQuestion[]; answers: Answer[] }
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
        questions: buildElisionSession(nouns, OWNERS, PEOPLE, rng),
        answers: [],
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
        <DrillStart title="Of and and, before a vowel" onStart={start}>
          <p className="body">
            “Of” is a short word that agrees with the thing owned: ya for inzu, cya for igitabo.
            Before a word starting with a vowel it drops its a: inzu y’umwana, the child’s house,
            but inzu ya mama. “And” does the same: amazi n’amata. Pick how each is written.
          </p>
        </DrillStart>
      ) : phase.type === 'question' ? (
        <Question
          key={phase.answers.length}
          number={phase.answers.length + 1}
          total={phase.questions.length}
          question={phase.questions[phase.answers.length]!}
          onDone={(a) => {
            const answers = [...phase.answers, a];
            setPhase(
              answers.length === phase.questions.length
                ? { type: 'done', answers }
                : { ...phase, answers },
            );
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

function Question({
  number,
  total,
  question: q,
  onDone,
}: {
  number: number;
  total: number;
  question: ElisionQuestion;
  onDone: (a: Answer) => void;
}) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  return (
    <>
      <SessionHeader
        level={`${number} of ${total}`}
        meta={q.kind === 'of' ? 'Of' : 'And'}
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
            {number === total ? 'See how it went' : 'Next'}
          </button>
        </>
      ) : null}
    </>
  );
}
