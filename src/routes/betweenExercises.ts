// Whether an exercise is under way, for the break reminder (decision 227).

/** Screens where an exercise runs. */
const EXERCISE = /^\/(learn|review|verbs|drills|conversations|stories\/|placement|walk)/;

/**
 * True when no exercise is under way: away from the exercise screens, or on one showing its
 * finish (or start) screen, which all carry `learn-done`.
 */
export const betweenExercises = (path: string, doc: Pick<Document, 'querySelector'>) =>
  !EXERCISE.test(path) || doc.querySelector('.learn-done') !== null;
