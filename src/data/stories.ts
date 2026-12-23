// Stories on this device: whether they are open, asking the server for a new one, reading
// progress and feedback (saved here first, uploaded on the next sync), and adding a word from
// a story to the Learn deck.

import { OF } from '../engine/elision';
import { bringForward, type Deck } from '../engine/learn';
import { courseFormOf, type CourseEntry } from '../engine/storyWords';
import { createAppRng } from '../engine/random';
import {
  buildStoryPrompt,
  DEFAULT_STORY_MODEL,
  estimateCoverage,
  knownShapes,
  STORY_MODELS,
  buildTranslatePrompt,
  MAX_TRANSLATE_CHARS,
} from '../../supabase/functions/_shared/story';
import { storyCost } from './costs';
import { afterRead, buildRequest, STORIES_OPEN_AT, type StoryFeedback } from '../engine/stories';
import type { Item, ItemForm } from '../engine/types';
import { TOPICS } from '../engine/vocabulary';
import { db, type KinyaDb, type StoryRow } from './db';
import { addMyWord, EN_MAX, findMyWord, InCourseError, listMyWords } from './myWords';
import { courseLanguage } from './language';
import { courseVerbLevel, getProfile, loadDeck, saveLearnRow } from './repo';
import { storyMeaning } from './storyMeaning';
import { progressChanged } from './signals';
import { supabase } from './supabase';
import { requestSync } from './sync';

export interface StoriesStatus {
  /** Words (not phrases) learned: in Review. */
  wordsLearned: number;
  needed: number;
}

export async function storiesStatus(d: KinyaDb = db): Promise<StoriesStatus> {
  const [words, reviews] = await Promise.all([
    d.items.where('kind').equals('word').primaryKeys(),
    d.review_items.toCollection().primaryKeys(),
  ]);
  const inReview = new Set(reviews);
  return { wordsLearned: words.filter((id) => inReview.has(id)).length, needed: STORIES_OPEN_AT };
}

export const storiesOpen = (s: StoriesStatus) => s.wordsLearned >= s.needed;

export async function loadStories(d: KinyaDb = db): Promise<StoryRow[]> {
  return (await d.stories.orderBy('created_at').reverse().toArray()).filter(Boolean);
}

export const loadStory = (id: string, d: KinyaDb = db) => d.stories.get(id);

/** Learned words a new story is asked to bring in. */
const FOCUS_WORDS = 10;

/** Every form of every learned item, as written: the words a story should mostly use. */
async function knownWords(d: KinyaDb): Promise<string[]> {
  const ids = await d.review_items.toCollection().primaryKeys();
  const verbLevel = await courseVerbLevel(await getProfile(d), d);
  const forms = await d.item_forms.where('item_id').anyOf(ids).toArray();
  const inReview = new Set(ids);
  // Words from the learner's own list count once learned, so stories bring them back.
  const mine = (await listMyWords(d)).filter((w) => inReview.has(w.id)).map((w) => w.rw);
  return [
    ...forms
      .filter((f) => !f.retired && (f.verb_level === null || f.verb_level <= verbLevel))
      .map((f) => f.text),
    ...mine,
  ];
}

/** A story's words as compared: lower case, letters only, every sentence's. */
const storyTokens = (stories: readonly StoryRow[]) =>
  new Set(
    stories.flatMap((st) =>
      st.sentences.flatMap((x) =>
        x.rw
          .toLowerCase()
          .split(/\s+/)
          .map((w) => w.replace(/[^\p{L}’']/gu, '').replace(/^.*[’']/, '')),
      ),
    ),
  );

/**
 * Learned course words met in no story yet, in any of their forms (decision 271): the next story
 * is asked to bring in the oldest learned of them, so every learned word turns up in time.
 * With how many learned words have been met in a story, for the Stories page.
 */
