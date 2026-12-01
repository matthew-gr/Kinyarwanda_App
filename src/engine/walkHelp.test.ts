import { describe, expect, it } from 'vitest';
import { ideasFor } from './walkHelp';
import { DEFAULT_RULES, faithRules, isSpiritual, normalise } from './walkRules';

describe('help on the walk', () => {
  it('turns the faith track’s exchanges into rules: your answer, then their next line', () => {
    const rules = faithRules();
    const church = rules.find((r) => r.when === 'Ngiye mu rusengero.')!;
    expect(church.reply).toBe('Urusengero rwawe ruri he?');
    expect(church.whenSpiritual).toBe(true);
    expect(church.replySpiritual).toBe(true);
    // A line with the learner's role in it ({name}) isn't one.
    expect(rules.some((r) => r.when.includes('{'))).toBe(false);
    // Added to the drafts only where the walk's own don't already say it.
    const whens = DEFAULT_RULES.map((r) => normalise(r.when));
    // (Mana, mufashe is the walk's own twice: an open and a closed reply; not a third time.)
    expect(whens.filter((w) => w === normalise('Mana, mufashe'))).toHaveLength(2);
    expect(whens).toContain(normalise('Ngiye mu rusengero.'));
  });
  it('knows a line about faith by its words', () => {
    expect(isSpiritual('Ihangane. Reka nkusengere.')).toBe(true);
    expect(isSpiritual('Yaje kudukiza.')).toBe(true);
    expect(isSpiritual('Ngiye ku isoko.')).toBe(false);
  });
  it('offers two or three things to say to what was just heard', () => {
    expect(ideasFor('Mwiriwe.')).toEqual(['Mwiriwe!', 'Amakuru?', 'Murakoze.']);
    expect(ideasFor('Ugiye he?')).toContain('Ngiye mu rusengero.');
    expect(ideasFor('Usoma Bibiliya?')).toContain('Yego, nsoma Bibiliya buri munsi.');
    expect(ideasFor('Hari ikindi ukeneye?')[0]).toBe('Oya, ni ibyo gusa.');
    expect(ideasFor('Ndashaka amazi')).toEqual(['Amakuru?', 'Murakoze.', 'Murabeho.']);
  });
});
