// Kinyarwanda Cousins (decision 315): new Swahili words met through the Kinyarwanda word they
// sound like. A session brings 5 pairs, families together; each card shows the Kinyarwanda word,
// then its Swahili cousin and how the sound changes; one quick check puts the word in Review. A
// miss brings the card back at the end. Loanwords have a round of their own, and once 50 cousins
// are learned a false friends quiz opens.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppBar } from '../components/AppBar';
import { Badge } from '../components/Badge';
import { cx } from '../components/cx';
import { SessionHeader } from '../components/SessionHeader';
import { FALSE_FRIENDS } from '../data/cousins';
import {
  answerCousin,
  lastCousinGroup,
  loadCousins,
  saveCousinGroup,
  type CousinCard,
  type CousinData,
} from '../data/cousinSession';
import { language, LANGUAGES } from '../data/language';
import { learnsFromKinyarwanda } from '../data/learnFrom';
import {
  buildQuiz,
  checkChoices,
  groupOf,
  GROUP_RULES,
  inRound,
  planSession,
  QUIZ_OPENS_AT,
  sessionSteps,
  soundNote,
  type CousinGroup,
  type CousinRound,
  type QuizQuestion,
} from '../engine/cousins';
import { createAppRng } from '../engine/random';

type Step =
  { type: 'rule'; group: CousinGroup } | { type: 'card'; card: CousinCard; again: boolean };

type Phase =
  | { type: 'start' }
  | { type: 'session'; steps: Step[]; at: number; learned: string[] }
  | { type: 'done'; learned: string[] }
  | { type: 'quiz'; questions: QuizQuestion[]; at: number; right: number }
  | { type: 'quizDone'; right: number; total: number };

const RW = LANGUAGES.rw.tag;

export function Cousins() {
  const navigate = useNavigate();
  const rng = useMemo(() => createAppRng(), []);
  const [data, setData] = useState<CousinData | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: 'start' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    void loadCousins().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [version]);

  const open = (sw: string) => !data?.met.has(sw);
  const left = (round: CousinRound) =>
    data ? data.ordered.filter((c) => inRound(c, round) && open(c.sw)).length : 0;

  const start = (round: CousinRound) => {
    if (!data) return;
    const pairs = planSession(data.ordered, (c) => open(c.sw), round);
    const steps: Step[] = sessionSteps(pairs, lastCousinGroup()).map((s) =>
      s.type === 'rule' ? s : { type: 'card', card: data.cards.get(s.pair.sw)!, again: false },
    );
    if (steps.length > 0) setPhase({ type: 'session', steps, at: 0, learned: [] });
  };

  const back = () => {
    setPhase({ type: 'start' });
    setVersion((v) => v + 1);
  };

  return (
    <main className="screen screen-learn screen-drill">
      <AppBar title="Kinyarwanda Cousins" onBack={() => navigate('/')} backLabel="Back to Home" />
      {data === null ? null : phase.type === 'start' ? (
        <section className="drill-start panel">
          <h2 className="h2-bold">Swahili through Kinyarwanda</h2>
          <p className="body">
            Many Swahili words have a Kinyarwanda cousin: mwaka and umwaka (year), maji and amazi
            (water). Each card shows the Kinyarwanda word, then its Swahili cousin and how the sound
            changes. Answer one quick check and the word goes into Review.
          </p>
          <p className="body-small">
            {data.learned} of {data.ordered.length} cousins learned. A first draft: someone who
            speaks both languages hasn’t checked these pairs yet.
          </p>
          {left('native') > 0 ? (
            <button type="button" className="btn btn-primary" onClick={() => start('native')}>
              Meet new cousins
            </button>
          ) : (
            <p className="body">You’ve met every native cousin.</p>
          )}
          {left('loans') > 0 ? (
            <button type="button" className="btn btn-missed" onClick={() => start('loans')}>
              Shared loanwords ({left('loans')} left)
            </button>
          ) : null}
          {data.learned >= QUIZ_OPENS_AT ? (
            <button
              type="button"
              className="btn btn-missed"
              onClick={() =>
                setPhase({
                  type: 'quiz',
                  questions: buildQuiz(FALSE_FRIENDS, rng, undefined, (sw) =>
                    data.kinyarwandaMeanings.get(sw),
                  ),
                  at: 0,
                  right: 0,
                })
              }
            >
              False friends quiz
            </button>
          ) : (
            <p className="body-small">
              The false friends quiz opens at {QUIZ_OPENS_AT} cousins learned.
            </p>
          )}
        </section>
      ) : phase.type === 'session' ? (
        <SessionStep
          key={phase.at}
          step={phase.steps[phase.at]!}
          number={phase.at + 1}
          total={phase.steps.length}
          others={[...data.cards.values()]}
          rng={rng}
          onDone={(got) => {
            const step = phase.steps[phase.at]!;
            let steps = phase.steps;
            let learned = phase.learned;
            if (step.type === 'card') {
              saveCousinGroup(groupOf(step.card.pair));
              if (got) learned = [...learned, step.card.pair.sw];
              else steps = [...steps, { type: 'card', card: step.card, again: true }];
            }
            const at = phase.at + 1;
            setPhase(
              at < steps.length
                ? { type: 'session', steps, at, learned }
                : { type: 'done', learned },
            );
          }}
        />
      ) : phase.type === 'done' ? (
        <section className="learn-done">
          <h2 className="h2-bold">
            {phase.learned.length === 1 ? '1 cousin' : `${phase.learned.length} cousins`} in Review
          </h2>
          <p className="body" lang={language.tag}>
            {phase.learned.join(', ')}
          </p>
          <button type="button" className="btn btn-primary" onClick={back}>
            Meet more
          </button>
          <button type="button" className="btn btn-missed" onClick={() => navigate('/')}>
            Home
          </button>
        </section>
      ) : phase.type === 'quiz' ? (
        <QuizStep
          key={phase.at}
          question={phase.questions[phase.at]!}
          number={phase.at + 1}
          total={phase.questions.length}
          onDone={(right) => {
            const at = phase.at + 1;
            const score = phase.right + (right ? 1 : 0);
            setPhase(
              at < phase.questions.length
                ? { ...phase, at, right: score }
                : { type: 'quizDone', right: score, total: phase.questions.length },
            );
          }}
        />
      ) : (
        <section className="learn-done">
          <h2 className="h2-bold">
            {phase.right} of {phase.total} right
          </h2>
          <p className="body">Look-alikes are easiest to trip on when you know both languages.</p>
          <button type="button" className="btn btn-primary" onClick={back}>
            Back to Cousins
          </button>
        </section>
      )}
    </main>
  );
}

