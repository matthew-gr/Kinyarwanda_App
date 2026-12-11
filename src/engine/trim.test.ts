import { describe, expect, it } from 'vitest';
import { cut, cutOut, peaks, soundBounds, wav } from './trim';

const RATE = 1000;
/** 1 s of silence, 1 s of a loud tone, 1 s of silence. */
const clip = () => {
  const s = new Float32Array(3 * RATE);
  for (let i = RATE; i < 2 * RATE; i++) s[i] = 0.8 * Math.sin(i / 3);
  return s;
};

describe('cutting a recording', () => {
  it('draws peaks per slice', () => {
    const p = peaks(clip(), 3);
    expect(p[0]).toBe(0);
    expect(p[1]).toBeGreaterThan(0.7);
    expect(p[2]).toBe(0);
  });
  it('finds where the sound is, with a margin', () => {
    const { start, end } = soundBounds(clip(), RATE);
    expect(start).toBeGreaterThan(0.85);
    expect(start).toBeLessThan(1);
    expect(end).toBeGreaterThan(2);
    expect(end).toBeLessThan(2.15);
    expect(soundBounds(new Float32Array(10), RATE)).toEqual({ start: 0, end: 0.01 });
  });
  it('cuts the part asked for, fading in and out', () => {
    const pcm = cut(clip(), RATE, 1, 2);
    expect(pcm.length).toBe(RATE);
    expect(pcm[0]).toBe(0);
    expect(pcm[pcm.length - 1]).toBe(0);
    expect(Math.max(...pcm)).toBeGreaterThan(0.7 * 0x7fff);
  });
  it('writes a WAV header for mono 16-bit sound', () => {
    const file = wav(new Int16Array([1, -1]), 24000);
    const v = new DataView(file.buffer);
    expect(String.fromCharCode(...file.slice(0, 4))).toBe('RIFF');
    expect(v.getUint32(24, true)).toBe(24000);
    expect(v.getUint32(40, true)).toBe(4);
    expect(v.getInt16(44, true)).toBe(1);
    expect(file.length).toBe(48);
  });

  it('takes a piece out of the middle (learner feedback)', () => {
    const rate = 1000;
    const samples = new Float32Array(3000).fill(0.5);
    expect(cutOut(samples, rate, 0.5, 2.5, { start: 1, end: 1.5 })).toHaveLength(1500);
    // No piece, or one outside the part kept: the plain cut.
    expect(cutOut(samples, rate, 0.5, 2.5, null)).toHaveLength(2000);
    expect(cutOut(samples, rate, 0.5, 2.5, { start: 0.2, end: 1 })).toHaveLength(2000);
  });
});
