import { describe, expect, it } from 'vitest';
import {
  courseLanguage,
  DRAFT_LANGUAGES,
  hasFeature,
  LANGUAGES,
  moduleAvailable,
  otherLanguages,
  perLanguageKey,
} from './language';
import { withCourseLanguage } from './supabase';

describe('course language (decision 296)', () => {
  it('is Kinyarwanda when nothing is saved, in the database the app always used', () => {
    expect(courseLanguage).toBe('rw');
    expect(LANGUAGES.rw.dbName).toBe('kinyarwanda');
    expect(LANGUAGES.sw.dbName).not.toBe(LANGUAGES.rw.dbName);
  });

  it('keeps Kinyarwanda’s device keys and gives Swahili its own', () => {
    expect(perLanguageKey('kinyarwanda.repeats', 'rw')).toBe('kinyarwanda.repeats');
    expect(perLanguageKey('kinyarwanda.repeats', 'sw')).toBe('kinyarwanda.repeats.sw');
  });

  it('gives Kinyarwanda every module and Swahili those that work on any course', () => {
    for (const title of ['Learn', 'Review', 'Quick Recall', 'Verb Builder', 'Nyamirambo Walk'])
      expect(moduleAvailable(title, 'rw')).toBe(true);
    for (const title of ['Learn', 'Review', 'Quick Recall', 'Verb Builder'])
      expect(moduleAvailable(title, 'sw')).toBe(true);
    for (const title of ['Speed Speaking', 'Noun Classes', 'Stories', 'Conversations'])
      expect(moduleAvailable(title, 'sw')).toBe(false);
    expect(hasFeature('placement', 'sw')).toBe(true);
    expect(hasFeature('placement', 'rw')).toBe(true);
  });

  it('gives only Swahili Kinyarwanda Cousins (decision 315)', () => {
    expect(moduleAvailable('Kinyarwanda Cousins', 'sw')).toBe(true);
    expect(moduleAvailable('Kinyarwanda Cousins', 'rw')).toBe(false);
  });
});

describe('the language choice (decision 297)', () => {
  it('offers the other language, and marks Swahili as an unchecked draft', () => {
    expect(otherLanguages('rw').map((l) => l.code)).toEqual(['sw']);
    expect(otherLanguages('sw').map((l) => l.code)).toEqual(['rw']);
    expect(DRAFT_LANGUAGES.has('sw')).toBe(true);
    expect(DRAFT_LANGUAGES.has('rw')).toBe(false);
  });
});

describe('the course language header', () => {
  const recorder = () => {
    const seen: { url: string; header: string | null }[] = [];
    const base: typeof fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      seen.push({ url, header: new Headers(init?.headers).get('x-course-language') });
      return Promise.resolve(new Response('[]'));
    };
    return { seen, base };
  };

  it('goes to the database API only, and only from a Swahili device', async () => {
    const { seen, base } = recorder();
    const sw = withCourseLanguage('sw', base);
    await sw('https://x.supabase.co/rest/v1/items?select=*', {
      headers: { apikey: 'k', Authorization: 'Bearer t' },
    });
    await sw('https://x.supabase.co/functions/v1/feedback', { method: 'POST' });
    await sw('https://x.supabase.co/auth/v1/token', { method: 'POST' });
    expect(seen.map((s) => s.header)).toEqual(['sw', null, null]);

    const rw = withCourseLanguage('rw', base);
    expect(rw).toBe(base);
  });

  it('keeps the request’s other headers', async () => {
    let got: Headers | null = null;
    const sw = withCourseLanguage('sw', (_input, init) => {
      got = new Headers(init?.headers);
      return Promise.resolve(new Response('[]'));
    });
    await sw('https://x.supabase.co/rest/v1/answer_events', {
      headers: { apikey: 'k', Prefer: 'return=minimal' },
    });
    expect(got!.get('apikey')).toBe('k');
    expect(got!.get('prefer')).toBe('return=minimal');
    expect(got!.get('x-course-language')).toBe('sw');
  });
});
