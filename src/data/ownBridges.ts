// The learner's own memory bridges (decision 224; learner feedback of 30 November): a sentence
// they write for a word, shown instead of the app's bridges. Kept on this device, by item id.

const KEY = 'kinyarwanda.ownBridges';
const listeners = new Set<() => void>();
/** Longest bridge kept, in characters. */
export const MAX_OWN_BRIDGE = 300;

let bridges: Readonly<Record<string, string>> = (() => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
})();

export const getOwnBridge = (itemId: string): string | undefined => bridges[itemId];

/** Saves the learner's bridge for a word; an empty one removes it. */
export function setOwnBridge(itemId: string, text: string): void {
  const clean = text.trim().slice(0, MAX_OWN_BRIDGE);
  const next = { ...bridges };
  if (clean) next[itemId] = clean;
  else delete next[itemId];
  bridges = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(bridges));
  } catch {
    // Storage can be blocked; the bridge holds until the app is closed.
  }
  for (const fn of listeners) fn();
}

export function onOwnBridges(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
