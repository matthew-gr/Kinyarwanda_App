// Noun Classes (decision 212): which class a learned noun is in, and its plural or singular.
// Ten questions a session; after each, the word with its prefix in its class's colour and what
// the class mostly holds. After a good session with choices, the learner types the answers
// instead (decision 311).

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import {
  loadClassNouns,
  loadClassTyping,
  noteClassSession,
  saveClassTyping,
  type ClassTyping,
} from '../data/nounClasses';
import { CLASS_MEANINGS, type WordShape } from '../engine/morphology';
import {
  askable,
  buildClassSession,
  MIN_NOUNS,
  prefixLabel,
  TYPING_OPENS_AT,
  typedRight,
  type ClassNoun,
  type ClassQuestion,
} from '../engine/nounClasses';
import { createAppRng } from '../engine/random';
import { DrillStart, RepeatsDue } from './DrillParts';
import { answerRun, endsRun, startRun, type RepeatRun } from './repeatSession';
import { WordParts } from './WordParts';

interface Answer {
  question: ClassQuestion;
  picked: string;
  right: boolean;
}

type Phase =
  | { type: 'start' }
  | { type: 'question'; run: RepeatRun<ClassQuestion, Answer>; typed: boolean }
  | { type: 'done'; answers: Answer[]; opened: boolean };

export function NounClasses() {
  const navigate = useNavigate();
  const rng = useMemo(() => createAppRng(), []);
  const [nouns, setNouns] = useState<ClassNoun[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: 'start' });
  const [typing, setTyping] = useState<ClassTyping>(loadClassTyping);

  useEffect(() => {
    let alive = true;
    void loadClassNouns().then((n) => alive && setNouns(askable(n, rng)));
    return () => {
      alive = false;
    };
  }, [rng]);

  const start = () => {
    if (nouns)
      setPhase({
        type: 'question',
        run: startRun('noun_classes', buildClassSession(nouns, rng)),
        typed: typing.on,
      });
  };

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Noun Classes" onBack={() => navigate('/')} backLabel="Back to Home" />
      {nouns === null ? null : nouns.length < MIN_NOUNS ? (
        <section className="learn-done">
          <h2 className="h2-bold">Not open yet</h2>
          <p className="body">
            Noun Classes asks about nouns you’ve learned: which class each is in, and how it changes
            from singular to plural. It opens once you’ve learned {MIN_NOUNS} nouns; {nouns.length}{' '}
            so far.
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
        <DrillStart title="Classes and plurals" onStart={start}>
          <RepeatsDue drill="noun_classes" />
          <p className="body">
            Every noun is in a class, and the words with it agree: igitabo cyanjye (my book),
            ibitabo bitatu (three books). Say “my” and count with your nouns, build a word from its
            English, and make plurals and singulars. Ten questions.
          </p>
          <p className="body-small">{nouns.length} of your nouns to ask about.</p>
          {typing.open ? (
            <label className="story-english-toggle body">
              <input
                type="checkbox"
                checked={typing.on}
                onChange={(e) => {
                  const next = { open: true, on: e.target.checked };
                  saveClassTyping(next);
                  setTyping(next);
                }}
              />
              Type the answers, without choices
            </label>
          ) : (
            <p className="body-small">
              Get {Math.round(TYPING_OPENS_AT * 100)}% right to type the answers next time.
            </p>
          )}
        </DrillStart>
      ) : phase.type === 'question' ? (
        <Question
          key={phase.run.answers.length}
          number={phase.run.answers.length + 1}
          total={phase.run.questions.length}
          ends={(right) => endsRun(phase.run, right)}
          again={phase.run.answers.length >= phase.run.firstPass}
          question={phase.run.questions[phase.run.answers.length]!}
          typed={phase.typed}
          onDone={(a) => {
            const r = answerRun('noun_classes', phase.run, a);
            if (!('done' in r)) return setPhase({ ...phase, run: r.run });
            const right = r.done.filter((x) => x.right).length;
            const next = noteClassSession(right, r.done.length, phase.typed);
            setPhase({ type: 'done', answers: r.done, opened: next.open && !typing.open });
            setTyping(next);
          }}
        />
      ) : (
        <Results
          answers={phase.answers}
          opened={phase.opened}
          onAgain={start}
          onHome={() => navigate('/')}
        />
      )}
    </main>
  );
}

const classLabel = (cls: string) => `Class ${cls} · ${prefixLabel(cls)}`;

