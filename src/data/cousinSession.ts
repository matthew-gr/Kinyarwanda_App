// Kinyarwanda Cousins' data (decision 315): which Swahili words of the pairs are still to learn,
// which Kinyarwanda words the learner knows on this phone, and saving a pair once it is
// answered. A right answer is logged as a "cousins" answer, which every device replays straight
// into Review (engine/progress.ts), and Learn moves past the word as the placement check does.

import Dexie from 'dexie';
import {
  carefulLine,
  cousinMeaning,
  orderCousins,
  type Cousin,
  type CousinGroup,
} from '../engine/cousins';
import { markKnown, type AnswerResult } from '../engine/learn';
import { applyProgress } from './applyProgress';
import { COUSINS, FALSE_FRIENDS } from './cousins';
import { db, KinyaDb, type AnswerEvent } from './db';
import { LANGUAGES, perLanguageKey } from './language';
import { loadDeck, saveLearnRow } from './repo';
import { progressChanged } from './signals';
import { requestSync } from './sync';

/** A pair with the Swahili course's own item: its meaning and example. */
export interface CousinCard {
  pair: Cousin;
  itemId: string;
  formId: string;
  /**
   * The meaning under the Swahili word, in the language the learner learns from (decision 313);
   * null when it would only repeat the Kinyarwanda cousin above it.
   */
  meaning: string | null;
  /** The meaning in the learning language, always: for the line after a miss. */
  answer: string;
  example: { sw: string; en: string } | null;
  /** True when the learner has learned the Kinyarwanda word, on this phone. */
  knowsRw: boolean;
  careful: string | null;
}

export interface CousinData {
  /** Every pair the course has an item for, in the order they are met. */
  ordered: Cousin[];
  cards: ReadonlyMap<string, CousinCard>;
  /** Swahili words already in Learn or Review, by their spelling. */
  met: ReadonlySet<string>;
  /** Cousins learned here, of all the pairs. */
  learned: number;
  /** Swahili words' meanings in Kinyarwanda, for the false friends quiz; empty from English. */
  kinyarwandaMeanings: ReadonlyMap<string, string>;
}

/**
 * The Kinyarwanda words learned on this phone, by their spelling. Each language keeps its own
 * database (decision 296); this one is only read, and only when it exists.
 */
async function knownKinyarwanda(): Promise<Set<string>> {
  const name = LANGUAGES.rw.dbName;
  try {
    if (!(await Dexie.exists(name))) return new Set();
    const rw = new KinyaDb(name);
    try {
      const ids = new Set((await rw.review_items.toArray()).map((r) => r.item_id));
      const items = await rw.items
        .where('id')
        .anyOf([...ids])
        .toArray();
      return new Set(items.map((i) => i.base));
    } finally {
      rw.close();
    }
  } catch {
    // Without it, the cards just don't say "You know this".
    return new Set();
  }
}

export async function loadCousins(d: KinyaDb = db): Promise<CousinData> {
  const [{ items, forms, row }, reviews, knowsRw] = await Promise.all([
    loadDeck('words', d),
    d.review_items.toArray(),
    knownKinyarwanda(),
  ]);
  const baseForm = new Map(forms.filter((f) => f.is_base).map((f) => [f.item_id, f.id]));
  const byBase = new Map(items.filter((i) => !i.retired).map((i) => [i.base, i]));
  const inReview = new Set(reviews.map((r) => r.item_id));
  const introduced = new Set(row.state.order.slice(0, row.state.nextIndex));
  // Rows are read with their meanings in the learning language (data/meanings.ts); `english`
  // is set only on a row whose meaning was swapped for a Kinyarwanda one.
  const kinyarwandaMeanings = new Map(
    items.filter((i) => i.english !== undefined).map((i) => [i.base, i.en]),
  );

  const cards = new Map<string, CousinCard>();
  const met = new Set<string>();
  let learned = 0;
  for (const pair of COUSINS) {
    const item = byBase.get(pair.sw);
    const formId = item && baseForm.get(item.id);
    if (!item || !formId) continue;
    cards.set(pair.sw, {
      pair,
      itemId: item.id,
      formId,
      meaning: cousinMeaning(pair.rw, item.en, item.english !== undefined),
      answer: item.en,
      example: item.example ? { sw: item.example.rw, en: item.example.en } : null,
      knowsRw: knowsRw.has(pair.rw),
      careful: carefulLine(pair, FALSE_FRIENDS),
    });
    if (inReview.has(item.id)) learned++;
    if (inReview.has(item.id) || introduced.has(item.id)) met.add(pair.sw);
  }
  const rank = new Map(items.map((i) => [i.base, i.rank]));
  const ordered = orderCousins(
    COUSINS.filter((c) => cards.has(c.sw)),
    (sw) => rank.get(sw) ?? Infinity,
    (rw) => knowsRw.has(rw),
  );
  return { ordered, cards, met, learned, kinyarwandaMeanings };
}

/**
 * Logs an answer to a pair's quick check. A right one puts the Swahili word in Review and moves
 * Learn past it; a miss is only counted, and the card comes back later in the session.
 */
export async function answerCousin(
  card: CousinCard,
  result: AnswerResult,
  now: number,
  d: KinyaDb = db,
): Promise<void> {
  const at = new Date(now).toISOString();
  const event: AnswerEvent = {
    id: crypto.randomUUID(),
    item_id: card.itemId,
    form_id: card.formId,
    module: 'cousins',
    card_view_id: crypto.randomUUID(),
    result,
    answered_at: at,
    synced: 0,
  };
  await d.answer_events.add(event);
  if (result === 'got') {
    const { row } = await loadDeck('words', d);
    await saveLearnRow({ ...row, state: markKnown(row.state, [card.itemId]), updated_at: at }, d);
    await applyProgress(now, d);
    progressChanged.emit();
  }
  requestSync();
}

const GROUP_KEY = perLanguageKey('kinya.cousins.group');

/** The group of the last card shown, so its rule card isn't shown again next session. */
export function lastCousinGroup(): CousinGroup | null {
  try {
    return localStorage.getItem(GROUP_KEY) as CousinGroup | null;
  } catch {
    return null;
  }
}

export function saveCousinGroup(group: CousinGroup): void {
  try {
    localStorage.setItem(GROUP_KEY, group);
  } catch {
    // The rule card is only shown once more.
  }
}
