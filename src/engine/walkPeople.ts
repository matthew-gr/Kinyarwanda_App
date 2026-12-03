// The people of the Nyamirambo walk (decision 232; learner feedback of 1 December): who each
// one is, how fast they speak, how long they wait, how open they are to talk about faith; and
// how they answer. Pure: no React, no storage, no clock; chance comes in as a number.

import type { Checkpoint } from './walk';
import { fit, normalise, type WalkRule } from './walkRules';

export interface Person {
  name: string;
  /** Where they live. */
  home: string;
  /** Their work, as "Ndi …" completes it (umucuruzi: a trader); null for none. */
  work: string | null;
  married: boolean;
  children: number;
  /** 0 to 1: the chance they take up something spiritual the learner says. */
  openness: number;
  /** Seconds they wait for an answer before they go on. */
  patience: number;
  /** How fast they speak, in words a minute. */
  wordsPerMinute: number;
  /** A seller's MoMo (mobile money) number, said as it is written (decision 238). */
  momo?: string;
  /** Her own questions when the learner keeps quiet, instead of FLOW (decision 238). */
  flow?: readonly string[];
}

/**
 * The one who talks at each stop (at a stop with two men, the other listens). Fixed, like the
 * scenes, so they are the same people on every walk.
 */
export const PEOPLE: Readonly<Partial<Record<Checkpoint, Person>>> = {
  S1: {
    ...p('Mukamana', 'Nyamirambo', 'umucuruzi w’imbuto n’imboga', true, 4, 0.5, 8, 125),
    momo: '0788 123 456',
    flow: ['Murakaza neza! Urashaka iki?', 'Hari ikindi ukeneye?', 'Nguhe umufuka?'],
  },
  S2: p('Habimana', 'Nyamirambo', 'umucuruzi', true, 3, 0.5, 8, 120),
  SW: p('Mugisha', 'Kimisagara', 'umumotari', false, 0, 0.2, 6, 140),
  W1: p('Hamisi', 'Biryogo', 'umudozi', true, 5, 0.3, 10, 110),
  W2: p('Niyonzima', 'Nyakabanda', null, false, 0, 0.7, 7, 130),
  NW: p('Hakizimana', 'Gitega', 'umwarimu', true, 2, 0.9, 9, 115),
  N1: p('Issa', 'Biryogo', 'umucuruzi', true, 4, 0.1, 5, 150),
  N2: p('Bizimana', 'Rwezamenyo', 'umwubatsi', true, 1, 0.6, 8, 125),
  N3: p('Nsengiyumva', 'Nyamirambo', null, true, 6, 1, 10, 105),
  NE: p('Ndayisaba', 'Kivugiza', 'umukanishi', false, 0, 0.4, 6, 135),
  E2: p('Abdul', 'Biryogo', 'umushoferi', true, 2, 0, 7, 145),
  SE: p('Mutabazi', 'Nyamirambo', 'umuhinzi', false, 0, 0.8, 9, 120),
};

function p(
  name: string,
  home: string,
  work: string | null,
  married: boolean,
  children: number,
  openness: number,
  patience: number,
  wordsPerMinute: number,
): Person {
  return { name, home, work, married, children, openness, patience, wordsPerMinute };
}

/** What the learner has to hear to have got to know someone. */
export const FACTS = ['name', 'home', 'work', 'married', 'children'] as const;
export type Fact = (typeof FACTS)[number];

const CHILDREN = [
  '',
  'umwana umwe',
  'abana babiri',
  'abana batatu',
  'abana bane',
  'abana batanu',
  'abana batandatu',
];

/** A fact about a person, said in their words. */
function factText(f: Fact, x: Person): string {
  switch (f) {
    case 'name':
      return x.name;
    case 'home':
      return x.home;
    case 'work':
      return x.work ? `Ndi ${x.work}.` : 'Nta kazi mfite.';
    case 'married':
      return x.married ? 'Yego, ndubatse.' : 'Oya, sindarubaka.';
    case 'children':
      return x.children === 0
        ? 'Nta bana mfite.'
        : `Mfite ${CHILDREN[x.children] ?? `abana ${x.children}`}.`;
  }
}

/** What was bought in this conversation, in francs, for {total} and {change} (decision 238). */
export interface Shopping {
  spent: number;
}

/** A banknote of 5,000 francs, which the learner pays with when asking for change. */
export const PAID_WITH = 5000;

/**
 * A rule's reply with the person's facts filled in: {name}, {home}, {work}, {married},
 * {children}; and which facts it told.
 */
