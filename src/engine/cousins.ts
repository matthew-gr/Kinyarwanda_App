// Kinyarwanda Cousins (decision 315): Swahili words met through a Kinyarwanda word of the same
// meaning and a similar sound. Pure rules: which pairs come next, the cards and their order, the
// quick check's choices and the false friends quiz. No React, no storage, no clock.

import { shuffle, type Rng } from './random';

export type CousinKind = 'alike' | 'related' | 'loose' | 'shifted' | 'loan';

/** A regular sound change between Kinyarwanda and Swahili. */
export type SoundRule = 'rl' | 'r_drop' | 'ts_sh' | 'z_j' | 'h_p' | 'f' | 'drop' | 's_ch' | 'other';

export interface Cousin {
  /** The Swahili word, as the course spells it. */
  sw: string;
  rw: string;
  /** The Kinyarwanda word's meaning, as the Kinyarwanda course gives it. */
  rwEn: string;
  kind: CousinKind;
  rule?: SoundRule;
  /** Pairs with the same family share a root and are learned together. */
  family?: string;
  /** How the sound changes, or how the meanings differ. */
  note?: string;
}

/** A Swahili word and a Kinyarwanda look-alike that means something else. */
export interface FalseFriend {
  sw: string;
  swEn: string;
  rw: string;
  rwEn: string;
}

/** Native pairs come in sessions; loanwords have a round of their own (decision 315). */
export type CousinRound = 'native' | 'loans';

/** New pairs a session brings, before families add their other members. */
export const SESSION_SIZE = 5;

/** Cousins learned before the false friends quiz opens. */
export const QUIZ_OPENS_AT = 50;

/** Questions in a false friends quiz. */
export const QUIZ_SIZE = 8;

/** The groups a learner meets in turn, each opened by a rule card. */
export type CousinGroup = 'alike' | `related:${SoundRule}` | 'loose' | 'shifted' | 'loan';

const GROUP_ORDER: readonly CousinGroup[] = [
  'alike',
  'related:rl',
  'related:r_drop',
  'related:ts_sh',
  'related:z_j',
  'related:h_p',
  'related:f',
  'related:drop',
  'related:s_ch',
  'related:other',
  'loose',
  'shifted',
  'loan',
];

export function groupOf(c: Cousin): CousinGroup {
  return c.kind === 'related' ? `related:${c.rule ?? 'other'}` : c.kind;
}

/** The rule card that opens each group: a heading and one line with an example. */
export const GROUP_RULES: Readonly<Record<CousinGroup, { title: string; line: string }>> = {
  alike: {
    title: 'Same word, shorter start',
    line: 'Swahili drops the first vowel of the Kinyarwanda prefix: umwaka becomes mwaka, igikombe becomes kikombe, isoko becomes soko.',
  },
  'related:rl': {
    title: 'r becomes l',
    line: 'Kinyarwanda r is often Swahili l: kurinda, kulinda (to protect); imbere, mbele (in front).',
  },
  'related:r_drop': {
    title: 'The r drops out',
    line: 'Between two vowels, Swahili often drops the r: ukuguru, mguu (leg); itara, taa (lamp).',
  },
  'related:ts_sh': {
    title: 'ts becomes sh',
    line: 'Kinyarwanda ts is often Swahili sh: gutsinda, kushinda (to win); umwotsi, moshi (smoke).',
  },
  'related:z_j': {
    title: 'z becomes j',
    line: 'Kinyarwanda z is often Swahili j: amazi, maji (water); kuza, kuja (to come).',
  },
  'related:h_p': {
    title: 'h becomes p',
    line: 'Kinyarwanda h is often Swahili p: guha, kupa (to give); uruhande, upande (side).',
  },
  'related:f': {
    title: 'pf, mpy and v become f',
    line: 'Swahili makes these sounds an f: gupfa, kufa (to die); impyisi, fisi (hyena); amavuta, mafuta (oil).',
  },
  'related:drop': {
    title: 'A b, g or h drops out',
    line: 'Swahili leaves out some sounds: kubona, kuona (to see); kugenda, kwenda (to go).',
  },
  'related:s_ch': {
    title: 's becomes ch',
    line: 'Kinyarwanda s is sometimes Swahili ch: guseka, kucheka (to laugh).',
  },
  'related:other': {
    title: 'Same root, a sound moved',
    line: 'These grew from the same old word, and a sound or two has moved: izina, jina (name); inkoko, kuku (chicken).',
  },
  loose: {
    title: 'Close enough',
    line: 'These sound similar and mean the same, though the match is looser: hamwe, pamoja (together).',
  },
  shifted: {
    title: 'Same root, careful with the meaning',
    line: 'These share a root, but the meaning has moved a little. Each card says how.',
  },
  loan: {
    title: 'Borrowed by both',
    line: 'Both languages took these from Arabic, English, French or Portuguese, many of them into Kinyarwanda through Swahili.',
  },
};

/**
 * The pairs in the order a learner meets them: group by group, and within a group the words
 * they already know in Kinyarwanda first, then the most common Swahili words.
 */
export function orderCousins(
  pairs: readonly Cousin[],
  rankOf: (sw: string) => number,
  knowsRw: (rw: string) => boolean,
): Cousin[] {
  const group = (c: Cousin) => GROUP_ORDER.indexOf(groupOf(c));
  return pairs
    .map((c, i) => ({ c, i }))
    .sort(
      (a, b) =>
        group(a.c) - group(b.c) ||
        Number(knowsRw(b.c.rw)) - Number(knowsRw(a.c.rw)) ||
        rankOf(a.c.sw) - rankOf(b.c.sw) ||
        a.i - b.i,
    )
    .map((x) => x.c);
}

