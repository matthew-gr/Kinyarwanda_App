import { describe, expect, it } from 'vitest';
import {
  accepts,
  choices,
  dealRole,
  levelKey,
  levelTurns,
  LEVELS,
  normalize,
  roleText,
  tiles,
  TRACKS,
} from './conversation';
import { createSeededRng } from './random';

describe('Conversations (decision 215)', () => {
  it('has levels that go from picking to building to typing a reply', () => {
    expect(LEVELS.map((l) => l.mode)).toEqual([
      'choose',
      'choose',
      'build',
      'build',
      'type',
      'type',
      'type',
      'type',
      'type',
      'type',
    ]);
    expect(LEVELS.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('fills every slot from the role', () => {
    for (let seed = 1; seed < 20; seed++) {
      const role = dealRole(createSeededRng(seed));
      expect(role.name).not.toBe(role.otherName);
      expect(role.place).not.toBe(role.otherPlace);
      for (const level of TRACKS.flatMap((x) => x.levels))
        for (const t of levelTurns(level, role))
          for (const text of [t.them, t.themEn, t.replyEn, ...t.replies, ...t.wrong])
            expect(text).not.toMatch(/[{}]/);
    }
  });

  it('never offers a wrong reply that would be accepted', () => {
    const role = dealRole(createSeededRng(5));
    for (const level of TRACKS.flatMap((x) => x.levels))
      for (const t of levelTurns(level, role)) {
        for (const w of t.wrong) expect(accepts(t, w)).toBe(false);
        // Three different replies to pick from.
        expect(new Set(choices(t, createSeededRng(1)).map(normalize)).size).toBe(3);
      }
  });

  it('accepts a reply whatever its capitals, punctuation and apostrophes', () => {
    const role = dealRole(createSeededRng(2));
    const [first] = levelTurns(LEVELS[2]!, role);
    expect(accepts(first!, `nitwa ${role.name.toLowerCase()}`)).toBe(true);
    expect(accepts(first!, `Nitwa ${role.otherName}.`)).toBe(false);
    expect(normalize('Ak’imuhana!')).toBe("ak'imuhana");
  });

  it('builds a reply from its own tiles, with two more that don’t belong', () => {
    const rng = createSeededRng(9);
    const role = dealRole(rng);
    for (const t of levelTurns(LEVELS[3]!, role)) {
      const own = t.replies[0]!.split(' ');
      const all = tiles(t, rng);
      expect(all.length).toBeGreaterThanOrEqual(own.length);
      expect(own.every((w) => all.includes(w))).toBe(true);
      expect(accepts(t, own.join(' '))).toBe(true);
    }
    const c = choices(levelTurns(LEVELS[0]!, role)[0]!, rng);
    expect(c).toHaveLength(3);
  });
});

describe('more tracks (decision 220)', () => {
  it('has proverb and evangelist tracks that also go from picking to typing', () => {
    expect(TRACKS.map((t) => t.id)).toEqual(['everyday', 'proverbs', 'evangelist']);
    for (const t of TRACKS.slice(1)) {
      expect(t.levels.map((l) => l.mode)).toEqual(['choose', 'choose', 'build', 'type']);
    }
  });

  it('answers a situation with a proverb, and finishes a proverb started', () => {
    const role = dealRole(createSeededRng(3));
    const [first] = levelTurns(TRACKS[1]!.levels[0]!, role);
    expect(first!.replies[0]).toBe('Inkingi imwe ntigera inzu.');
    const [ending] = levelTurns(TRACKS[1]!.levels[3]!, role);
    expect(ending!.them).toBe('Inkingi imwe …');
    expect(accepts(ending!, 'ntigera inzu')).toBe(true);
  });

  it('keeps everyday scores where they were', () => {
    expect(levelKey('everyday', 3)).toBe('3');
    expect(levelKey('proverbs', 3)).toBe('proverbs:3');
  });
});

describe('the role card', () => {
  const role = dealRole(createSeededRng(1));
  it('shows only the facts a level uses, and nothing for one that uses none', () => {
    for (const track of TRACKS)
      for (const level of track.levels) {
        const text = roleText(role, level);
        const lines = level.turns
          .flatMap((t) => [t.them, t.themEn, t.replyEn, ...t.replies])
          .join(' ');
        expect(text.includes(role.item.en), `${track.id} ${level.number}`).toBe(
          lines.includes('{item'),
        );
        expect(text.includes(role.name), `${track.id} ${level.number}`).toBe(
          lines.includes('{name}'),
        );
      }
    // The greetings level asks for nothing on the card.
    expect(roleText(role, LEVELS[0]!)).toBe('');
  });
  it('without a level, shows every fact', () => {
    expect(roleText(role)).toContain(role.name);
    expect(roleText(role)).toContain(role.item.en);
  });
});
