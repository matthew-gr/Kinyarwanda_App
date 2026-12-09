import { describe, expect, it } from 'vitest';
import { readProgressFile } from './backup';

describe('reading a progress file (decision 283)', () => {
  it('takes a file from this app, with missing tables empty', () => {
    const file = readProgressFile(
      JSON.stringify({ app: 'kinyarwanda', version: '0.60.0', tables: { stories: [{ id: 's' }] } }),
    );
    expect(typeof file).toBe('object');
    if (typeof file === 'string') return;
    expect(file.tables.stories).toEqual([{ id: 's' }]);
    expect(file.tables.review_items).toEqual([]);
  });

  it('turns away anything else', () => {
    expect(readProgressFile('not json')).toMatch(/can’t be read/);
    expect(readProgressFile('{"app":"other","tables":{}}')).toMatch(/from this app/);
    expect(readProgressFile('{"app":"kinyarwanda","tables":{"stories":[1]}}')).toMatch(/stories/);
  });
});
