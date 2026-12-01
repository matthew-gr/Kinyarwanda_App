import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, type WalkRule } from '../engine/walkRules';
import { mergeDrafts } from './walkRules';

describe('the rules on this device', () => {
  it('starts from the drafts, follows unchanged ones, keeps changed ones, and leaves removed ones out', () => {
    expect(mergeDrafts(null, [])).toHaveLength(DEFAULT_RULES.length);
    const stored: WalkRule[] = [
      { id: 'draft-0', when: 'old', reply: 'old', draft: true },
      { id: 'draft-1', when: 'mine', reply: 'mine', draft: false },
      { id: 'own', when: 'Ndashaka amazi', reply: 'Amazi ari hano.' },
    ];
    const merged = mergeDrafts(stored, ['draft-2']);
    expect(merged.find((r) => r.id === 'draft-0')!.when).toBe(DEFAULT_RULES[0]!.when);
    expect(merged.find((r) => r.id === 'draft-1')!.when).toBe('mine');
    expect(merged.some((r) => r.id === 'own')).toBe(true);
    expect(merged.some((r) => r.id === 'draft-2')).toBe(false);
    expect(merged).toHaveLength(DEFAULT_RULES.length);
  });
});
