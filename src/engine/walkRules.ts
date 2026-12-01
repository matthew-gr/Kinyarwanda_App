// The walk's conversations (decision 231): rules the learner builds, "when I say this, they
// answer that", picked with a tolerant match. Pure: no React, no storage.

import { TRACKS } from './conversation';
import type { Period } from './walk';

export interface WalkRule {
  id: string;
  /** What the learner says. */
  when: string;
  /** What the people answer. */
  reply: string;
  /** Only at this time of day; any when unset. */
  period?: Period;
  /** A draft from the app, not yet checked by the learner or a native speaker. */
  draft?: boolean;
  /** What the learner says is spiritual, not common talk (decision 232). */
  whenSpiritual?: boolean;
  /** The reply takes up the spiritual; the person answers so only when open to it. */
  replySpiritual?: boolean;
  /** What the reply counts for on the walk's finish screen. */
  records?: WalkRecord;
  /** Bought by this exchange, as "3 avocados". */
  bought?: string;
  /** What it costs, in francs, for the seller's {total} and {change} (decision 238). */
  price?: number;
  /** Only with a seller (decision 238). */
  forSeller?: boolean;
}

/** What a rule's reply can count for (decision 232). */
export type WalkRecord = 'prayed' | 'witnessed' | 'gospel' | 'accepted';
export const RECORD_NAMES: Readonly<Record<WalkRecord, string>> = {
  prayed: 'prayed for them',
  witnessed: 'witnessed to Christ',
  gospel: 'shared the gospel',
  accepted: 'they accepted the gospel',
};

/** Lower case, without accents or punctuation, one space between words. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SPIRITUAL =
  /(imana|yesu|kristo|senge|sengera|gusenga|nsenga|usenga|rusengero|bibiliya|umukristo|amina|ijambo ry|mwuka|kiza|kizwe|agakiza|izere|ubwiriza|ndabwiriza|murongo)/;

/** Whether a line is about faith, by its words. */
export const isSpiritual = (text: string) => SPIRITUAL.test(normalise(text));

const free = (text: string) => !text.includes('{');

/** The faith track's exchanges as walk rules: what the learner says, and the next line. */
export function faithRules(): Omit<WalkRule, 'id'>[] {
  const track = TRACKS.find((t) => t.id === 'evangelist');
  if (!track) return [];
  const out: Omit<WalkRule, 'id'>[] = [];
  for (const level of track.levels)
    for (let i = 0; i + 1 < level.turns.length; i++) {
      const when = level.turns[i]!.replies[0]!;
      const reply = level.turns[i + 1]!.them;
      if (!free(when) || !free(reply)) continue;
      out.push({
        when,
        reply,
        ...(isSpiritual(when) ? { whenSpiritual: true } : {}),
        // Their next line goes on with a talk about faith: only the open answer so.
        ...(isSpiritual(when) || isSpiritual(reply) ? { replySpiritual: true } : {}),
      });
    }
  return out;
}

/** How many letters to change, add or drop to turn one word into the other. */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j]!;
      row[j] = Math.min(up + 1, row[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return row[b.length]!;
}

/** Two words are the same with a typo's leeway: one letter off in words of four or more. */
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && editDistance(a, b) <= 1);

/**
 * How well a rule fits what was said; 0 when it doesn't. The same words (3), every word of the
 * rule among those said, as "mwiriwe" in "mwiriwe neza" (2, longer rules first), or the whole
 * with a few typos (1). A rule for this time of day beats one for any time.
 */
export function fit(rule: WalkRule, said: string, period: Period): number {
  if (rule.period && rule.period !== period) return 0;
  const r = normalise(rule.when);
  const s = normalise(said);
  if (!r || !s) return 0;
  const bonus = rule.period ? 0.5 : 0;
  if (r === s) return 3 + bonus;
  const rw = r.split(' ');
  const sw = s.split(' ');
  if (rw.every((w) => sw.some((x) => sameWord(w, x)))) return 2 + rw.length / 100 + bonus;
  if (editDistance(r, s) <= Math.max(1, Math.floor(r.length / 8))) return 1 + bonus;
  return 0;
}

