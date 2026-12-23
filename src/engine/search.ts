// Search (decision 245; learner feedback of 1 December: "implement the search in the bottom
// toolbar"). Finds course words and phrases by their Kinyarwanda, any of their forms, or their
// meaning: the English, and the Kinyarwanda for a Swahili learner who learns from it (decision
// 312). Pure: no storage.

export interface Searchable {
  id: string;
  kind: string;
  base: string;
  en: string;
  rank: number;
  /** Other forms: the plural, a verb's forms. */
  forms: readonly string[];
  /** The English, when `en` shows the meaning in another learning language (decision 312). */
  english?: string;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * How well an entry fits the query; 0 when it doesn't. The word itself before its other forms,
 * and its forms before its English; within each, exact before starting with, before containing
 * (for English, a word of the meaning starting with the query).
 */
export function searchScore(e: Searchable, query: string): number {
  const q = norm(query);
  if (q.length < 2) return 0;
  const base = norm(e.base);
  if (base === q) return 100;
  if (base.startsWith(q)) return 90;
  const forms = e.forms.map(norm);
  if (forms.includes(q)) return 85;
  if (forms.some((f) => f.startsWith(q))) return 75;
  if (base.includes(q)) return 70;
  const meanings = [e.en, e.english].filter((m): m is string => Boolean(m)).map(norm);
  if (meanings.includes(q)) return 65;
  const words = meanings.flatMap((m) => m.split(' '));
  if (words.includes(q)) return 60;
  if (meanings.some((m) => m.startsWith(q)) || words.some((w) => w.startsWith(q))) return 50;
  if (forms.some((f) => f.includes(q))) return 40;
  if (q.includes(' ') && meanings.some((m) => m.includes(q))) return 35;
  return 0;
}

/** The best fits, most common first among equals, at most `limit`. */
export function search(entries: readonly Searchable[], query: string, limit = 30): Searchable[] {
  return entries
    .map((e) => ({ e, s: searchScore(e, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.rank - b.e.rank)
    .slice(0, limit)
    .map((x) => x.e);
}
