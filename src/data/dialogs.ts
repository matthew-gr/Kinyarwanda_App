// The learner's dialogs (decision 308), kept on this device for each course language and in
// the progress file (Backup). Also the phrases they can be built from: learned course words and
// phrases, and the learner's own words.

import {
  conversationPairs,
  dialogFromLevel,
  dialogFromStarter,
  starterPairs,
  type Dialog,
  type DialogGroup,
  type GroupRole,
  type StarterDialog,
  type SuggestedPair,
} from '../engine/dialogs';
import { dealRole, fill, LEVELS } from '../engine/conversation';
import { createSeededRng } from '../engine/random';
import { db, type KinyaDb } from './db';
import { courseLanguage, hasFeature, perLanguageKey, type CourseLanguage } from './language';
import { SWAHILI_STARTERS } from './swahiliDialogs';
import { mediaUrls } from './myWordMedia';

const KEY = perLanguageKey('kinyarwanda.dialogs');
const listeners = new Set<() => void>();
let version = 0;

function read(): Dialog[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? (v as Dialog[]) : [];
  } catch {
    return [];
  }
}

let dialogs: Dialog[] = read();

function save(next: Dialog[]): void {
  dialogs = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the dialogs last until the app closes.
  }
  version++;
  for (const f of listeners) f();
}

export const onDialogs = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const dialogsVersion = () => version;
export const listDialogs = (): readonly Dialog[] => dialogs;
export const getDialog = (id: string) => dialogs.find((d) => d.id === id) ?? null;

const newId = () => crypto.randomUUID();
const stamp = (d: Dialog): Dialog => ({ ...d, updatedAt: new Date().toISOString() });

export function createDialog(title: string): Dialog {
  const d: Dialog = {
    id: newId(),
    title: title.trim() || 'My dialog',
    groups: [{ id: newId(), role: 'theyAsk', lines: [], next: [] }],
    updatedAt: new Date().toISOString(),
  };
  save([d, ...dialogs]);
  return d;
}

/** A dialog made from a conversation level (Kinyarwanda only), to change as the learner likes. */
export function createFromLevel(levelNumber: number): Dialog | null {
  const level = LEVELS.find((l) => l.number === levelNumber);
  if (!level) return null;
  const d = dialogFromLevel(level, fillDefault, newId, new Date().toISOString());
  save([d, ...dialogs]);
  return d;
}

/**
 * The ready-made dialogs of a course (decision 312): Swahili's, as it has no conversation levels
 * to start from. Kinyarwanda starts from its conversations instead.
 */
export const starterDialogs = (lang: CourseLanguage = courseLanguage): readonly StarterDialog[] =>
  lang === 'sw' ? SWAHILI_STARTERS : [];

/** The learner's copy of a ready-made dialog: the one they have, or a new one. */
export function openStarter(id: string): Dialog | null {
  const mine = dialogs.find((d) => d.starter === id);
  if (mine) return mine;
  const starter = starterDialogs().find((s) => s.id === id);
  if (!starter) return null;
  const d = dialogFromStarter(starter, fillDefault, newId, new Date().toISOString());
  save([d, ...dialogs]);
  return d;
}

export function updateDialog(d: Dialog): void {
  save(dialogs.map((x) => (x.id === d.id ? stamp(d) : x)));
}

export function removeDialog(id: string): void {
  save(dialogs.filter((d) => d.id !== id));
}

/** Puts dialogs back from a progress file (decision 283); none in the file leaves these. */
export function restoreDialogs(list: unknown): void {
  if (Array.isArray(list)) save(list as Dialog[]);
}

/** A new group of a role, added below `after` with an arrow from it. */
export function addGroupBelow(d: Dialog, afterId: string, role: GroupRole): Dialog {
  const g: DialogGroup = { id: newId(), role, lines: [], next: [] };
  const i = d.groups.findIndex((x) => x.id === afterId);
  const groups = d.groups.map((x) => (x.id === afterId ? { ...x, next: [...x.next, g.id] } : x));
  groups.splice(i + 1, 0, g);
  return { ...d, groups };
}

/** A group removed, with the arrows to it. */
export const removeGroup = (d: Dialog, id: string): Dialog => ({
  ...d,
  groups: d.groups
    .filter((g) => g.id !== id)
    .map((g) => ({ ...g, next: g.next.filter((n) => n !== id) })),
});

/** An arrow from one group to another, added or removed. */
export const toggleLink = (d: Dialog, from: string, to: string): Dialog => ({
  ...d,
  groups: d.groups.map((g) =>
    g.id !== from
      ? g
      : { ...g, next: g.next.includes(to) ? g.next.filter((n) => n !== to) : [...g.next, to] },
  ),
});

export const withGroup = (d: Dialog, g: DialogGroup): Dialog => ({
  ...d,
  groups: d.groups.map((x) => (x.id === g.id ? g : x)),
});

export { newId as newLineId };

/** The conversations' roles are filled the same way each time, so suggestions stay put. */
const ROLE = dealRole(createSeededRng(7));
const fillDefault = (t: string) => fill(t, ROLE);

let pairs: SuggestedPair[] | null = null;
/**
 * Lines and their replies, for suggested answers: the conversations' in Kinyarwanda, the
 * ready-made dialogs' in Swahili (decision 312).
 */
export const suggestionPairs = (): SuggestedPair[] =>
  (pairs ??= hasFeature('conversations')
    ? conversationPairs(LEVELS, fillDefault)
    : starterPairs(starterDialogs(), fillDefault));

/** A phrase a line can be made from. */
export interface Phrase {
  itemId: string;
  rw: string;
  en: string;
  /** A recording to play: the course form's, or the learner's own. */
  audio: string | null;
  own: boolean;
}

/** Learned course words and phrases, and the learner's own words, to build lines from. */
export async function loadPhrases(d: KinyaDb = db): Promise<Phrase[]> {
  const [reviews, items, forms, mine] = await Promise.all([
    d.review_items.toArray(),
    d.items.toArray(),
    d.item_forms.toArray(),
    d.my_words.toArray(),
  ]);
  const learned = new Set(reviews.map((r) => r.item_id));
  const audioOf = new Map<string, string>();
  for (const f of forms)
    if (f.audio_path && !audioOf.has(f.item_id)) audioOf.set(f.item_id, f.audio_path);
  const own = mine.filter((w) => !w.deleted);
  const urls = await mediaUrls(
    own.map((w) => w.audio_path),
    d,
  );
  return [
    ...items
      .filter((i) => !i.retired && learned.has(i.id))
      .map((i) => ({
        itemId: i.id,
        rw: i.base,
        en: i.en,
        audio: audioOf.get(i.id) ?? null,
        own: false,
      })),
    ...own.map((w) => ({
      itemId: w.id,
      rw: w.rw,
      en: w.en,
      audio: (w.audio_path && urls.get(w.audio_path)) || null,
      own: true,
    })),
  ];
}

/** Phrases matching a search, in the language or in English, closest first. */
export function searchPhrases(all: readonly Phrase[], query: string, limit = 8): Phrase[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (p: Phrase) => {
    const rw = p.rw.toLowerCase();
    const en = p.en.toLowerCase();
    if (rw === q || en === q) return 0;
    if (rw.startsWith(q) || en.startsWith(q)) return 1;
    if (rw.includes(q) || en.includes(q)) return 2;
    return 9;
  };
  return all
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.p.rw.length - b.p.rw.length)
    .slice(0, limit)
    .map((x) => x.p);
}
