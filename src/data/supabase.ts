// The Supabase client, or null when a build has no Supabase settings (.env holds them; delete
// them to build without accounts). The app works fully without it; sync switches off.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { courseLanguage, type CourseLanguage } from './language';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * The course language goes to the database with every request, as `x-course-language`, so its
 * rows (the course, answers, scores, own words) are the only ones read, and new rows are marked
 * with it (decision 293, migration `20261216090000_course_language`). Kinyarwanda sends nothing:
 * the server takes no header to mean Kinyarwanda, as it did for every build before this one.
 * Only the database API gets it: the server functions' CORS rules would refuse an unknown header.
 */
export function withCourseLanguage(
  lang: CourseLanguage,
  base: typeof fetch = (...args) => fetch(...args),
): typeof fetch {
  if (lang === 'rw') return base;
  return (input, init) => {
    const target = input instanceof Request ? input.url : String(input);
    if (!target.includes('/rest/v1/')) return base(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : {}));
    headers.set('x-course-language', lang);
    return base(input, { ...init, headers });
  };
}

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // Kinyarwanda keeps the client's own fetch, as before.
        ...(courseLanguage === 'rw'
          ? {}
          : { global: { fetch: withCourseLanguage(courseLanguage) } }),
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

/**
 * Asks for the course language's rows only, on a table with the language column, in a language
 * other than Kinyarwanda. The server's rules already send only those; asking as well means a
 * server without the column fails the request instead of sending Kinyarwanda rows. Kinyarwanda
 * queries stay as they were, so they work on a server before or after the migration.
 */
export function onlyCourseLanguage<Q>(q: Q): Q {
  if (courseLanguage === 'rw') return q;
  return (q as unknown as { eq: (column: string, value: string) => Q }).eq(
    'language',
    courseLanguage,
  );
}
