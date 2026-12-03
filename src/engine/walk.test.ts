import { describe, expect, it } from 'vitest';
import {
  addMinutes,
  ahead,
  CHECKPOINTS,
  clockAt,
  clockText,
  DIRS,
  forward,
  greetingAt,
  parseClock,
  periodAt,
  POSITION,
  runClock,
  SCENES,
  scenePrompt,
  sideOf,
  START,
  atHome,
  startClock,
  stopClock,
  turnAround,
  turnLeft,
  turnRight,
  type Place,
} from './walk';
import { DEFAULT_RULES, editDistance, findRule, fit, normalise, type WalkRule } from './walkRules';

describe('the walk round the square', () => {
  it('goes clockwise from S1 back to S1, turning left at each corner', () => {
    let p: Place = turnRight(START);
    const seen: string[] = [p.at];
    for (let i = 0; i < 12; i++) {
      if (!ahead(p)) p = turnRight(p);
      p = forward(p)!;
      seen.push(p.at);
    }
    expect(seen).toEqual([...CHECKPOINTS, 'S1']);
  });
  it('puts N3 between N2 and NE, with no E1, and every road goes both ways (decision 256)', () => {
    expect(CHECKPOINTS).not.toContain('E1');
    expect(forward({ at: 'N2', facing: 'E' })?.at).toBe('N3');
    expect(forward({ at: 'N3', facing: 'E' })?.at).toBe('NE');
    expect(forward({ at: 'NE', facing: 'S' })?.at).toBe('E2');
    for (const c of CHECKPOINTS)
      for (const d of DIRS) {
        const next = forward({ at: c, facing: d });
        if (next) expect(forward(turnAround(next))?.at, `${c} ${d}`).toBe(c);
      }
  });
  it('has no road off the square', () => {
    expect(forward({ at: 'S1', facing: 'N' })).toBeNull();
    expect(forward({ at: 'S1', facing: 'S' })).toBeNull();
    expect(forward({ at: 'SW', facing: 'W' })).toBeNull();
    expect(forward({ at: 'SW', facing: 'N' })).toEqual({ at: 'W1', facing: 'N' });
  });
  it('turns left, right and around', () => {
    expect(START.facing).toBe('S');
    expect(turnLeft(START).facing).toBe('E');
    expect(turnRight(START).facing).toBe('W');
    expect(turnAround(START).facing).toBe('N');
    expect(atHome(turnAround(START))).toBe(true);
    expect(atHome(START)).toBe(false);
  });
  it('seats people beside the road, never on it, at every checkpoint', () => {
    expect(SCENES.map((s) => s.at).sort()).toEqual([...CHECKPOINTS].sort());
    // The seller across from the house, and men at the other eleven.
    expect(SCENES.filter((s) => s.seller).map((s) => s.at)).toEqual(['S1']);
    for (const s of SCENES) expect(forward({ at: s.at, facing: s.side }), s.at).toBeNull();
    expect(SCENES.filter((s) => s.people === 1 && !s.seller)).toHaveLength(6);
    expect(SCENES.filter((s) => s.muslim)).toHaveLength(3);
    expect(DIRS).toHaveLength(4);
    expect(Object.keys(POSITION)).toHaveLength(12);
  });
  it('says where the people are from where the learner stands', () => {
    const s = SCENES.find((x) => x.at === 'S2')!; // on the south side
    expect(sideOf({ at: 'S2', facing: 'W' }, s)).toBe('left');
    expect(sideOf({ at: 'S2', facing: 'S' }, s)).toBe('ahead');
    expect(sideOf({ at: 'S2', facing: 'E' }, s)).toBe('right');
  });
  it('writes a prompt for the photo of each scene', () => {
    const muslim = SCENES.find((s) => s.muslim && s.people === 2)!;
    expect(scenePrompt(muslim)).toContain('two Rwandan men');
    expect(scenePrompt(muslim)).toContain('kufi');
    expect(scenePrompt(SCENES.find((x) => x.at === 'S2')!)).toContain(
      'nothing that shows a religion',
    );
    expect(scenePrompt(SCENES.find((x) => x.seller)!)).toContain('woman');
  });
});

describe('the walk’s clock', () => {
  it('runs in real time, jumps for each step, and stops', () => {
    let c = startClock(9 * 60, 0);
    expect(clockAt(c, 60_000)).toBe(541);
    c = addMinutes(c, 3);
    expect(clockAt(c, 60_000)).toBe(544);
    c = stopClock(c, 120_000);
    expect(clockAt(c, 999_999)).toBe(545);
    c = runClock(c, 1_000_000);
    expect(clockAt(c, 1_060_000)).toBe(546);
  });
  it('reads and writes times, and knows the part of the day', () => {
    expect(parseClock('7:30')).toBe(450);
    expect(parseClock('24:00')).toBeNull();
    expect(clockText(450)).toBe('07:30');
    expect(clockText(1440 + 5)).toBe('00:05');
    expect(periodAt(11 * 60 + 59)).toBe('morning');
    expect(periodAt(12 * 60)).toBe('afternoon');
    expect(periodAt(18 * 60)).toBe('evening');
    expect(greetingAt(8 * 60)).toBe('Mwaramutse.');
    expect(greetingAt(15 * 60)).toBe('Mwiriwe.');
  });
});

describe('the rules of a conversation', () => {
  const rules: WalkRule[] = DEFAULT_RULES.map((r, i) => ({ ...r, id: String(i) }));
  it('matches with leeway: case, punctuation, accents, extra words and typos', () => {
    expect(normalise('  Mwiriwe, NEZA! ')).toBe('mwiriwe neza');
    expect(editDistance('mwiriwe', 'mwirwe')).toBe(1);
    expect(findRule(rules, 'mwiriwe!', 'afternoon')?.reply).toBe('Mwiriwe neza! Amakuru?');
    expect(findRule(rules, 'Mwiriwe neza', 'afternoon')?.when).toBe('Mwiriwe');
    expect(findRule(rules, 'mwirwe', 'evening')?.when).toBe('Mwiriwe');
    expect(findRule(rules, 'Nitwa Jonathan', 'morning')?.reply).toBe('Nishimiye kukumenya.');
    expect(findRule(rules, 'Ni meza cyane', 'morning')?.reply).toBe('Imana ishimwe! Ugiye he?');
    expect(findRule(rules, 'Ndashaka amazi', 'morning')).toBeNull();
  });
  it('answers by the time of day where a rule says so', () => {
    expect(findRule(rules, 'Mwaramutse', 'morning')?.reply).toBe('Mwaramutse! Amakuru?');
    expect(findRule(rules, 'Mwaramutse', 'afternoon')?.reply).toContain('Mwiriwe!');
    expect(
      fit({ id: 'x', when: 'Mwaramutse', reply: '', period: 'morning' }, 'mwaramutse', 'evening'),
    ).toBe(0);
  });
  it('prefers the same words to a looser match', () => {
    const two: WalkRule[] = [
      { id: 'a', when: 'Ni meza', reply: 'A' },
      { id: 'b', when: 'Ni meza cyane', reply: 'B' },
    ];
    expect(findRule(two, 'ni meza', 'morning')?.id).toBe('a');
    expect(findRule(two, 'ni meza cyane', 'morning')?.id).toBe('b');
  });
});
