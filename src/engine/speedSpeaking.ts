// Speed Speaking: the learner sees a noun and a number, says the phrase before the answer
// appears, then marks Got it or Missed. The countdown starts at 10 seconds (learner feedback of
// 1 December, decision 234). Until the first miss of a session, every right answer takes a
// whole second off, down to 4 seconds; after that, 5 right in a row take a step off. A step is
// a second above 4 seconds and a quarter below, down to 1.5 seconds; 2 misses add a step back.

export const START_MS = 10_000;
export const FLOOR_MS = 1500;
/** Above this, steps are a whole second; at or below it, a quarter. */
export const FAST_UNTIL_MS = 4000;
export const STEP_MS = 250;
export const BIG_STEP_MS = 1000;
export const STREAK_TO_SHORTEN = 5;
export const MISSES_TO_LENGTHEN = 2;

const stepDown = (ms: number) => (ms > FAST_UNTIL_MS ? BIG_STEP_MS : STEP_MS);
const stepUp = (ms: number) => (ms >= FAST_UNTIL_MS ? BIG_STEP_MS : STEP_MS);

export interface CountdownState {
  countdown_ms: number;
  /** Right in a row at this countdown. */
  streak: number;
  /** Misses since the countdown last changed. */
  misses: number;
  answers: number;
  correct: number;
  /** The shortest countdown with a card marked Got it: the speed score. */
  best_ms: number | null;
  /** No miss yet this session: every right answer shortens the countdown. */
  clean?: boolean;
}

export function createCountdown(): CountdownState {
  return {
    countdown_ms: START_MS,
    streak: 0,
    misses: 0,
    answers: 0,
    correct: 0,
    best_ms: null,
    clean: true,
  };
}

export function markCard(s: CountdownState, got: boolean): CountdownState {
  const answers = s.answers + 1;
  if (got) {
    const best_ms = s.best_ms === null ? s.countdown_ms : Math.min(s.best_ms, s.countdown_ms);
    const streak = s.streak + 1;
    const quick = s.clean !== false && s.countdown_ms > FAST_UNTIL_MS;
    if ((quick || streak >= STREAK_TO_SHORTEN) && s.countdown_ms > FLOOR_MS) {
      return {
        ...s,
        countdown_ms: Math.max(FLOOR_MS, s.countdown_ms - stepDown(s.countdown_ms)),
        streak: 0,
        misses: 0,
        answers,
        correct: s.correct + 1,
        best_ms,
      };
    }
    return { ...s, streak, answers, correct: s.correct + 1, best_ms };
  }
  const misses = s.misses + 1;
  if (misses >= MISSES_TO_LENGTHEN && s.countdown_ms < START_MS) {
    return {
      ...s,
      countdown_ms: Math.min(START_MS, s.countdown_ms + stepUp(s.countdown_ms)),
      streak: 0,
      misses: 0,
      answers,
      clean: false,
    };
  }
  return { ...s, streak: 0, misses, answers, clean: false };
}

/**
 * The highest number a session asks so far (decision 310): 1 to 3 at first, one more after
 * every 3 answers, up to 10. A missed card still comes back whatever its number.
 */
export const rampMax = (answers: number) => Math.min(10, 3 + Math.floor(answers / 3));

/**
 * The cards a session can deal now: those up to `rampMax`, and those missed before (`missed`,
 * the repeat book's ids), whatever their number; all if none fit.
 */
export function rampPool<T extends { id: string; value: string }>(
  cards: readonly T[],
  answers: number,
  missed: ReadonlySet<string> = new Set(),
): T[] {
  const max = rampMax(answers);
  const fit = cards.filter((c) => Number(c.value) <= max || missed.has(c.id));
  return fit.length ? fit : [...cards];
}