export async function wordsMetInStories(d: KinyaDb = db): Promise<{
  met: number;
  learned: number;
  unmet: string[];
  /** Per topic (decision 275): learned words, and those of them not met in a story, oldest first. */
  topics: Map<string, { learned: number; unmet: string[] }>;
}> {
  const [reviews, items, stories] = await Promise.all([
    d.review_items.toArray(),
    d.items.toArray(),
    d.stories.toArray(),
  ]);
  const words = new Map(items.filter((i) => i.kind === 'word' && !i.retired).map((i) => [i.id, i]));
  const learned = reviews
    .filter((r) => words.has(r.item_id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const forms = await d.item_forms
    .where('item_id')
    .anyOf(learned.map((r) => r.item_id))
    .toArray();
  const formsOf = new Map<string, string[]>();
  for (const f of forms)
    formsOf.set(f.item_id, [...(formsOf.get(f.item_id) ?? []), f.text.toLowerCase()]);
  const seen = storyTokens(stories);
  // A verb counts as met in any of its forms, found as story typing finds them (decision 316):
  // iramubabarira is kubabarira, though no saved form is spelt so.
  const verbs: CourseEntry[] = learned
    .map((r) => words.get(r.item_id)!)
    .filter((i) => i.word_type === 'verb')
    .map((i) => ({ id: i.id, base: i.base, wordType: 'verb' }));
  const metVerbs = new Set<string>();
  if (verbs.length)
    for (const t of seen) {
      const id = courseFormOf(t, verbs);
      if (id) metVerbs.add(id);
    }
  const unmet: string[] = [];
  const topics = new Map<string, { learned: number; unmet: string[] }>();
  let met = 0;
  for (const r of learned) {
    const item = words.get(r.item_id)!;
    const all = [item.base.toLowerCase(), ...(formsOf.get(r.item_id) ?? [])];
    const isMet = metVerbs.has(item.id) || all.some((t) => seen.has(t));
    const open = !isMet && !item.base.includes(' ');
    if (isMet) met++;
    else if (open) unmet.push(item.base);
    for (const tag of new Set(item.tags ?? [])) {
      const t = topics.get(tag) ?? { learned: 0, unmet: [] };
      t.learned++;
      if (open) t.unmet.push(item.base);
      topics.set(tag, t);
    }
  }
  return { met, learned: learned.length, unmet, topics };
}

/** Renamed when Sonnet became the default, so a choice saved before starts over on Sonnet. */
const MODEL_KEY = 'story-model-2';

/** The model picked for new stories on this device, while the two are being compared. */
export function getStoryModel(): string {
  try {
    const saved = localStorage.getItem(MODEL_KEY);
    if (saved && STORY_MODELS.some((m) => m.id === saved)) return saved;
  } catch {
    // Storage blocked: use the default.
  }
  return DEFAULT_STORY_MODEL;
}

export function setStoryModel(model: string): void {
  try {
    localStorage.setItem(MODEL_KEY, model);
  } catch {
    // Storage blocked: the pick lasts until the screen closes.
  }
}

export type NewStoryResult =
  { type: 'story'; story: StoryRow } | { type: 'signed-out' } | { type: 'error'; message: string };

/**
 * What writing a story would cost, from the prompt it would send (debug mode, decision 204).
 * Null when it can't be asked for here (no server).
 */
export async function newStoryCost(
  model: string = DEFAULT_STORY_MODEL,
  d: KinyaDb = db,
): Promise<{ once: number; twice: number } | null> {
  if (!supabase) return null;
  const [known, status, profile, stories] = await Promise.all([
    knownWords(d),
    storiesStatus(d),
    getProfile(d),
    d.stories.toArray(),
  ]);
  const request = buildRequest({
    known,
    wordsLearned: status.wordsLearned,
    verbLevel: await courseVerbLevel(profile, d),
    stories: stories.filter((x) => !isTranslation(x)),
    rng: createAppRng(),
  });
  return storyCost(
    model,
    buildStoryPrompt({ ...request, ...storyLanguageParts() }).length,
    request.limit,
  );
}

/**
 * The course a new story is written in, and for Swahili the language its meanings and
 * questions are in (decision 314). Kinyarwanda sends neither, as every build before it did.
 */
export function storyLanguageParts(): { language?: 'sw'; meaning?: 'rw' } {
  if (courseLanguage === 'rw') return {};
  return { language: 'sw', ...(storyMeaning() === 'rw' ? { meaning: 'rw' as const } : {}) };
}

/** A learner's own text, translated (decision 217), rather than a story written for them. */
export const isTranslation = (s: Pick<StoryRow, 'settings'>) => s.settings?.kind === 'translation';

export { MAX_TRANSLATE_CHARS };

/** What translating a text would cost (debug mode): its English and Kinyarwanda come back. */
export function translateCost(model: string, text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return storyCost(model, buildTranslatePrompt(text).length, words * 2).once;
}

/**
 * Has the server translate the learner's own English text into Kinyarwanda, sentence by
 * sentence, and keeps it here as a story to read and play (decision 217).
 */
export async function translateText(
  text: string,
  model: string = DEFAULT_STORY_MODEL,
  d: KinyaDb = db,
): Promise<NewStoryResult> {
  if (!supabase) return { type: 'error', message: 'Translating needs a connection to the server.' };
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { type: 'signed-out' };
  const known = await knownWords(d);
  const { data: out, error } = await supabase.functions.invoke<{ story: Omit<StoryRow, 'dirty'> }>(
    'generate-story',
    {
      body: {
        action: 'translate',
        text,
        known,
        model,
        ...(courseLanguage === 'rw' ? {} : { language: courseLanguage }),
      },
    },
  );
  if (error || !out?.story) {
    let message = 'The text could not be translated. Try again in a minute.';
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx && typeof ctx.json === 'function') {
      const said = (await ctx.json().catch(() => null)) as { error?: string } | null;
      if (said?.error) message = said.error;
    }
    return { type: 'error', message };
  }
  const { user_id, ...rest } = out.story as Omit<StoryRow, 'dirty'> & { user_id?: string };
  void user_id;
  const story: StoryRow = { ...rest, dirty: 0 };
  await d.stories.put(story);
  progressChanged.emit();
  return { type: 'story', story };
}

/** Asks the server for a new story, made from what this learner knows, and keeps it here. */
/**
 * The topic a new story is about when the learner picks none (decision 275): the one with the
 * most learned words not met in a story yet, or else the one with the most learned words.
 */
export function suggestedTopic(
  topics: ReadonlyMap<string, { learned: number; unmet: readonly string[] }>,
): string | null {
  let best: string | null = null;
  let score = [0, 0];
  for (const t of TOPICS) {
    const x = topics.get(t.key);
    if (!x) continue;
    if (x.unmet.length > score[0]! || (x.unmet.length === score[0] && x.learned > score[1]!)) {
      best = t.key;
      score = [x.unmet.length, x.learned];
    }
  }
  return best;
}

/**
 * The words a story is asked to bring in: the topic's unmet words first, then the oldest
 * other unmet ones (decisions 271 and 275).
 */
export function focusWords(unmet: readonly string[], topicUnmet: readonly string[]): string[] {
  const first = topicUnmet.slice(0, FOCUS_WORDS);
  const rest = unmet.filter((w) => !first.includes(w));
  return [...first, ...rest].slice(0, FOCUS_WORDS);
}

function topicPart(
  met: Awaited<ReturnType<typeof wordsMetInStories>>,
  picked: string | null,
): { focus: string[]; topic?: string } {
  const key = picked ?? suggestedTopic(met.topics);
  const label = key ? TOPICS.find((t) => t.key === key)?.label : undefined;
  return {
    // The topic's learned words not met in a story yet, then the oldest others (decision 271).
    focus: focusWords(met.unmet, key ? (met.topics.get(key)?.unmet ?? []) : []),
    ...(label ? { topic: label } : {}),
  };
}

export async function newStory(
  model: string = DEFAULT_STORY_MODEL,
  /** A topic key from TOPICS, or null for the suggested one. */
  topic: string | null = null,
  d: KinyaDb = db,
): Promise<NewStoryResult> {
  if (!supabase) return { type: 'error', message: 'Stories need a connection to the server.' };
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { type: 'signed-out' };
  const [known, status, profile, stories, met] = await Promise.all([
    knownWords(d),
    storiesStatus(d),
    getProfile(d),
    d.stories.toArray(),
    wordsMetInStories(d),
  ]);
  const body = {
    ...buildRequest({
      known,
      wordsLearned: status.wordsLearned,
      verbLevel: await courseVerbLevel(profile, d),
      stories: stories.filter((x) => !isTranslation(x)),
      rng: createAppRng(),
    }),
    ...topicPart(met, topic),
    ...storyLanguageParts(),
    model,
  };
  const { data: out, error } = await supabase.functions.invoke<{ story: Omit<StoryRow, 'dirty'> }>(
    'generate-story',
    { body },
  );
  if (error || !out?.story) {
    let message = 'The story could not be written. Try again in a minute.';
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx && typeof ctx.json === 'function') {
      const said = (await ctx.json().catch(() => null)) as { error?: string } | null;
      if (said?.error) message = said.error;
    }
    return { type: 'error', message };
  }
  const { user_id, ...rest } = out.story as Omit<StoryRow, 'dirty'> & { user_id?: string };
  void user_id;
  const story: StoryRow = { ...rest, dirty: 0 };
  await d.stories.put(story);
  progressChanged.emit();
  return { type: 'story', story };
}

