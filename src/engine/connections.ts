// Connections (decision 253; learner feedback of 2 December): match words that belong together,
// five pairs a board, one kind of link a board. Pure: the pairs are passed in.

import { shuffle, type Rng } from './random';

export type LinkKind =
  'opposite' | 'similar' | 'plural' | 'action' | 'reply' | 'part' | 'group' | 'emoji' | 'family';

export interface Link {
  kind: LinkKind;
  /** Unique among all links: the two sides of one link share it. */
  id: string;
  a: string;
  b: string;
  /** English for each side, shown after a match. */
  aEn: string;
  bEn: string;
  /** Course items on either side: no item is on a board twice. */
  items: string[];
  /** Links with the same tag never share a board (one word family, one group). */
  tag?: string;
}

export interface Board {
  kind: LinkKind;
  links: Link[];
  /** The right column, in its own order. */
  right: Link[];
}

export const KINDS: Readonly<Record<LinkKind, { title: string; prompt: string }>> = {
  opposite: { title: 'Opposites', prompt: 'Match each word with its opposite.' },
  similar: { title: 'Same meaning', prompt: 'Match words that mean nearly the same.' },
  plural: { title: 'One and many', prompt: 'Match each word with its plural.' },
  action: { title: 'Do what?', prompt: 'Match each action with what it is done to.' },
  reply: { title: 'Say back', prompt: 'Match what is said with a reply.' },
  part: { title: 'Part of', prompt: 'Match each part with what it is part of.' },
  group: { title: 'Groups', prompt: 'Match each word with its group.' },
  emoji: { title: 'Pictures', prompt: 'Match each word with its picture.' },
  family: { title: 'Families', prompt: 'Match words from the same family (one stem).' },
};

export const BOARD_SIZE = 5;
/** A board needs at least this many links, or its kind is left out. */
export const MIN_BOARD = 4;
export const SESSION_BOARDS = 6;

/** Up to BOARD_SIZE links of one kind with no text, item or tag twice; null below MIN_BOARD. */
export function pickBoard(
  kind: LinkKind,
  links: readonly Link[],
  rng: Rng,
  size = BOARD_SIZE,
  prefer: ReadonlySet<string> = new Set(),
): Board | null {
  const texts = new Set<string>();
  const items = new Set<string>();
  const tags = new Set<string>();
  const picked: Link[] = [];
  // Links to repeat first (learner feedback of 10 December), the rest after.
  const mixed = shuffle(
    links.filter((x) => x.kind === kind),
    rng,
  );
  for (const l of [
    ...mixed.filter((x) => prefer.has(x.id)),
    ...mixed.filter((x) => !prefer.has(x.id)),
  ]) {
    if (picked.length >= size) break;
    const lower = [l.a.toLowerCase(), l.b.toLowerCase()];
    if (lower.some((t) => texts.has(t)) || l.items.some((i) => items.has(i))) continue;
    if (l.tag && tags.has(l.tag)) continue;
    lower.forEach((t) => texts.add(t));
    l.items.forEach((i) => items.add(i));
    if (l.tag) tags.add(l.tag);
    picked.push(l);
  }
  if (picked.length < MIN_BOARD) return null;
  return { kind, links: picked, right: shuffle(picked, rng) };
}

/** The kinds with enough links for a board. */
export function openKinds(links: readonly Link[], rng: Rng): LinkKind[] {
  return (Object.keys(KINDS) as LinkKind[]).filter((k) => pickBoard(k, links, rng) !== null);
}

/** A session: SESSION_BOARDS boards, the kinds taking turns in a shuffled order. */
export function buildSession(
  links: readonly Link[],
  rng: Rng,
  boards = SESSION_BOARDS,
  prefer: ReadonlySet<string> = new Set(),
): Board[] {
  const open = shuffle(openKinds(links, rng), rng);
  // The kinds with links to repeat come first.
  const due = new Set(links.filter((l) => prefer.has(l.id)).map((l) => l.kind));
  const kinds = [...open.filter((k) => due.has(k)), ...open.filter((k) => !due.has(k))];
  const out: Board[] = [];
  for (let i = 0; kinds.length > 0 && out.length < boards; i++) {
    const board = pickBoard(kinds[i % kinds.length]!, links, rng, BOARD_SIZE, prefer);
    if (board) out.push(board);
  }
  return out;
}

/** Boards to end a session with: one for each kind with a missed link, those links first. */
export function repeatBoards(links: readonly Link[], missed: readonly Link[], rng: Rng): Board[] {
  const prefer = new Set(missed.map((l) => l.id));
  const kinds = [...new Set(missed.map((l) => l.kind))];
  return kinds
    .map((k) => pickBoard(k, links, rng, BOARD_SIZE, prefer))
    .filter((b): b is Board => b !== null);
}
