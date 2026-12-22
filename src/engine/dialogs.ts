// Dialogs (decision 308; learner feedback of 21 December): the learner's own conversation maps,
// built from phrases they learned and their own words. A dialog is a list of groups, each a
// few lines that do the same job ("they ask" Amakuru? or Bite se?), joined by arrows to the
// groups that can follow. Practice follows the arrows: the app says one of their lines, the
// learner answers with one of theirs. Pure: no React, no storage.

import { normalize as normalizeReply, type Level } from './conversation';
import type { Rng } from './random';

/** Who says a group's lines, and whether they ask or answer. */
export type GroupRole = 'theyAsk' | 'iAnswer' | 'iAsk' | 'theyAnswer';

export const ROLE_NAMES: Readonly<Record<GroupRole, string>> = {
  theyAsk: 'They ask',
  iAnswer: 'I answer',
  iAsk: 'I ask',
  theyAnswer: 'They might answer',
};

/** What usually comes after a group, first the likeliest (for "Add a group below"). */
export const NEXT_ROLES: Readonly<Record<GroupRole, readonly GroupRole[]>> = {
  theyAsk: ['iAnswer'],
  iAnswer: ['iAsk', 'theyAsk'],
  iAsk: ['theyAnswer'],
  theyAnswer: ['iAnswer', 'iAsk'],
};

/** The other person's lines, which practice says; the learner's are answered. */
export const isTheirs = (role: GroupRole) => role === 'theyAsk' || role === 'theyAnswer';

export interface DialogLine {
  id: string;
  rw: string;
  en: string;
  /** The course item or own word it came from, for its recording. */
  itemId?: string;
}

export interface DialogGroup {
  id: string;
  role: GroupRole;
  lines: DialogLine[];
  /** The groups an arrow goes to, in order. */
  next: string[];
}

export interface Dialog {
  id: string;
  title: string;
  groups: DialogGroup[];
  updatedAt: string;
}

/** The groups with an arrow to this one. */
export const linksInto = (d: Dialog, groupId: string) =>
  d.groups.filter((g) => g.next.includes(groupId));

/**
 * What a dialog still lacks, in words: a question with no answer after it, an answer nothing
 * leads to, a group with no lines. In the order of the groups.
 */
export function gaps(d: Dialog): string[] {
  const out: string[] = [];
  const first = d.groups[0]?.id;
  for (const g of d.groups) {
    const name = g.lines[0]?.rw ?? ROLE_NAMES[g.role].toLowerCase();
    if (g.lines.length === 0) {
      out.push(`“${ROLE_NAMES[g.role]}” has no lines yet.`);
      continue;
    }
    const asks = g.role === 'theyAsk' || g.role === 'iAsk';
    const answered = g.next.some((id) => d.groups.find((x) => x.id === id)?.lines.length);
    if (asks && !answered)
      out.push(
        g.role === 'theyAsk'
          ? `No answer yet for “${name}”.`
          : `Nothing they might answer yet to “${name}”.`,
      );
    if (!asks && g.id !== first && linksInto(d, g.id).length === 0)
      out.push(`No arrow leads to “${name}”.`);
  }
  return out;
}

/** A line as compared in practice: case, accents and punctuation don't count. */
export const sameLine = (a: string, b: string) => normalizeReply(a) === normalizeReply(b);

/** Where practice starts: their groups no arrow leads to, else the first of theirs. */
export function practiceStarts(d: Dialog): DialogGroup[] {
  const theirs = d.groups.filter((g) => isTheirs(g.role) && g.lines.length > 0);
  const free = theirs.filter((g) => linksInto(d, g.id).length === 0);
  return free.length ? free : theirs.slice(0, 1);
}

/** The learner's lines that answer a group of theirs: those of the groups it points to. */
export function answersTo(
  d: Dialog,
  group: DialogGroup,
): { group: DialogGroup; line: DialogLine }[] {
  return group.next
    .map((id) => d.groups.find((g) => g.id === id))
    .filter((g): g is DialogGroup => !!g && !isTheirs(g.role))
    .flatMap((g) => g.lines.map((line) => ({ group: g, line })));
}

