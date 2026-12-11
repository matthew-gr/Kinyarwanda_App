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

  it('still marks the number when the noun has no prefix to show', () => {
    const words = phraseParts('karoti eshatu', {
      shown: 'karoti',
      base: 'karoti',
      nounClass: '9/10',
    })!;
    expect(words[1]!.parts[0]).toEqual({ text: 'e', role: 'prefix' });
    expect(words[1]!.colour).not.toBeNull();
  });
});