function Question({
  number,
  total,
  ends,
  again = false,
  question: q,
  typed = false,
  onDone,
}: {
  number: number;
  /** The typing level: the learner types the missing word, without choices (decision 311). */
  typed?: boolean;
  /** Asked again after a miss (learner feedback of 10 December). */
  again?: boolean;
  total: number;
  /** Whether this answer ends the run (decision 316). */
  ends?: (right: boolean) => boolean;
  question: ClassQuestion;
  onDone: (a: Answer) => void;
}) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [value, setValue] = useState('');
  const prompt =
    q.kind === 'class'
      ? 'Which class is it in?'
      : q.kind === 'plural'
        ? 'What is its plural?'
        : q.kind === 'singular'
          ? 'What is its singular?'
          : q.kind === 'agree'
            ? 'How do you say'
            : q.kind === 'number'
              ? 'How do you say'
              : 'Which prefix makes';
  const fill = q.kind === 'agree' || q.kind === 'number' || q.kind === 'build';
  const word = q.kind === 'class' ? q.noun.base : q.shown;
  // The word shown, and once answered, the word asked for, in their pieces.
  const shown: WordShape | null =
    q.kind === 'class'
      ? q.shape
      : q.kind === 'plural' || q.kind === 'singular'
        ? q.shownShape
        : null;
  return (
    <>
      <SessionHeader
        level={again ? `Again · ${number} of ${total}` : `${number} of ${total}`}
        meta={
          q.kind === 'class'
            ? 'Class'
            : q.kind === 'plural'
              ? 'Plural'
              : q.kind === 'singular'
                ? 'Singular'
                : q.kind === 'agree'
                  ? 'My'
                  : q.kind === 'number'
                    ? 'Counting'
                    : 'Building'
        }
        progress={(number - 1) / total}
        progressLabel="Questions"
      />
      <section className="panel drill-card" aria-label="The question">
        <p className="meta-label">{prompt}</p>
        {fill ? (
          <>
            <p className="drill-words recall-word">{q.prompt}</p>
            <p className="drill-words" lang="rw">
              {answer ? q.full : q.shown}
            </p>
          </>
        ) : (
          <>
            <p className="drill-words recall-word" lang="rw">
              {answer && shown ? <WordParts shape={shown} /> : word}
            </p>
            <p className="body-small">{q.noun.en}</p>
          </>
        )}
      </section>
      {typed ? (
        <form
          className="stack-tight"
          onSubmit={(e) => {
            e.preventDefault();
            if (answer || !value.trim()) return;
            setAnswer({ question: q, picked: value.trim(), right: typedRight(q, value) });
          }}
        >
          <label className="field">
            <span className="body-small-bold">
              {q.kind === 'build'
                ? 'Type the prefix'
                : q.kind === 'agree' || q.kind === 'number'
                  ? 'Type the missing word'
                  : 'Type it'}
            </span>
            <input
              className="field-input body"
              lang="rw"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              readOnly={answer !== null}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          {answer ? null : (
            <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
              Check
            </button>
          )}
        </form>
      ) : (
        <div className="recall-options class-options" role="group" aria-label="Choices">
          {q.options.map((o) => {
            const right = answer !== null && o === q.answer;
            const wrong = answer?.picked === o && !answer.right;
            return (
              <button
                key={o}
                type="button"
                lang={q.kind === 'class' ? undefined : 'rw'}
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
                {q.kind === 'class' ? classLabel(o) : o}
              </button>
            );
          })}
        </div>
      )}
      <p className="body-small recall-status" role="status">
        {answer === null
          ? ' '
          : answer.right
            ? 'Right.'
            : `It’s ${q.kind === 'class' ? `class ${q.answer}` : fill ? q.full : q.answer}.`}
      </p>
      {answer ? (
        <>
          <Explain question={q} />
          <button type="button" className="btn btn-primary" onClick={() => onDone(answer)}>
            {ends?.(answer.right) ? 'See how it went' : 'Next'}
          </button>
        </>
      ) : null}
    </>
  );
}

/** The answer in its pieces, and what its class mostly holds. */
function Explain({ question: q }: { question: ClassQuestion }) {
  const shape = 'answerShape' in q ? q.answerShape : q.shape;
  const cls = shape.nounClass!;
  return (
    <div className="stem-panel body-small">
      <p className="body" lang="rw">
        <WordParts shape={shape} />
      </p>
      <p>
        Class {cls}: {CLASS_MEANINGS[cls]}.
      </p>
    </div>
  );
}

function Results({
  answers,
  opened,
  onAgain,
  onHome,
}: {
  answers: Answer[];
  /** This session opened the typing level. */
  opened: boolean;
  onAgain: () => void;
  onHome: () => void;
}) {
  const right = answers.filter((a) => a.right).length;
  const missed = answers.filter((a) => !a.right);
  return (
    <section className="learn-done drill-results" role="status">
      <h2 className="h2-bold">Done</h2>
      <p className="body">
        {right} of {answers.length} right.
      </p>
      {opened ? (
        <p className="body">
          Good: next time you type the answers, without choices. Switch it off on the start screen.
        </p>
      ) : null}
      {missed.length > 0 ? (
        <>
          <p className="body">To look at again:</p>
          <ul className="pair-compare body">
            {missed.map((a) => (
              <li key={a.question.noun.itemId}>
                <span lang="rw" className="body-bold">
                  {a.question.noun.base}
                </span>
                {a.question.noun.plural && a.question.noun.plural !== a.question.noun.base
                  ? ` / ${a.question.noun.plural}`
                  : ''}
                : class {a.question.noun.nounClass}, {a.question.noun.en}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <button type="button" className="btn btn-primary" onClick={onAgain}>
        Play again
      </button>
      <button type="button" className="btn btn-missed" onClick={onHome}>
        Done for now
      </button>
    </section>
  );
}
