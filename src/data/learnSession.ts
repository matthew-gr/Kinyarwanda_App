// Runs one Learn deck: asks the engines what to show, and saves after every step and answer,
// so a reload lands on the same card with the same form.

import { scheduleFirst } from '../engine/schedule';
import { getScheduler } from './scheduler';
import { systemClock, type Clock } from '../engine/clock';
import { formChoices, pickForm } from '../engine/forms';
import {
  applyAnswer,
  markIntroSeen,
  nextStep,
  streakOf,
  type AnswerResult,
  type Deck,
  type LearnStep,
} from '../engine/learn';
import { createAppRng, type Rng } from '../engine/random';
import { FIRST_STAGE } from '../engine/review';
import type { Item, ItemForm } from '../engine/types';
import { db, type KinyaDb, type LearnStateRow, type ReviewItem } from './db';
import { getProfile, loadDeck, recordAnswer, saveLearnRow } from './repo';
import { answerSaved } from './signals';
import { holdBack, isUploading } from './sync';

/** The Review row for an item Learn just graduated, on this device's scheduler (decision 206). */
function graduationRow(g: { itemId: string; reviewDueAt: number }, now: number): ReviewItem {
  const iso = new Date(now).toISOString();
  const row = {
    item_id: g.itemId,
    created_at: iso,
    updated_at: iso,
    last_form_id: null,
  };
  if (getScheduler() === 'ladder') {
    return {
      ...row,
      stage: FIRST_STAGE,
      recheck_step: 0,
      due_at: new Date(g.reviewDueAt).toISOString(),
    };
  }
  const s = scheduleFirst('fsrs', now);
  return {
    ...row,
    stage: s.stage,
    recheck_step: s.recheckStep,
    due_at: new Date(s.dueAt).toISOString(),
    fsrs: s.fsrs,
  };
}

export interface CardView {
  step: LearnStep;
  /** Changes for every card shown, so the card component remounts face up. */
  key: string;
  item: Item | null;
  form: ItemForm | null;
  /** The forms the card can switch between (singular and plural, or verb forms). */
  choices: ItemForm[];
  inPlay: number;
  maxPool: number;
  streak: number;
  graduateStreak: number;
}

export interface AnswerOutcome {
  /** False when the answer was ignored, for example a second tap on the same card. */
  counted: boolean;
  graduated: { itemId: string; reviewDueAt: number } | null;
}

export class LearnSession {
  private row: LearnStateRow;
  private busy = false;
  /**
   * The last answer while it can be undone (decision 280): until the next answer, or Learn
   * closes. Its event is held back from upload meanwhile, as in Review (decision 249).
   */
  private last: {
    eventId: string;
    row: LearnStateRow;
    graduated: string | null;
    result: AnswerResult;
  } | null = null;
  private readonly itemsById: Map<string, Item>;
  private readonly forms: ItemForm[];
  private readonly verbLevel: number;
  private readonly rng: Rng;
  private readonly clock: Clock;
  private readonly d: KinyaDb;

  private constructor(
    row: LearnStateRow,
    items: Item[],
    forms: ItemForm[],
    verbLevel: number,
    deps: { rng: Rng; clock: Clock; db: KinyaDb },
  ) {
    this.row = row;
    this.itemsById = new Map(items.map((i) => [i.id, i]));
    this.forms = forms;
    this.verbLevel = verbLevel;
    this.rng = deps.rng;
    this.clock = deps.clock;
    this.d = deps.db;
  }

  static async open(
    deck: Deck,
    deps: { rng?: Rng; clock?: Clock; db?: KinyaDb } = {},
  ): Promise<LearnSession> {
    const d = deps.db ?? db;
    const [{ items, forms, row }, profile] = await Promise.all([loadDeck(deck, d), getProfile(d)]);
    const session = new LearnSession(row, items, forms, profile.verb_level, {
      rng: deps.rng ?? createAppRng(),
      clock: deps.clock ?? systemClock,
      db: d,
    });
    await session.advance();
    return session;
  }

  view(): CardView {
    const { state, shown_form } = this.row;
    const step: LearnStep = state.current ?? { type: 'done' };
    const itemId = step.type === 'done' ? null : step.itemId;
    const item = itemId ? (this.itemsById.get(itemId) ?? null) : null;
    return {
      step,
      key: shown_form?.key ?? 'done',
      item,
      form: shown_form ? (this.forms.find((f) => f.id === shown_form.form_id) ?? null) : null,
      choices: item ? formChoices(item, this.forms, this.verbLevel) : [],
      inPlay: state.pool.length,
      maxPool: state.config.maxPool,
      streak: itemId ? streakOf(state, itemId) : 0,
      graduateStreak: state.config.graduateStreak,
    };
  }

