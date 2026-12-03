import { describe, expect, it } from 'vitest';
import { CHECKPOINTS } from '../engine/walk';
import { walkSoundName } from './walkPhotos';

describe('the walk’s street sounds (decision 257)', () => {
  it('has a recording for every checkpoint, by the stretch of the square it is on', () => {
    for (const c of CHECKPOINTS) expect(walkSoundName(c), c).not.toBeNull();
    expect(walkSoundName('S1')).toBe('S1_S2');
    expect(walkSoundName('N3')).toBe('N1_N2_N3');
    expect(walkSoundName('NE')).toBe('SE_E2_NE');
    expect(walkSoundName('SW')).toBe('NW_W1_W2_SW');
  });
});
