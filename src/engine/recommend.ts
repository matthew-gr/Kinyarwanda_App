// Which module Home suggests next (decision 227; learner feedback of 30 November: "highlight
// the exercise that you recommend doing next"). Pure: no React, no storage, no clock.
//
// In order: cards due in Review, while a round can start; new words, until today's goal is met;
// a story due to be read again; then, among the exercises that are open (Stories and Dialogs
// among them, decision 310), the one practised longest ago (or never).

export interface RecommendInput {
  /** Cards due now, and whether a review round can start. */
  due: number;
  roundOpen: boolean;
  learnedToday: number;
  dailyGoal: number;
  storiesDue: number;
  /** The other exercises that are open now, by their Home title. */
  openDrills: readonly string[];
  /** When each module was last practised, epoch milliseconds, by its Home title (decision 303). */
  lastPractised: Readonly<Record<string, number>>;
}

export interface Recommendation {
  title: string;
  /** Why, in a few words: "12 due", "3 more for today’s goal". */
  why: string;
}

export function recommendNext(i: RecommendInput): Recommendation | null {
  if (i.due > 0 && i.roundOpen) return { title: 'Review', why: `${i.due} due` };
  if (i.learnedToday < i.dailyGoal)
    return { title: 'Learn', why: `${i.dailyGoal - i.learnedToday} more for today’s goal` };
  if (i.storiesDue > 0)
    return {
      title: 'Stories',
      why: i.storiesDue === 1 ? 'A story to read again' : `${i.storiesDue} stories to read again`,
    };
  // The open exercise practised longest ago; never-practised ones first, in Home's order.
  let best: string | null = null;
  for (const d of i.openDrills)
    if (best === null || (i.lastPractised[d] ?? 0) < (i.lastPractised[best] ?? 0)) best = d;
  if (best === null) return null;
  return {
    title: best,
    why:
      best === 'Stories'
        ? 'Write a new story'
        : i.lastPractised[best]
          ? 'Not practised for a while'
          : 'Not tried yet',
  };
}