export const inRound = (c: Cousin, round: CousinRound) =>
  (c.kind === 'loan') === (round === 'loans');

/**
 * The next session's pairs: the first `size` still to learn in the round, each followed by the
 * rest of its family still to learn, so a family is learned together (Matt, 23 December 2026),
 * even when that takes the session past `size`.
 */
export function planSession(
  ordered: readonly Cousin[],
  open: (c: Cousin) => boolean,
  round: CousinRound,
  size: number = SESSION_SIZE,
): Cousin[] {
  const out: Cousin[] = [];
  const taken = new Set<string>();
  const take = (c: Cousin) => {
    if (taken.has(c.sw) || !open(c)) return;
    taken.add(c.sw);
    out.push(c);
  };
  for (const c of ordered) {
    if (out.length >= size) break;
    if (!inRound(c, round) || taken.has(c.sw) || !open(c)) continue;
    take(c);
    if (c.family) for (const m of ordered) if (m.family === c.family) take(m);
  }
  return out;
}

export type CousinStep = { type: 'rule'; group: CousinGroup } | { type: 'card'; pair: Cousin };

/** The session's steps: a rule card wherever a new group starts, then each pair's card. */
export function sessionSteps(
  pairs: readonly Cousin[],
  lastGroup: CousinGroup | null,
): CousinStep[] {
  const steps: CousinStep[] = [];
  let group = lastGroup;
  for (const pair of pairs) {
    const g = groupOf(pair);
    // A family member from another group doesn't open that group.
    const leads = !pair.family || pairs.find((p) => p.family === pair.family) === pair;
    if (g !== group && leads) {
      steps.push({ type: 'rule', group: g });
      group = g;
    }
    steps.push({ type: 'card', pair });
  }
  return steps;
}

/** The quick check's three Swahili choices: the cousin and two others, shuffled. */
export function checkChoices(target: Cousin, others: readonly Cousin[], rng: Rng): string[] {
  const pool = shuffle(
    others.filter((c) => c.sw !== target.sw),
    rng,
  );
  // Others of the same kind first, so the choices look alike.
  pool.sort((a, b) => Number(b.kind === target.kind) - Number(a.kind === target.kind));
  const picks: string[] = [];
  for (const c of pool) {
    if (picks.length === 2) break;
    if (!picks.includes(c.sw)) picks.push(c.sw);
  }
  return shuffle([target.sw, ...picks], rng);
}

/**
 * The Careful line on a card: a meaning that has moved, a note that warns, or a Kinyarwanda
 * look-alike of the Swahili word that means something else.
 */
export function carefulLine(c: Cousin, falseFriends: readonly FalseFriend[]): string | null {
  if (c.kind === 'shifted' && c.note) return c.note;
  if (c.note?.startsWith('Careful: ')) return c.note.slice('Careful: '.length);
  const f = falseFriends.find((x) => x.sw === c.sw);
  return f ? `Kinyarwanda ${f.rw} means ${f.rwEn}.` : null;
}

/** The note on a card that isn't a warning: how the sound changes. */
export function soundNote(c: Cousin): string | null {
  if (!c.note || c.kind === 'shifted' || c.note.startsWith('Careful: ')) return null;
  return c.note;
}

/**
 * The meaning shown under a Swahili cousin, in the language the learner learns from (decision
 * 313). Learning from English it is the course's English. Learning from Kinyarwanda the meaning is
 * usually the Kinyarwanda cousin itself, shown just above, so it is left out; one that names
 * another word stays.
 */
export function cousinMeaning(rw: string, meaning: string, inKinyarwanda: boolean): string | null {
  if (!inKinyarwanda) return meaning;
  return meaning.split(/[,;]/).some((part) => part.trim() === rw) ? null : meaning;
}

export interface QuizQuestion {
  friend: FalseFriend;
  /** The Swahili meaning and the Kinyarwanda look-alike's, shuffled. */
  options: string[];
  /** The option that is the Swahili word's meaning. */
  right: string;
  /**
   * True when the options are in Kinyarwanda: the Swahili word's Kinyarwanda meaning against the
   * look-alike itself (learning from Kinyarwanda, decision 313).
   */
  inKinyarwanda: boolean;
}

/**
 * A false friends quiz: what each Swahili word means, against its Kinyarwanda look-alike's.
 * `kinyarwandaMeaning` gives a Swahili word's meaning in Kinyarwanda for a learner who learns
 * from Kinyarwanda; then the choice is that meaning or the look-alike (mgeni: umushyitsi or
 * umugeni). A word without one keeps its English choices.
 */
export function buildQuiz(
  friends: readonly FalseFriend[],
  rng: Rng,
  size = QUIZ_SIZE,
  kinyarwandaMeaning: (sw: string) => string | undefined = () => undefined,
): QuizQuestion[] {
  return shuffle(friends, rng)
    .slice(0, size)
    .map((friend) => {
      const rw = kinyarwandaMeaning(friend.sw);
      if (rw !== undefined && rw !== friend.rw) {
        return {
          friend,
          options: shuffle([rw, friend.rw], rng),
          right: rw,
          inKinyarwanda: true,
        };
      }
      return {
        friend,
        options: shuffle([friend.swEn, friend.rwEn], rng),
        right: friend.swEn,
        inKinyarwanda: false,
      };
    });
}