/** The rule that answers what was said, or null when none fits. */
export function findRule(
  rules: readonly WalkRule[],
  said: string,
  period: Period,
): WalkRule | null {
  let best: WalkRule | null = null;
  let bestFit = 0;
  for (const r of rules) {
    const f = fit(r, said, period);
    if (f > bestFit) {
      best = r;
      bestFit = f;
    }
  }
  return best;
}

/**
 * The rules a first walk starts with, so it doesn't stop at every turn (decision 231). AI
 * drafts, to be checked by a native speaker; the learner can change or remove each.
 */
const OWN_RULES: readonly Omit<WalkRule, 'id'>[] = [
  { when: 'Mwaramutse', reply: 'Mwaramutse! Amakuru?', period: 'morning' },
  { when: 'Mwaramutse', reply: 'Mwiriwe! Ubu ni ku gicamunsi.', period: 'afternoon' },
  { when: 'Mwaramutse', reply: 'Mwiriwe! Ubu ni nimugoroba.', period: 'evening' },
  { when: 'Mwiriwe', reply: 'Mwiriwe neza! Amakuru?' },
  { when: 'Muraho', reply: 'Muraho! Amakuru yawe?' },
  { when: 'Amakuru?', reply: 'Ni meza. Nawe se?' },
  { when: 'Ni meza', reply: 'Ni byiza. Ugiye he?' },
  { when: 'Ni meza cyane', reply: 'Imana ishimwe! Ugiye he?' },
  { when: 'Ngiye ku isoko', reply: 'Ugende amahoro.' },
  { when: 'Ngiye mu rugo', reply: 'Ugende amahoro.' },
  { when: 'Isoko riri he?', reply: 'Riri hafi. Komeza imbere.' },
  { when: 'Umusigiti uri he?', reply: 'Uri hafi, ku muhanda munini.' },
  // Decision 232: the person's own facts fill {name}, {home}, {work}, {married}, {children}.
  { when: 'Witwa nde?', reply: 'Nitwa {name}. Nawe witwa nde?' },
  { when: 'Nitwa', reply: 'Nishimiye kukumenya.' },
  { when: 'Uvuga Icyongereza?', reply: 'Gato gusa. Tuvuge Ikinyarwanda!' },
  { when: 'Urakoze', reply: 'Nta kibazo.' },
  { when: 'Murakoze', reply: 'Nta kibazo.' },
  { when: 'Murabeho', reply: 'Murabeho! Ugende amahoro.' },
  { when: 'Utuye he?', reply: 'Ntuye i {home}. Nawe?' },
  { when: 'Ukora iki?', reply: '{work} Nawe ukora iki?' },
  { when: 'Urubatse?', reply: '{married}' },
  { when: 'Ufite abana?', reply: '{children}' },
  { when: 'Ufite abana bangahe?', reply: '{children}' },
  { when: 'Nturuka', reply: 'Murakaza neza mu Rwanda!' },
  { when: 'Ntuye', reply: 'Ni byiza. Ni hafi aha?' },
  { when: 'Nkora', reply: 'Ni akazi keza.' },
  {
    when: 'Ndashaka avoka eshatu',
    reply: 'Ngaho, avoka eshatu. Ni amafaranga 600.',
    bought: '3 avocados',
    price: 600,
    forSeller: true,
  },
  {
    when: 'Ndashaka amacunga atanu',
    reply: 'Ngaho, amacunga atanu. Ni amafaranga 500.',
    bought: '5 oranges',
    price: 500,
    forSeller: true,
  },
  // Decision 232: spiritual talk, taken up by the open (a spiritual reply) or not (a common one).
  {
    when: 'Yesu agukunda',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Koko? Mbwira byinshi kuri Yesu.',
    records: 'witnessed',
  },
  {
    when: 'Yesu agukunda',
    whenSpiritual: true,
    reply: 'Yego. Ese uturuka he?',
    records: 'witnessed',
  },
  {
    when: 'Nshobora kugusengera?',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Yego, nsengera.',
  },
  { when: 'Nshobora kugusengera?', whenSpiritual: true, reply: 'Oya, urakoze. Ugiye he?' },
  {
    when: 'Mana, mufashe',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Amina. Urakoze cyane.',
    records: 'prayed',
  },
  { when: 'Mana, mufashe', whenSpiritual: true, reply: 'Urakoze.', records: 'prayed' },
  {
    when: 'Yesu yapfuye ku bw’ibyaha byacu',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Ndabyumva. Nkore iki ngo nkizwe?',
    records: 'gospel',
  },
  {
    when: 'Yesu yapfuye ku bw’ibyaha byacu',
    whenSpiritual: true,
    reply: 'Ndabizi. Ese uturuka he?',
    records: 'gospel',
  },
  {
    when: 'Izere Yesu',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Yego, ndamwizeye.',
    records: 'accepted',
  },
  { when: 'Izere Yesu', whenSpiritual: true, reply: 'Nzabitekerezaho.' },
  {
    when: 'Yego, ndabwiriza',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Ni byiza. Mbwira ijambo ry’Imana.',
  },
  {
    when: 'Nsengera mu rusengero',
    whenSpiritual: true,
    replySpiritual: true,
    reply: 'Nanjye nsenga. Imana ishimwe.',
  },
  // Decision 238: buying from the woman across the street. {total}, {change} and {momo} are hers.
  {
    when: 'Ufite iki?',
    reply: 'Mfite avoka, amacunga, inyanya, imineke n’ibitunguru.',
    forSeller: true,
  },
  { when: 'Avoka ni angahe?', reply: 'Avoka imwe ni amafaranga 200.', forSeller: true },
  { when: 'Amacunga ni angahe?', reply: 'Icunga rimwe ni amafaranga 100.', forSeller: true },
  {
    when: 'Ndashaka inyanya',
    reply: 'Ngaho. Umufungo umwe ni amafaranga 500.',
    bought: '1 heap of tomatoes',
    price: 500,
    forSeller: true,
  },
  {
    when: 'Ndashaka imineke itanu',
    reply: 'Ngaho, imineke itanu. Ni amafaranga 500.',
    bought: '5 bananas',
    price: 500,
    forSeller: true,
  },
  { when: 'Urakoze, sinkeneye umufuka', reply: 'Nta kibazo. Urakoze.', forSeller: true },
  {
    when: 'Byose ubishyire muri uyu mufuka',
    reply: 'Ngaho, byose biri mu mufuka wawe.',
    forSeller: true,
  },
  { when: 'Ni angahe byose hamwe?', reply: 'Byose hamwe ni amafaranga {total}.', forSeller: true },
  { when: 'Nimero yawe ya MoMo ni iyihe?', reply: 'Ni {momo}.', forSeller: true },
  {
    when: 'Ufite ivunjisha ry’ibihumbi bitanu?',
    reply: 'Yego. Dore ivunjisha ryawe: amafaranga {change}.',
    forSeller: true,
  },
  {
    when: 'Oya, ni ibyo gusa',
    reply: 'Ni byiza. Byose hamwe ni amafaranga {total}.',
    forSeller: true,
  },
];

/**
 * The drafts a first walk starts with: the walk's own, then the faith track's exchanges
 * (decision 239) for what the walk's own don't cover. Kept in this order, as drafts are known
 * by their place in it.
 */
export const DEFAULT_RULES: readonly Omit<WalkRule, 'id'>[] = [
  ...OWN_RULES,
  ...faithRules().filter((f) => !OWN_RULES.some((r) => normalise(r.when) === normalise(f.when))),
];