/**
 * Asks the server to read a story aloud, the first time the learner presses Play (decision
 * 197): one take of the whole story. While another tap is already being voiced it waits for
 * that one. Returns the story with its audio, or a message to show.
 */
export async function requestStoryAudio(
  id: string,
  /** `free`: Pindo's public endpoint, for an admin in debug mode (decision 211). */
  opts: { free?: boolean } = {},
  d: KinyaDb = db,
): Promise<{ story: StoryRow } | { message: string }> {
  if (!supabase) return { message: 'Audio needs a connection to the server.' };
  for (let tries = 0; tries < 30; tries++) {
    const { data, error } = await supabase.functions.invoke<{
      story?: Omit<StoryRow, 'dirty'>;
      pending?: boolean;
    }>('generate-story', {
      body: { action: 'voice', story_id: id, ...(opts.free ? { free: true } : {}) },
    });
    if (error) {
      const ctx = (error as { context?: Response } | null)?.context;
      const said =
        ctx && typeof ctx.json === 'function'
          ? ((await ctx.json().catch(() => null)) as { error?: string } | null)
          : null;
      return { message: said?.error ?? 'The audio could not be made. Try again in a minute.' };
    }
    if (data?.story) {
      const s = data.story;
      await d.stories.update(id, {
        sentences: s.sentences,
        audio_path: s.audio_path ?? null,
        audio_source: s.audio_source,
      });
      const story = await d.stories.get(id);
      if (story) return { story };
    }
    // Being voiced from another tap or device: ask again shortly.
    await new Promise((r) => setTimeout(r, 3000));
  }
  return { message: 'The audio is taking longer than usual. Try again in a minute.' };
}

