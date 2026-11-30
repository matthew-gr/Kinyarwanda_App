// How good each memory bridge is (decision 224; learner feedback of 30 November), shown next to
// the bridge in debug mode. Scored 1 to 5 by Claude, for the English and the German sentence:
// 5 is a close sound-alike tied to the meaning in a vivid picture; 3 usable, but weak in one
// way; 1 of no help. An AI judgement too, to find the bridges worth rewriting first.

import QUALITY from './bridges/quality.json';

export interface BridgeQuality {
  en?: number;
  de?: number;
}

/** By the word's dictionary form: [English, German], 0 where there is no sentence. */
const SCORES = QUALITY as unknown as Readonly<Record<string, readonly [number, number]>>;

export function bridgeQuality(base: string): BridgeQuality | undefined {
  const s = SCORES[base];
  if (!s) return undefined;
  return { ...(s[0] ? { en: s[0] } : {}), ...(s[1] ? { de: s[1] } : {}) };
}
