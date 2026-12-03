// Walk through Nyamirambo (decision 231; learner feedback of 1 December): a street-view walk
// round a square of four roads, with people at the roadside to greet and talk to. The house
// is at S1, on its north side. Pure: no
// React, no storage, no clock.
//
// The square, north up. Twelve checkpoints, clockwise from S1: S1, S2, SW, W1, W2, NW, N1, N2,
// N3, NE, E2, SE (learner feedback of 3 December, decision 256: E1 gone, N3 added between N2
// and NE). Each has the checkpoint down the road in each direction, if there is one:
//
//   NW — N1 — N2 — N3 — NE
//    |                   |
//   W2                   |
//    |                  E2
//   W1                   |
//    |                   |
//   SW ——— S2 ——— S1 ——— SE
//
export type Dir = 'N' | 'E' | 'S' | 'W';
export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];
export const DIR_NAMES: Readonly<Record<Dir, string>> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

export const CHECKPOINTS = [
  'S1',
  'S2',
  'SW',
  'W1',
  'W2',
  'NW',
  'N1',
  'N2',
  'N3',
  'NE',
  'E2',
  'SE',
] as const;
export type Checkpoint = (typeof CHECKPOINTS)[number];

/** Where each checkpoint is drawn on the map: x from west to east, y from south to north. */
export const POSITION: Readonly<Record<Checkpoint, [number, number]>> = {
  S1: [8 / 3, 0],
  S2: [4 / 3, 0],
  SW: [0, 0],
  W1: [0, 1],
  W2: [0, 2],
  NW: [0, 3],
  N1: [1, 3],
  N2: [2, 3],
  N3: [3, 3],
  NE: [4, 3],
  E2: [4, 1.5],
  SE: [4, 0],
};

/** The checkpoint down the road in each direction; none where no road leads. */
export const ROADS: Readonly<Record<Checkpoint, Partial<Record<Dir, Checkpoint>>>> = {
  S1: { W: 'S2', E: 'SE' },
  S2: { W: 'SW', E: 'S1' },
  SW: { N: 'W1', E: 'S2' },
  W1: { S: 'SW', N: 'W2' },
  W2: { S: 'W1', N: 'NW' },
  NW: { S: 'W2', E: 'N1' },
  N1: { W: 'NW', E: 'N2' },
  N2: { W: 'N1', E: 'N3' },
  N3: { W: 'N2', E: 'NE' },
  NE: { W: 'N3', S: 'E2' },
  E2: { N: 'NE', S: 'SE' },
  SE: { N: 'E2', W: 'S1' },
};

/** Walking from one checkpoint to the next takes this long, in the walk's time. */
export const MINUTES_PER_STEP = 3;

export interface Place {
  at: Checkpoint;
  facing: Dir;
}

/**
 * The walk starts at S1, stepping out of the house to the street, so facing south (learner
 * feedback of 1 December, decision 236); it ends back at S1, facing the house, north.
 */
export const START: Place = { at: 'S1', facing: 'S' };
export const HOME: Place = { at: 'S1', facing: 'N' };
export const atHome = (p: Place) => p.at === HOME.at && p.facing === HOME.facing;

/** Walking from one stop to the next takes this long in real time, the clock running fast. */
export const WALK_MS = 10_000;

/** The checkpoint ahead, if a road leads that way. */
export function ahead(p: Place): Checkpoint | null {
  return ROADS[p.at]?.[p.facing] ?? null;
}

export const forward = (p: Place): Place | null => {
  const next = ahead(p);
  return next ? { ...p, at: next } : null;
};

const turnBy = (d: Dir, by: number): Dir => DIRS[(DIRS.indexOf(d) + by + 4) % 4]!;
export const turnLeft = (p: Place): Place => ({ ...p, facing: turnBy(p.facing, -1) });
export const turnRight = (p: Place): Place => ({ ...p, facing: turnBy(p.facing, 1) });
export const turnAround = (p: Place): Place => ({ ...p, facing: turnBy(p.facing, 2) });

/** Who sits at a checkpoint's roadside, and on which side, by the direction to face them. */
export interface Scene {
  at: Checkpoint;
  people: 1 | 2;
  /** Dressed as many Muslims in Nyamirambo are: a kufi cap and a kanzu. */
  muslim: boolean;
  side: Dir;
  /** A woman selling fruit and vegetables (decision 238), not men sitting. */
  seller?: boolean;
}

/**
 * The people of the walk, fixed so the photos made for them stay right: everyone but the start
 * has someone. One man at six, two at five (about half each); three of the eleven, about 30%,
 * look Muslim; the others show no religion. They sit on the side of the road away from the road
 * ahead, to be turned to.
 */
