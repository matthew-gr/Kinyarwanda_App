// A ten-question exercise with its misses repeated (learner feedback of 10 December): due
// questions from earlier sessions come first; what is missed comes again at the end, up to two
// more passes, until it is right.

import { markPractised } from '../data/practised';
import { loadBook, noteRepeat, type RepeatDrill } from '../data/repeats';
import { missedIn, withRepeats } from '../engine/repeats';

/** Passes after the first, at most. */
const EXTRA_PASSES = 2;

export interface RepeatRun<Q, A extends { question: Q; right: boolean }> {
  questions: Q[];
  answers: A[];
  /** Questions in the first pass: the score counts these. */
  firstPass: number;
  /** Where the pass under way starts. */
  passStart: number;
  passes: number;
}

export function startRun<Q, A extends { question: Q; right: boolean }>(
  drill: RepeatDrill,
  fresh: Q[],
): RepeatRun<Q, A> {
  const questions = withRepeats(fresh, loadBook(drill), Date.now());
  return { questions, answers: [], firstPass: questions.length, passStart: 0, passes: 0 };
}

/**
 * The run after an answer, or the first pass's answers once it is over. Each answer is noted
 * in the drill's repeat book.
 */
export function answerRun<Q, A extends { question: Q; right: boolean }>(
  drill: RepeatDrill,
  run: RepeatRun<Q, A>,
  a: A,
): { run: RepeatRun<Q, A> } | { done: A[] } {
  noteRepeat(drill, a.question, a.right);
  const answers = [...run.answers, a];
  if (answers.length < run.questions.length) return { run: { ...run, answers } };
  const missed = missedIn(answers.slice(run.passStart));
  if (missed.length > 0 && run.passes < EXTRA_PASSES)
    return {
      run: {
        questions: [...run.questions, ...missed],
        answers,
        firstPass: run.firstPass,
        passStart: run.questions.length,
        passes: run.passes + 1,
      },
    };
  // A finished session counts as practised, however short (decision 320).
  if (typeof window !== 'undefined') markPractised(window.location.pathname);
  return { done: answers.slice(0, run.firstPass) };
}

/** True while a question is asked again. */
export const isRepeat = (run: RepeatRun<unknown, { question: unknown; right: boolean }>) =>
  run.answers.length >= run.firstPass;

/**
 * Whether an answer, right or not, to the question under way ends the run (decision 316): the
 * last button reads "See how it went" only then, not when a miss still comes again.
 */
export function endsRun<Q, A extends { question: Q; right: boolean }>(
  run: RepeatRun<Q, A>,
  right: boolean,
): boolean {
  if (run.answers.length + 1 < run.questions.length) return false;
  if (run.passes >= EXTRA_PASSES) return true;
  const current = { question: run.questions[run.answers.length]!, right };
  return missedIn([...run.answers.slice(run.passStart), current]).length === 0;
}