export function fillReply(
  reply: string,
  x: Person,
  shop: Shopping = { spent: 0 },
): { text: string; told: Fact[] } {
  const told: Fact[] = [];
  const text = reply.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (key === 'momo') return x.momo ?? whole;
    if (key === 'total') return String(shop.spent);
    if (key === 'change') return String(Math.max(0, PAID_WITH - shop.spent));
    if (!(FACTS as readonly string[]).includes(key)) return whole;
    told.push(key as Fact);
    return factText(key as Fact, x);
  });
  return { text, told };
}

/** Milliseconds a line takes to say, word by word, at a person's pace. */
export const sayingTime = (text: string, x: Person, slower = 1) =>
  Math.round((text.split(/\s+/).filter(Boolean).length * 60_000 * slower) / x.wordsPerMinute);

/**
 * What a person asks when the learner keeps quiet, in the order a first talk usually goes. The
 * next one not asked yet comes when their patience runs out.
 */
export const FLOW = [
  'Amakuru?',
  'Witwa nde?',
  'Uturuka he?',
  'Utuye he?',
  'Ukora iki?',
  'Ugiye he?',
] as const;
/** Said when every question is asked and the learner still says nothing. */
export const PARTING = 'Ngaho, ugende amahoro.';

/** Asked when something spiritual is taken up and no rule has a spiritual reply. */
export const SPIRITUAL_QUESTIONS = ['Ubwiriza ijambo ry’Imana?', 'Usengera he?'] as const;

/** "Say it again" and "slower", in Kinyarwanda, answered before any rule. */
export function askedToRepeat(said: string): 'repeat' | 'slower' | null {
  const w = normalise(said).split(' ');
  if (w.some((x) => x === 'buhoro' || x === 'gahoro' || x.startsWith('buhorobuhoro')))
    return 'slower';
  if (w.some((x) => x === 'subiramo' || x === 'ongera' || x === 'mwongere' || x === 'ongera'))
    return 'repeat';
  return null;
}

export type Answer =
  | { kind: 'rule'; rule: WalkRule }
  | { kind: 'question'; text: string; spiritual: boolean }
  | { kind: 'none' };

/**
 * How a person answers what the learner said. Of the rules that fit (engine/walkRules.ts), the
 * closest decide. When what was said is spiritual, the person takes it up with the chance of
 * their openness (`chance` below it): a rule with a spiritual reply, else a spiritual question;
 * otherwise they go on with the common talk: a rule with a common reply, else the next question
 * of the usual flow. Nothing fits: none, and the learner is asked for the reply.
 */
export function answer(
  rules: readonly WalkRule[],
  said: string,
  period: Parameters<typeof fit>[2],
  x: Person,
  chance: number,
  asked: readonly string[],
): Answer {
  // A seller's rules are only for her; with her, they come before the others (decision 238).
  const seller = !!x.momo;
  const fits = rules
    .filter((rule) => !rule.forSeller || seller)
    .map((rule) => ({ rule, f: fit(rule, said, period) + (seller && rule.forSeller ? 0.25 : 0) }))
    .filter((r) => r.f > 0)
    .sort((a, b) => b.f - a.f);
  if (fits.length === 0) return { kind: 'none' };
  const top = Math.floor(fits[0]!.f);
  const best = fits.filter((r) => Math.floor(r.f) === top).map((r) => r.rule);
  if (!best.some((r) => r.whenSpiritual)) {
    return { kind: 'rule', rule: best.find((r) => !r.replySpiritual) ?? best[0]! };
  }
  const open = chance < x.openness;
  const rule = best.find((r) => !!r.replySpiritual === open);
  if (rule) return { kind: 'rule', rule };
  return open
    ? {
        kind: 'question',
        text: SPIRITUAL_QUESTIONS.find((q) => !asked.includes(q)) ?? SPIRITUAL_QUESTIONS[0],
        spiritual: true,
      }
    : { kind: 'question', text: nextQuestion(asked, x) ?? PARTING, spiritual: false };
}

/** The next question of the usual flow, the person's own if they have one; null when all were asked. */
export const nextQuestion = (asked: readonly string[], x?: Person) =>
  (x?.flow ?? FLOW).find((q) => !asked.includes(q)) ?? null;

/** Two dozen of one thing and three of another: "3 avocados, 5 oranges", adding repeats up. */
export function boughtList(items: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const it of items) {
    const m = /^(\d+)\s+(.+)$/.exec(it.trim());
    const [n, what] = m ? [Number(m[1]), m[2]!] : [1, it.trim()];
    counts.set(what, (counts.get(what) ?? 0) + n);
  }
  return [...counts].map(([what, n]) => `${n} ${what}`);
}