function SessionStep({
  step,
  number,
  total,
  others,
  rng,
  onDone,
}: {
  step: Step;
  number: number;
  total: number;
  others: CousinCard[];
  rng: ReturnType<typeof createAppRng>;
  onDone: (got: boolean) => void;
}) {
  const header = (
    <SessionHeader
      level={
        step.type === 'card' && step.again
          ? `Again · ${number} of ${total}`
          : `${number} of ${total}`
      }
      meta="Cousins"
      progress={(number - 1) / total}
      progressLabel="Cards"
    />
  );
  if (step.type === 'rule') {
    const rule = GROUP_RULES[step.group];
    return (
      <>
        {header}
        <section className="panel drill-card" aria-label="How the sounds change">
          <p className="meta-label">How the sounds change</p>
          <h2 className="h2-bold">{rule.title}</h2>
          <p className="body">{rule.line}</p>
        </section>
        <button type="button" className="btn btn-primary" onClick={() => onDone(true)}>
          Next
        </button>
      </>
    );
  }
  return (
    <>
      {header}
      <CousinStep card={step.card} again={step.again} others={others} rng={rng} onDone={onDone} />
    </>
  );
}

function CousinStep({
  card,
  again,
  others,
  rng,
  onDone,
}: {
  card: CousinCard;
  again: boolean;
  others: CousinCard[];
  rng: ReturnType<typeof createAppRng>;
  onDone: (got: boolean) => void;
}) {
  const { pair } = card;
  // A card that comes back after a miss goes straight to the check.
  const [checking, setChecking] = useState(again);
  const [picked, setPicked] = useState<string | null>(null);
  // The answer is saved before the card says so and moves on, so leaving can't lose it.
  const [saved, setSaved] = useState(false);
  const choices = useMemo(
    () =>
      checkChoices(
        pair,
        others.map((o) => o.pair),
        rng,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pair],
  );
  const note = soundNote(pair);

  const pick = (sw: string) => {
    setPicked(sw);
    void answerCousin(card, sw === pair.sw ? 'got' : 'missed', Date.now()).finally(() =>
      setSaved(true),
    );
  };

  return (
    <>
      <section className="panel drill-card" aria-label="The Kinyarwanda word">
        <p className="meta-label">
          Kinyarwanda {card.knowsRw ? <Badge>You know this</Badge> : null}
        </p>
        <p className="drill-words recall-word" lang={RW}>
          {pair.rw}
        </p>
        {/* A learner who learns from Kinyarwanda needs no English for it (decision 313). */}
        {learnsFromKinyarwanda ? null : <p className="body-small">{pair.rwEn}</p>}
      </section>
      {!checking ? (
        <>
          <section className="panel drill-card" aria-label="Its Swahili cousin">
            <p className="meta-label">Swahili</p>
            <p className="drill-words recall-word" lang={language.tag}>
              {pair.sw}
            </p>
            {card.meaning ? <p className="body-small">{card.meaning}</p> : null}
            {card.example ? (
              <p className="body-small">
                <span lang={language.tag}>{card.example.sw}</span> {card.example.en}
              </p>
            ) : null}
          </section>
          {note || card.careful ? (
            <div className="stem-panel body-small">
              {note ? <p>{note}</p> : null}
              {card.careful ? (
                <p>
                  <span className="body-small-bold">Careful: </span>
                  {card.careful}
                </p>
              ) : null}
            </div>
          ) : null}
          <button type="button" className="btn btn-primary" onClick={() => setChecking(true)}>
            Check it
          </button>
        </>
      ) : (
        <>
          <p className="meta-label">Which is its Swahili cousin?</p>
          <div className="recall-options" role="group" aria-label="Swahili words">
            {choices.map((sw) => {
              const right = picked !== null && sw === pair.sw;
              const wrong = picked === sw && sw !== pair.sw;
              return (
                <button
                  key={sw}
                  type="button"
                  lang={language.tag}
                  className={cx(
                    'kn-reset-btn recall-option',
                    right && 'recall-option-right',
                    wrong && 'recall-option-wrong',
                  )}
                  disabled={picked !== null}
                  onClick={() => pick(sw)}
                >
                  {right ? (
                    <span aria-hidden="true">✓ </span>
                  ) : wrong ? (
                    <span aria-hidden="true">✗ </span>
                  ) : null}
                  {sw}
                </button>
              );
            })}
          </div>
          <p className="body-small recall-status" role="status">
            {picked === null || !saved
              ? ' '
              : picked === pair.sw
                ? `Right: ${pair.sw} is in Review.`
                : `It’s ${pair.sw} (${card.answer}). It comes back at the end.`}
          </p>
          {picked !== null && saved ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onDone(picked === pair.sw)}
            >
              Next
            </button>
          ) : null}
        </>
      )}
    </>
  );
}

