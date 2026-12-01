// How the modules open, one after another, as the learner learns (decision 240; learner
// feedback of 1 December: a ramp-up to guide new learners, as Stories already opens at 100
// words). The modules with their own rule keep it (Review, the drills, Stories); these three,
// open from the start until now, wait for some words first. Pure.

/** Words and phrases learned before each opens. */
export const UNLOCK_AT: Readonly<Record<string, number>> = {
  Conversations: 10,
  'Verb Builder': 25,
  'Nyamirambo Walk': 50,
};

/** Why a module isn't open yet, for its card on Home; null when it is open. */
export function wordGate(title: string, learned: number): string | null {
  const at = UNLOCK_AT[title];
  return at !== undefined && learned < at
    ? `Opens at ${at} words learned (${learned} so far)`
    : null;
}

/**
 * Which open modules to call new: open now, never opened, and not open on the first visit to
 * Home (`seen` empty then), so a new learner isn't shown everything as new at once.
 */
export function newModules(open: readonly string[], seen: readonly string[]): string[] {
  if (seen.length === 0) return [];
  return open.filter((t) => !seen.includes(t));
}
