import { describe, expect, it } from 'vitest';
import { agreementSplit, phraseParts } from './numberAgreement';

describe('Speed Speaking marks the class prefixes', () => {
  it('splits a number word into its agreeing prefix', () => {
    expect(agreementSplit('babiri')).toEqual(['ba', 'biri']);
    expect(agreementSplit('eshatu')).toEqual(['e', 'shatu']);
    expect(agreementSplit('ine')).toEqual(['i', 'ne']);
    expect(agreementSplit('rumwe')).toEqual(['ru', 'mwe']);
    expect(agreementSplit('gatandatu')).toBeNull();
    expect(agreementSplit('icumi')).toBeNull();
  });

  it('marks the noun and the number in the noun’s class colour', () => {
    const words = phraseParts('abantu babiri', {
      shown: 'abantu',
      base: 'umuntu',
      nounClass: '1/2',
    })!;
    expect(words[0]!.parts.find((p) => p.role === 'prefix')?.text).toBe('aba');
    expect(words[1]!.parts).toEqual([
      { text: 'ba', role: 'prefix' },
      { text: 'biri', role: 'other' },
    ]);
    expect(words[1]!.colour).toBe(words[0]!.colour);
    expect(words[0]!.colour).not.toBeNull();
  });
});
