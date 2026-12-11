// Conversations (decision 215): which levels are passed, kept on this device, and the course's
// recordings for lines that are course phrases.

import { normalize } from '../engine/conversation';
import { isAudioWrong } from './audioChecks';
import { db, type KinyaDb } from './db';

const KEY = 'kinyarwanda.conversations';

export interface ConversationProgress {
  /** Best share right first time, by level key (levelKey: "3", "proverbs:2"). */
  best: Record<string, number>;
  /**
   * Fewest seconds for a run with every reply right first time, by level key (learner
   * feedback of 10 December).
   */
  fastest: Record<string, number>;
}

/**
 * Stored progress from before 11 December: the main track's level 7 was "Feeling unwell"
 * (gone) and 8 "A whole conversation" (now 10). Levels 7 to 9 are new.
 */
function moveLevels(best: Record<string, number>): Record<string, number> {
  const out = { ...best };
  delete out['7'];
  delete out['8'];
  if (best['8'] !== undefined) out['10'] = best['8'];
  return out;
}

export function loadConversationProgress(): ConversationProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ConversationProgress> & {
      version?: number;
    };
    const best = saved.best ?? {};
    return {
      best: (saved.version ?? 1) < 2 ? moveLevels(best) : best,
      fastest: saved.fastest ?? {},
    };
  } catch {
    return { best: {}, fastest: {} };
  }
}

/**
 * Keeps a level's best share, and its fastest time when every reply was right. Says whether
 * the time is a new record.
 */
export function saveLevelResult(
  level: string,
  share: number,
  seconds?: number,
): { progress: ConversationProgress; record: boolean } {
  const p = loadConversationProgress();
  const before = p.fastest[level];
  const record = share === 1 && seconds !== undefined && (before === undefined || seconds < before);
  const progress = {
    best: { ...p.best, [level]: Math.max(share, p.best[level] ?? 0) },
    fastest: record ? { ...p.fastest, [level]: seconds } : p.fastest,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...progress, version: 2 }));
  } catch {
    // Storage can be blocked; the result holds until the app is closed.
  }
  return { progress, record };
}

/** Recordings of course phrases and words, by their text as compared. */
export async function loadLineAudio(d: KinyaDb = db): Promise<Map<string, string>> {
  const forms = await d.item_forms.toArray();
  const out = new Map<string, string>();
  for (const f of forms)
    if (f.audio_path && !f.retired && !isAudioWrong(f.id)) out.set(normalize(f.text), f.audio_path);
  return out;
}