async function change(id: string, f: (s: StoryRow) => StoryRow, d: KinyaDb): Promise<StoryRow> {
  const out = await d.transaction('rw', d.stories, async () => {
    const s = await d.stories.get(id);
    if (!s) throw new Error('No such story');
    const next = { ...f(s), updated_at: new Date().toISOString(), dirty: 1 as const };
    await d.stories.put(next);
    return next;
  });
  progressChanged.emit();
  requestSync();
  return out;
}

/** Sets where the story's recording splits into its sentences; null goes back to the estimate. */
export const saveStorySplits = (id: string, splits: number[] | null, d: KinyaDb = db) =>
  change(id, (s) => ({ ...s, splits }), d);

/** Records a finished read: the first, or a repeat that was due. */
export async function finishReading(id: string, now: number, d: KinyaDb = db): Promise<StoryRow> {
  const s = await d.stories.get(id);
  if (!s) throw new Error('No such story');
  const next = afterRead(s, now);
  return next === s ? s : change(id, () => next, d);
}

export async function saveFeedback(
  id: string,
  feedback: StoryFeedback,
  note: string,
  d: KinyaDb = db,
): Promise<StoryRow> {
  const clean = note.trim().slice(0, 140) || null;
  return change(id, (s) => ({ ...s, feedback, feedback_note: clean }), d);
}

export interface WordInCourse {
  item: Item;
  form: ItemForm;
  /** Already learned (in Review). */
  learned: boolean;
}

/** The course item a word in a story is a form of, if any. */
export async function findInCourse(word: string, d: KinyaDb = db): Promise<WordInCourse | null> {
  const lower = word.toLowerCase();
  const forms = await d.item_forms
    .filter((f) => !f.retired && f.text.toLowerCase() === lower)
    .toArray();
  for (const form of forms) {
    const item = await d.items.get(form.item_id);
    if (!item || item.retired) continue;
    const learned = (await d.review_items.get(item.id)) !== undefined;
    return { item, form, learned };
  }
  return null;
}

/** Puts a course item next in line in its Learn deck. Returns false if it's already met. */
export async function addToLearn(itemId: string, d: KinyaDb = db): Promise<boolean> {
  const item = await d.items.get(itemId);
  if (!item) return false;
  const deck: Deck = item.kind === 'word' ? 'words' : 'phrases';
  const { row } = await loadDeck(deck, d);
  const state = bringForward(row.state, itemId);
  if (state === row.state) return false;
  await saveLearnRow({ ...row, state, updated_at: new Date().toISOString() }, d);
  return true;
}

/** The tag a word added from a story gets, so the learner can find those words together. */
export const STORY_TAG = 'story';

export interface StoryNewWord {
  /** As written in the story, lowercase. */
  word: string;
  /** Its meaning in the story, from the glossary. */
  en: string;
  /** Its Kinyarwanda meaning, in a Swahili story read from Kinyarwanda (decision 314). */
  kin?: string;
  /** The course item it is a form of, if any. */
  itemId: string | null;
  /** Already coming up in Learn: introduced, or added from a story. */
  queued: boolean;
  /** Already on the learner's own list. */
  mine: boolean;
}

