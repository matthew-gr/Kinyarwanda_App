// The learner's conversation rules for the Nyamirambo walk (decisions 231 and 232). Kept on
// this device. The app's drafts (engine/walkRules.ts) come in by id: a draft the learner hasn't
// changed follows the app's latest wording, a new draft arrives, and one they removed stays out.

import { DEFAULT_RULES, type WalkRule } from '../engine/walkRules';

const KEY = 'kinyarwanda.walkRules';
const REMOVED_KEY = 'kinyarwanda.walkRules.removedDrafts';
const listeners = new Set<() => void>();
let version = 0;

const seeded = (): WalkRule[] =>
  DEFAULT_RULES.map((r, i) => ({ ...r, id: `draft-${i}`, draft: true }));

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

let removed: string[] = read<string[]>(REMOVED_KEY, []);

/** The stored rules with the app's current drafts merged in. Exported for tests. */
export function mergeDrafts(
  stored: readonly WalkRule[] | null,
  gone: readonly string[],
): WalkRule[] {
  if (stored === null) return seeded();
  const drafts = new Map(seeded().map((d) => [d.id, d]));
  const out = stored.flatMap((r) => {
    if (!drafts.has(r.id)) return [r];
    const d = drafts.get(r.id)!;
    drafts.delete(r.id);
    return [r.draft ? d : r];
  });
  return [...out, ...[...drafts.values()].filter((d) => !gone.includes(d.id))];
}

let rules: WalkRule[] = (() => {
  const stored = read<unknown>(KEY, null);
  return mergeDrafts(Array.isArray(stored) ? (stored as WalkRule[]) : null, removed);
})();

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked; the rules hold until the app is closed.
  }
}

function save(next: WalkRule[]): void {
  rules = next;
  version++;
  write(KEY, rules);
  for (const fn of listeners) fn();
}

export const walkRules = (): readonly WalkRule[] => rules;
export const walkRulesVersion = () => version;

export function onWalkRules(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Adds a rule, or changes the one with the same id; a changed draft is the learner's own. */
export function putWalkRule(rule: Omit<WalkRule, 'id'> & { id?: string }): WalkRule {
  const r: WalkRule = { ...rule, id: rule.id ?? crypto.randomUUID(), draft: false };
  for (const k of ['period', 'records', 'bought', 'whenSpiritual', 'replySpiritual'] as const)
    if (!r[k]) delete r[k];
  save(
    rules.some((x) => x.id === r.id) ? rules.map((x) => (x.id === r.id ? r : x)) : [...rules, r],
  );
  return r;
}

export function deleteWalkRule(id: string): void {
  if (id.startsWith('draft-') && !removed.includes(id)) {
    removed = [...removed, id];
    write(REMOVED_KEY, removed);
  }
  save(rules.filter((r) => r.id !== id));
}

/** Puts back the app's drafts the learner removed, keeping every rule there is. */
export function restoreDraftRules(): void {
  removed = [];
  write(REMOVED_KEY, removed);
  save(mergeDrafts(rules, []));
}
