// When each module was last practised, and which exercises are open now, for Home's suggestion of
// what to do next (decision 227). Kept on this device.

import { numbersLearned, drillsOpen, recallOpen } from './drills';
import { loadElisionNouns } from './elision';
import { loadFamilies } from './families';
import { loadLinks } from './connections';
import { openKinds } from '../engine/connections';
import { createAppRng } from '../engine/random';
import { loadClassNouns } from './nounClasses';
import { loadSoundPairs } from './soundPairs';
import { MIN_NOUNS as ELISION_NOUNS } from '../engine/elision';
import { MIN_FAMILIES, usableFamilies } from '../engine/families';
import { MIN_NOUNS as CLASS_NOUNS } from '../engine/nounClasses';
import { MIN_PAIRS, usablePairs } from '../engine/soundPairs';
import type { RecallStatus } from './drills';
import { wordGate } from '../engine/unlocks';
import { perLanguageKey } from './language';

const KEY = perLanguageKey('kinyarwanda.lastPractised');
/** Modules seen open on Home (decision 240), so one that opens later can be called new. */
const SEEN_KEY = perLanguageKey('kinyarwanda.modulesSeenOpen');

/** Home's module titles by the start of their screen's path. */
const BY_PATH: ReadonlyArray<[RegExp, string]> = [
  [/^\/learn\//, 'Learn'],
  [/^\/review/, 'Review'],
  [/^\/conversations/, 'Conversations'],
  [/^\/dialogs/, 'Dialogs'],
  [/^\/stories/, 'Stories'],
  [/^\/verbs/, 'Verb Builder'],
  [/^\/drills\/speaking/, 'Speed Speaking'],
  [/^\/drills\/numbers/, 'Number Listening'],
  [/^\/drills\/recall/, 'Quick Recall'],
  [/^\/drills\/pairs/, 'Sound Pairs'],
  [/^\/drills\/classes/, 'Noun Classes'],
  [/^\/drills\/families/, 'Word Families'],
  [/^\/drills\/connections/, 'Connections'],
  [/^\/drills\/building/, 'Word Building'],
  [/^\/drills\/elision/, 'Elision'],
  [/^\/walk/, 'Nyamirambo Walk'],
  [/^\/cousins/, 'Kinyarwanda Cousins'],
];

export function lastPractised(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function seenOpen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
}

/** Notes modules as seen open: on the first visit to Home, and as each new one is opened. */
export function markSeenOpen(titles: readonly string[]): void {
  const seen = seenOpen();
  const next = [...new Set([...seen, ...titles])];
  if (next.length === seen.length) return;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked; modules are then never called new.
  }
}

/** Learning time on a module's screen that counts as practising it (decision 303). */
export const PRACTISED_MS = 60_000;

const titleOf = (path: string) => BY_PATH.find(([re]) => re.test(path))?.[1];

/** Notes that a module's screen was opened: it is no longer new (decision 240). False if none. */
export function markOpened(path: string): boolean {
  const title = titleOf(path);
  if (!title) return false;
  if (seenOpen().length > 0) markSeenOpen([title]);
  return true;
}

/** Notes that the module whose screen this is was practised now. */
export function markPractised(path: string, now = Date.now()): void {
  const title = titleOf(path);
  if (!title) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...lastPractised(), [title]: now }));
  } catch {
    // Storage can be blocked; the suggestion then goes by Home's order.
  }
}

/** Working out which drills are open reads every word, so it is kept for a while. */
const KEEP_MS = 10 * 60_000;
let cached: { at: number; drills: Promise<string[]> } | null = null;

/** The exercises, other than Learn, Review and Stories, that are open now, in Home's order. */
export function openDrills(
  recall: RecallStatus,
  learned: number,
  now = Date.now(),
): Promise<string[]> {
  if (!cached || now - cached.at > KEEP_MS)
    cached = { at: now, drills: findOpenDrills(recall, learned) };
  return cached.drills;
}

/** The drills known open, if worked out lately; null if not, as working it out takes a while. */
export const knownOpenDrills = (): Promise<string[]> | null => cached?.drills ?? null;

async function findOpenDrills(recall: RecallStatus, learned: number): Promise<string[]> {
  const [numbers, pairs, classes, families, elision, links] = await Promise.all([
    numbersLearned(),
    loadSoundPairs(),
    loadClassNouns(),
    loadFamilies(),
    loadElisionNouns(),
    loadLinks(),
  ]);
  const usable = usablePairs(pairs);
  return (
    (
      [
        ['Conversations', true],
        ['Verb Builder', true],
        ['Speed Speaking', drillsOpen(numbers)],
        ['Number Listening', drillsOpen(numbers)],
        ['Quick Recall', recallOpen(recall)],
        ['Sound Pairs', usable.length >= MIN_PAIRS || usable.some((p) => p.confused)],
        ['Noun Classes', classes.length >= CLASS_NOUNS],
        ['Word Families', usableFamilies(families.families).length >= MIN_FAMILIES],
        ['Connections', openKinds(links, createAppRng()).length > 0],
        ['Word Building', true],
        ['Elision', elision.length >= ELISION_NOUNS],
        ['Nyamirambo Walk', true],
      ] as [string, boolean][]
    )
      // Each also waits for its number of words (decision 242).
      .flatMap(([t, open]) => (open && !wordGate(t, learned) ? [t] : []))
  );
}
