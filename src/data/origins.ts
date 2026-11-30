// How each word is built and where it comes from (decision 225; learner feedback of 30
// November: "is byoroshye just a random sequence of letters?"), and the course words that share
// its root with a related meaning (urubyiruko, the young, and kwiruka, to run).
//
// AI DRAFT, by Claude, not yet checked by a native speaker or a linguist. Loaded only when a
// word's notes open, so the app's first script stays small.

export interface Origin {
  /** One or two sentences: prefix, root, endings, the word it comes from. */
  how: string;
  /** Course words with the same root and a related meaning. */
  related?: string[];
}

export interface Origins {
  how(base: string): string | null;
  /** Related words both ways: a word that lists this one is related to it too. */
  related(base: string): string[];
}

let loaded: Promise<Origins> | null = null;

/** Builds the lookups from the raw entries; exported for tests. */
export function makeOrigins(all: Readonly<Record<string, Origin>>): Origins {
  const related = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (a === b) return;
    if (!related.has(a)) related.set(a, new Set());
    related.get(a)!.add(b);
  };
  for (const [base, o] of Object.entries(all))
    for (const r of o.related ?? []) {
      link(base, r);
      link(r, base);
    }
  return {
    how: (base) => all[base]?.how ?? null,
    related: (base) => [...(related.get(base) ?? [])],
  };
}

export function loadOrigins(): Promise<Origins> {
  loaded ??= import('./origins.json').then((m) =>
    makeOrigins(m.default as Readonly<Record<string, Origin>>),
  );
  return loaded;
}