function QuizStep({
  question,
  number,
  total,
  onDone,
}: {
  question: QuizQuestion;
  number: number;
  total: number;
  onDone: (right: boolean) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const f = question.friend;
  return (
    <>
      <SessionHeader
        level={`${number} of ${total}`}
        meta="False friends"
        progress={(number - 1) / total}
        progressLabel="Questions"
      />
      <section className="panel drill-card" aria-label="The question">
        <p className="meta-label">What does it mean in Swahili?</p>
        <p className="drill-words recall-word" lang={language.tag}>
          {f.sw}
        </p>
      </section>
      <div className="recall-options" role="group" aria-label="Meanings">
        {question.options.map((o) => {
          const right = picked !== null && o === question.right;
          const wrong = picked === o && o !== question.right;
          return (
            <button
              key={o}
              type="button"
              lang={question.inKinyarwanda ? RW : undefined}
              className={cx(
                'kn-reset-btn recall-option',
                right && 'recall-option-right',
                wrong && 'recall-option-wrong',
              )}
              disabled={picked !== null}
              onClick={() => setPicked(o)}
            >
              {o}
            </button>
          );
        })}
      </div>
      <p className="body-small recall-status" role="status">
        {picked === null ? (
          ' '
        ) : (
          <>
            {picked === question.right ? 'Right. ' : ''}Swahili{' '}
            <span lang={language.tag}>{f.sw}</span> means{' '}
            {question.inKinyarwanda ? (
              <>
                <span lang={RW}>{question.right}</span>, not <span lang={RW}>{f.rw}</span>.
              </>
            ) : (
              <>
                {f.swEn}; Kinyarwanda <span lang={RW}>{f.rw}</span> means {f.rwEn}.
              </>
            )}
          </>
        )}
      </p>
      {picked !== null ? (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onDone(picked === question.right)}
        >
          Next
        </button>
      ) : null}
    </>
  );
}
