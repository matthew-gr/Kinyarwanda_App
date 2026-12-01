// The learner's conversation rules for the Nyamirambo walk (decision 231). Kept on this device;
// a first walk starts from the app's drafts (engine/walkRules.ts, DEFAULT_RULES).

import { DEFAULT_RULES, type WalkRule } from '../engine/walkRules';

const KEY = 'kinyarwanda.walkRules';
const listeners = new Set<() => void>();
let version = 0;

const seeded = (): WalkRule[] =>
  DEFAULT_RULES.map((r, i) => ({ ...r, id: `draft-${i}`, draft: true }));

let rules: WalkRule[] = (() => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return seeded();
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? (v as WalkRule[]) : seeded();
  } catch {
    return seeded();
  }
})();

function save(next: WalkRule[]): void {
  rules = next;
  version++;
  try {
    localStorage.setItem(KEY, JSON.stringify(rules));
  } catch {
    // Storage can be blocked; the rules hold until the app is closed.
  }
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
  if (!r.period) delete r.period;
  save(
    rules.some((x) => x.id === r.id) ? rules.map((x) => (x.id === r.id ? r : x)) : [...rules, r],
  );
  return r;
}

export const deleteWalkRule = (id: string) => save(rules.filter((r) => r.id !== id));

/** Puts back the app's drafts the learner removed, keeping every rule there is. */
export const restoreDraftRules = () =>
  save([...seeded().filter((d) => !rules.some((r) => r.id === d.id)), ...rules]);
