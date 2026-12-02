// How the modules open, one after another, as the learner learns (decisions 240 and 242;
// learner feedback of 1 December). At most three open in each hundred words learned. A module
// with a rule of its own keeps it as well (the number drills need numbers 1 to 5, Quick Recall
// 20 words in Review; Sound Pairs, Noun Classes, Word Families and Elision enough fitting
// words). Learn and Review are open from the start. Pure.

/** Words and phrases learned before each opens. */
export const UNLOCK_AT: Readonly<Record<string, number>> = {
  Conversations: 50,
  Stories: 100,
  'Number Listening': 130,
  'Verb Builder': 150,
  'Noun Classes': 200,
  'Quick Recall': 250,
  'Sound Pairs': 280,
  'Speed Speaking': 300,
  Connections: 330,
  'Word Families': 350,
  Elision: 400,
  'Word Building': 450,
  'Nyamirambo Walk': 600,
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
