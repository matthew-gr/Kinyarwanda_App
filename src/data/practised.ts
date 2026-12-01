// When each module was last opened, and which exercises are open now, for Home's suggestion of
// what to do next (decision 227). Kept on this device.

import { numbersLearned, drillsOpen, recallOpen } from './drills';
import { loadElisionNouns } from './elision';
import { loadFamilies } from './families';
import { loadClassNouns } from './nounClasses';
import { loadSoundPairs } from './soundPairs';
import { MIN_NOUNS as ELISION_NOUNS } from '../engine/elision';
import { MIN_FAMILIES, usableFamilies } from '../engine/families';
import { MIN_NOUNS as CLASS_NOUNS } from '../engine/nounClasses';
import { MIN_PAIRS, usablePairs } from '../engine/soundPairs';
import type { RecallStatus } from './drills';

const KEY = 'kinyarwanda.lastPractised';

/** Home's module titles by the start of their screen's path. */
const BY_PATH: ReadonlyArray<[RegExp, string]> = [
  [/^\/learn\//, 'Learn'],
  [/^\/review/, 'Review'],
  [/^\/conversations/, 'Conversations'],
  [/^\/stories/, 'Stories'],
  [/^\/verbs/, 'Verb Builder'],
  [/^\/drills\/speaking/, 'Speed Speaking'],
  [/^\/drills\/numbers/, 'Number Listening'],
  [/^\/drills\/recall/, 'Quick Recall'],
  [/^\/drills\/pairs/, 'Sound Pairs'],
  [/^\/drills\/classes/, 'Noun Classes'],
  [/^\/drills\/families/, 'Word Families'],
  [/^\/drills\/elision/, 'Elision'],
  [/^\/walk/, 'Nyamirambo Walk'],
];

export function lastPractised(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Notes that the module whose screen this is was opened now. */
export function markPractised(path: string, now = Date.now()): void {
  const title = BY_PATH.find(([re]) => re.test(path))?.[1];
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
export function openDrills(recall: RecallStatus, now = Date.now()): Promise<string[]> {
  if (!cached || now - cached.at > KEEP_MS) cached = { at: now, drills: findOpenDrills(recall) };
  return cached.drills;
}

async function findOpenDrills(recall: RecallStatus): Promise<string[]> {
  const [numbers, pairs, classes, families, elision] = await Promise.all([
    numbersLearned(),
    loadSoundPairs(),
    loadClassNouns(),
    loadFamilies(),
    loadElisionNouns(),
  ]);
  const usable = usablePairs(pairs);
  return [
    ['Conversations', true],
    ['Verb Builder', true],
    ['Speed Speaking', drillsOpen(numbers)],
    ['Number Listening', drillsOpen(numbers)],
    ['Quick Recall', recallOpen(recall)],
    ['Sound Pairs', usable.length >= MIN_PAIRS || usable.some((p) => p.confused)],
    ['Noun Classes', classes.length >= CLASS_NOUNS],
    ['Word Families', usableFamilies(families.families).length >= MIN_FAMILIES],
    ['Elision', elision.length >= ELISION_NOUNS],
    ['Nyamirambo Walk', true],
  ].flatMap(([t, open]) => (open ? [t as string] : []));
}
