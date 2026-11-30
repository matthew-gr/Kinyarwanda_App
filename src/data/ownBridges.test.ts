import { describe, expect, it } from 'vitest';
import { getOwnBridge, MAX_OWN_BRIDGE, onOwnBridges, setOwnBridge } from './ownBridges';

describe('own memory bridges', () => {
  it('saves, replaces and removes a bridge, and tells listeners', () => {
    let calls = 0;
    const off = onOwnBridges(() => calls++);
    setOwnBridge('a', '  A house in the zoo. ');
    expect(getOwnBridge('a')).toBe('A house in the zoo.');
    setOwnBridge('a', 'Another one.');
    expect(getOwnBridge('a')).toBe('Another one.');
    setOwnBridge('a', '   ');
    expect(getOwnBridge('a')).toBeUndefined();
    off();
    expect(calls).toBe(3);
  });

  it('keeps a bridge to its longest length', () => {
    setOwnBridge('b', 'x'.repeat(MAX_OWN_BRIDGE + 10));
    expect(getOwnBridge('b')).toHaveLength(MAX_OWN_BRIDGE);
  });
});