/**
 * The story's words the learner hasn't learned (decision 187), in the order the glossary gives
 * them: course words not yet in Review, and words outside the course that look like nothing the
 * learner knows. A word that is only a form of a known word (barakina, for gukina; akamuvura,
 * for kuvura; isukuye, for gusukura) is left out, and a form of a course word not learned yet
 * goes to Learn as that word (decision 303).
 */
export async function storyNewWords(
  glossary: StoryRow['glossary'],
  d: KinyaDb = db,
  sentences: readonly string[] = [],
): Promise<{ words: StoryNewWord[]; share: number | null }> {
  const [items, forms, reviewIds, known, words, phrases, mine] = await Promise.all([
    d.items.filter((i) => i.kind === 'word' && !i.retired).toArray(),
    d.item_forms.filter((f) => !f.retired).toArray(),
    d.review_items.toCollection().primaryKeys(),
    knownWords(d),
    d.learn_state.get('words'),
    d.learn_state.get('phrases'),
    listMyWords(d),
  ]);
  const learned = new Set(reviewIds);
  const entries = items.map((i) => ({ id: i.id, base: i.base, wordType: i.word_type }));
  // The "of" words (ya, cya, rya…) are one word in many forms: knowing one, the others are known.
  const links = new Set(Object.values(OF));
  const knowsLink = items.some((i) => links.has(i.base.toLowerCase()) && learned.has(i.id));
  const itemOf = new Map<string, string>();
  for (const f of forms) {
    const key = f.text.toLowerCase();
    if (!itemOf.has(key)) itemOf.set(key, f.item_id);
  }
  const queued = new Set<string>();
  for (const row of [words, phrases]) {
    if (!row) continue;
    for (const id of row.state.order.slice(0, row.state.nextIndex)) queued.add(id);
    for (const id of row.state.ahead ?? []) queued.add(id);
  }
  const myWords = new Set(mine.map((w) => w.rw.toLowerCase()));
  const shapes = knownShapes(known);
  const enOf = new Map(items.map((i) => [i.id, i.en]));
  /** Whether the learner knows a word, and the course item it is a form of. */
  const judge = (word: string): { known: boolean; itemId: string | null } => {
    if (knowsLink && links.has(word)) return { known: true, itemId: null };
    // A stored form, or a form of a course word by its prefixes and ending (decision 303).
    const itemId = itemOf.get(word) ?? courseFormOf(word, entries);
    if (itemId) return { known: learned.has(itemId), itemId };
    return { known: estimateCoverage([word], shapes) === 100, itemId: null };
  };
  const out: StoryNewWord[] = [];
  const seen = new Set<string>();
  const add = (word: string, en: string, kin?: string) => {
    if (!word || seen.has(word)) return;
    seen.add(word);
    const { known: knows, itemId } = judge(word);
    if (knows) return;
    out.push({
      word,
      en: en || (itemId ? (enOf.get(itemId) ?? '') : ''),
      ...(kin ? { kin } : {}),
      itemId,
      queued: itemId ? queued.has(itemId) : false,
      mine: myWords.has(word),
    });
  };
  for (const g of glossary) add(g.word.toLowerCase().trim(), g.en, g.kin);
  // Every word of the story, so the share and the list agree (decision 320): after an
  // elision (n'umupira), the word after it.
  const tokens = sentences.flatMap((t) =>
    (t.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) ?? []).map((w) => w.split(/['’]/).pop()!),
  );
  for (const w of tokens) add(w, '');
  const unknown = new Set(out.map((w) => w.word));
  const share = tokens.length
    ? Math.round((tokens.filter((w) => !unknown.has(w)).length / tokens.length) * 100)
    : null;
  return { words: out, share };
}

/**
 * Learns a story word: a course word goes next in Learn; any other goes on the learner's own
 * list with the story's meaning, tagged "story". Returns what happened, for the notice.
 */
export async function learnStoryWord(
  w: { word: string; en: string; itemId: string | null },
  d: KinyaDb = db,
): Promise<'learn' | 'mine' | 'already'> {
  if (w.itemId) return (await addToLearn(w.itemId, d)) ? 'learn' : 'already';
  if (await findMyWord(w.word, d)) return 'already';
  try {
    await addMyWord({ rw: w.word, en: w.en.slice(0, EN_MAX), tags: [STORY_TAG] }, d);
  } catch (e) {
    // A form of a course word the story spelled another way: learn the course's (decision 189).
    if (e instanceof InCourseError) return (await addToLearn(e.item.id, d)) ? 'learn' : 'already';
    throw e;
  }
  return 'mine';
}