export const SCENES: readonly Scene[] = [
  // Across the street from the house: a woman selling fruit and vegetables (decision 238).
  { at: 'S1', people: 1, muslim: false, side: 'S', seller: true },
  { at: 'S2', people: 1, muslim: false, side: 'S' },
  { at: 'SW', people: 2, muslim: false, side: 'W' },
  { at: 'W1', people: 1, muslim: true, side: 'W' },
  { at: 'W2', people: 2, muslim: false, side: 'E' },
  { at: 'NW', people: 1, muslim: false, side: 'N' },
  { at: 'N1', people: 2, muslim: true, side: 'N' },
  { at: 'N2', people: 1, muslim: false, side: 'S' },
  { at: 'N3', people: 1, muslim: false, side: 'N' },
  { at: 'NE', people: 2, muslim: false, side: 'E' },
  { at: 'E2', people: 2, muslim: true, side: 'W' },
  { at: 'SE', people: 1, muslim: false, side: 'S' },
];

export const sceneAt = (c: Checkpoint): Scene | null => SCENES.find((s) => s.at === c) ?? null;

/** Where the people are from where the learner stands: ahead, right, behind or left. */
export function sideOf(p: Place, s: Scene): 'ahead' | 'right' | 'behind' | 'left' {
  const turns = (DIRS.indexOf(s.side) - DIRS.indexOf(p.facing) + 4) % 4;
  return (['ahead', 'right', 'behind', 'left'] as const)[turns]!;
}

export type Period = 'morning' | 'afternoon' | 'evening';

/** The part of the day at a time in minutes after midnight. */
export function periodAt(minutes: number): Period {
  const h = Math.floor((((minutes % 1440) + 1440) % 1440) / 60);
  return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
}

/** What the people say first as the learner arrives: good morning, or good afternoon/evening. */
export const greetingAt = (minutes: number) =>
  periodAt(minutes) === 'morning' ? 'Mwaramutse.' : 'Mwiriwe.';

/** "09:05" from minutes after midnight. */
export function clockText(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes after midnight from "09:05"; null when it isn't a time. */
export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/**
 * The walk's clock: it runs in real time from the start time chosen, jumps MINUTES_PER_STEP for
 * every step walked, and stops while the learner writes a missing answer.
 */
export interface WalkClock {
  /** The walk's time, in minutes after midnight, when it was last started or stopped. */
  base: number;
  /** When it last started running, epoch ms; null while stopped. */
  since: number | null;
}

export const startClock = (minutes: number, now: number): WalkClock => ({
  base: minutes,
  since: now,
});
export const clockAt = (c: WalkClock, now: number) =>
  c.base + (c.since === null ? 0 : (now - c.since) / 60_000);
export const stopClock = (c: WalkClock, now: number): WalkClock => ({
  base: clockAt(c, now),
  since: null,
});
export const runClock = (c: WalkClock, now: number): WalkClock =>
  c.since === null ? { ...c, since: now } : c;
export const addMinutes = (c: WalkClock, minutes: number): WalkClock => ({
  ...c,
  base: c.base + minutes,
});

/**
 * The prompt for Gemini to put the people into the photo of a checkpoint facing them: Rwandan
 * locals sitting on the sidewalk, in the photo's own light and perspective.
 */
export function scenePrompt(s: Scene): string {
  if (s.seller)
    return [
      `Edit this street photo from Nyamirambo, Kigali (checkpoint ${s.at}, facing ${DIR_NAMES[s.side]}).`,
      'Add one Rwandan woman, a local market seller, sitting on a low stool on the sidewalk close to the camera, behind a mat and woven baskets of fresh avocados, oranges, tomatoes, bananas and onions, with a few sacks folded beside her.',
      'She wears a colourful kitenge wrap and a headscarf, and looks up at the viewer with a friendly smile, as if about to greet a customer.',
      'Match the photo’s light, shadows, colours and perspective so she looks photographed there; realistic, natural proportions; keep everything else in the photo unchanged.',
    ].join(' ');
  const who = s.people === 1 ? 'one Rwandan man' : 'two Rwandan men';
  const dress = s.muslim
    ? `${s.people === 1 ? 'He wears' : 'They wear'} a white kufi cap and a long kanzu, as many Muslim men in Nyamirambo do`
    : `${s.people === 1 ? 'He wears' : 'They wear'} everyday clothes, with nothing that shows a religion`;
  return [
    `Edit this street photo from Nyamirambo, Kigali (checkpoint ${s.at}, facing ${DIR_NAMES[s.side]}).`,
    `Add ${who}, local residents, sitting on the edge of the sidewalk close to the camera, relaxed and friendly, looking towards the viewer as if about to greet them.`,
    `${dress}.`,
    'Match the photo’s light, shadows, colours and perspective so they look photographed there; realistic, natural proportions; keep everything else in the photo unchanged.',
  ].join(' ');
}