  /**
   * The audio of the cards that can come up next: this one, the rest of the pool and the next
   * few introductions. A card may show any of its item's forms, so each form's clip is listed.
   */
  upcomingAudio(limit = 30): string[] {
    const { state } = this.row;
    const cur = state.current;
    const ids = [
      ...(cur ? [cur.itemId] : []),
      ...state.intros,
      ...state.queue,
      ...state.pool.map((c) => c.itemId),
      ...(state.ahead ?? []),
      ...state.order.slice(state.nextIndex, state.nextIndex + 3),
    ];
    const paths: string[] = [];
    for (const id of new Set(ids))
      for (const f of this.forms)
        if (f.item_id === id && f.audio_path && !paths.includes(f.audio_path))
          paths.push(f.audio_path);
    return paths.slice(0, limit);
  }

  /** Dismisses the introduction on screen. */
  async next(): Promise<void> {
    const cur = this.row.state.current;
    if (this.busy || cur?.type !== 'intro') return;
    this.busy = true;
    try {
      this.row = { ...this.row, state: markIntroSeen(this.row.state, cur.itemId) };
      await this.advance();
    } finally {
      this.busy = false;
    }
  }

  /** Grades the test on screen. Taps that arrive while the last one is saving are ignored. */
  async answer(cardViewId: string, result: AnswerResult): Promise<AnswerOutcome> {
    if (this.busy) return { counted: false, graduated: null };
    this.busy = true;
    try {
      const before = this.row.state;
      const now = this.clock.now();
      const applied = applyAnswer(before, { cardViewId, result }, now);
      if (applied.state === before || before.current?.type !== 'test') {
        return { counted: false, graduated: null };
      }
      const itemId = before.current.itemId;
      const row: LearnStateRow = {
        ...this.row,
        state: applied.state,
        shown_form: null,
        updated_at: new Date(now).toISOString(),
      };
      const g = applied.graduated;
      const review = g ? graduationRow(g, now) : null;
      const eventId = this.rng.uuid();
      // Held back first, so a sync starting meanwhile can't send it before it can be undone.
      holdBack([eventId]);
      await recordAnswer(
        row,
        {
          id: eventId,
          item_id: itemId,
          form_id: this.row.shown_form?.form_id ?? '',
          module: 'learn',
          card_view_id: cardViewId,
          result,
          answered_at: new Date(now).toISOString(),
          synced: 0,
        },
        review,
        this.d,
      );
      this.last = { eventId, row: this.row, graduated: g ? itemId : null, result };
      this.row = row;
      answerSaved.emit();
      await this.advance();
      return {
        counted: true,
        graduated: g && review ? { ...g, reviewDueAt: Date.parse(review.due_at) } : null,
      };
    } finally {
      this.busy = false;
    }
  }

  /** Whether the last answer can still be undone. */
  canUndo(): boolean {
    return this.last !== null && !isUploading(this.last.eventId);
  }

  /** Keeps the last answer undoable in a session read again after a sync (decision 280). */
  adoptUndo(previous: LearnSession): void {
    if (!this.last) this.last = previous.last;
  }

  /** Ends the chance to undo: Learn closed. The answer goes up with the next sync. */
  release(): void {
    if (!this.last) return;
    this.last = null;
    holdBack([]);
  }

  /**
   * Takes the last answer back (decision 280): its event goes, a word it graduated leaves Review
   * again, and the card is back on screen with the same form. Returns the answer undone, or null
   * when it can't be (already uploaded).
   */
  async undo(): Promise<AnswerResult | null> {
    const last = this.last;
    if (this.busy || !last || !this.canUndo()) return null;
    this.busy = true;
    try {
      const undone = await this.d.transaction(
        'rw',
        [this.d.answer_events, this.d.review_items, this.d.learn_state],
        async () => {
          const event = await this.d.answer_events.get(last.eventId);
          if (!event || event.synced || isUploading(event.id)) return false;
          await this.d.answer_events.delete(last.eventId);
          if (last.graduated) await this.d.review_items.delete(last.graduated);
          await this.d.learn_state.put(last.row);
          return true;
        },
      );
      this.last = null;
      holdBack([]);
      if (!undone) return null;
      this.row = last.row;
      answerSaved.emit();
      return last.result;
    } finally {
      this.busy = false;
    }
  }

  /** Puts the next step on screen, picks its form, and saves both. */
  private async advance(): Promise<void> {
    const { step, state } = nextStep(this.row.state, this.rng);
    let row: LearnStateRow = { ...this.row, state };

    if (step.type !== 'done') {
      const key = step.type === 'intro' ? `intro:${step.itemId}` : step.cardViewId;
      const item = this.itemsById.get(step.itemId);
      let formId = row.shown_form?.key === key ? row.shown_form.form_id : null;
      if (!formId && item) {
        formId = pickForm(
          item,
          this.forms,
          {
            verbLevel: this.verbLevel,
            isIntro: step.type === 'intro',
            lastFormId: row.last_form_by_item[item.id] ?? null,
          },
          this.rng,
        ).id;
      }
      if (formId) {
        row = {
          ...row,
          shown_form: { key, form_id: formId },
          last_form_by_item: { ...row.last_form_by_item, [step.itemId]: formId },
        };
      }
    }

    row = { ...row, updated_at: new Date(this.clock.now()).toISOString() };
    await saveLearnRow(row, this.d);
    this.row = row;
  }
}