/** One step of practice: a line of theirs, from a group of theirs. */
export interface PracticeTurn {
  group: DialogGroup;
  line: DialogLine;
}

const pick = <T>(xs: readonly T[], rng: Rng): T | undefined =>
  xs.length ? xs[Math.floor(rng.next() * xs.length)] : undefined;

/** The first turn of a practice run, or null when the dialog has nothing of theirs to say. */
export function firstTurn(d: Dialog, rng: Rng): PracticeTurn | null {
  const group = pick(practiceStarts(d), rng);
  const line = group && pick(group.lines, rng);
  return group && line ? { group, line } : null;
}

/**
 * After the learner answered with a line of `mine`: their next turn, from the groups of theirs
 * it points to, or null when the dialog ends there.
 */
export function nextTurn(d: Dialog, mine: DialogGroup, rng: Rng): PracticeTurn | null {
  const theirs = mine.next
    .map((id) => d.groups.find((g) => g.id === id))
    .filter((g): g is DialogGroup => !!g && isTheirs(g.role) && g.lines.length > 0);
  const group = pick(theirs, rng);
  const line = group && pick(group.lines, rng);
  return group && line ? { group, line } : null;
}

/** The learner's answer, matched to one of their linked lines, or null. */
export function matchAnswer(d: Dialog, turn: PracticeTurn, typed: string) {
  return answersTo(d, turn.group).find((a) => sameLine(a.line.rw, typed)) ?? null;
}

/** A pair from the conversations: a line said to the learner, and replies to it. */
export interface SuggestedPair {
  them: { rw: string; en: string };
  replies: { rw: string; en: string }[];
}

/**
 * The conversations' turns as pairs, for suggestions: each line said to the learner, with every
 * reply the conversations accept, merged across levels. Slots ({name}) are filled by `fill`.
 */
export function conversationPairs(
  levels: readonly Level[],
  fill: (text: string) => string,
): SuggestedPair[] {
  const by = new Map<string, SuggestedPair>();
  for (const l of levels)
    for (const t of l.turns) {
      const them = fill(t.them);
      const key = normalizeReply(them);
      const pair = by.get(key) ?? { them: { rw: them, en: fill(t.themEn) }, replies: [] };
      for (const r of t.replies) {
        const rw = fill(r);
        if (!pair.replies.some((x) => sameLine(x.rw, rw)))
          pair.replies.push({ rw, en: fill(t.replyEn) });
      }
      by.set(key, pair);
    }
  return [...by.values()];
}

/** Replies the conversations give to a line, for "Suggested answers". */
export function suggestedReplies(pairs: readonly SuggestedPair[], line: string) {
  return pairs.find((p) => sameLine(p.them.rw, line))?.replies ?? [];
}

/**
 * A dialog from a conversation level: each turn's line as "they ask", its replies as "I
 * answer", each pointing to the next, so a learner starts from something whole.
 */
export function dialogFromLevel(
  level: Level,
  fill: (text: string) => string,
  newId: () => string,
  now: string,
): Dialog {
  const groups: DialogGroup[] = [];
  for (const t of level.turns) {
    const them: DialogGroup = {
      id: newId(),
      role: 'theyAsk',
      lines: [{ id: newId(), rw: fill(t.them), en: fill(t.themEn) }],
      next: [],
    };
    const mine: DialogGroup = {
      id: newId(),
      role: 'iAnswer',
      lines: t.replies.map((r) => ({ id: newId(), rw: fill(r), en: fill(t.replyEn) })),
      next: [],
    };
    them.next.push(mine.id);
    groups.at(-1)?.next.push(them.id);
    groups.push(them, mine);
  }
  return { id: newId(), title: level.title, groups, updatedAt: now };
}
