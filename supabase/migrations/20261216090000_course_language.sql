-- Decision 296: a second course language, Swahili, beside Kinyarwanda.
--
-- Every row of the course, and of each learner's progress in it, now says which language it is
-- in. Existing rows are all Kinyarwanda ('rw'). The app says which course it runs in with a
-- request header, x-course-language, sent only by a Swahili device; no header means
-- Kinyarwanda, so every build from before this migration keeps seeing exactly what it saw.
--
-- Reading: each table's read rule keeps to the request's language, so a Kinyarwanda device never
-- downloads a Swahili word or answer, and a Swahili device never downloads a Kinyarwanda one.
-- Writing: the column's default is the request's language, so a new answer, score, own word,
-- story or (for an admin) course row is marked with the course it was made in, without the app
-- having to send the column. Server functions use the service role and are not filtered; what
-- they insert is Kinyarwanda unless they say otherwise.
--
-- Shared by both languages: profiles (name, picture, daily goal), activity_days (time spent),
-- reminders, invites, members, feedback and reports.

create function public.course_language() returns text
  language sql
  stable
  set search_path = ''
as $$
  select case
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json
      ->> 'x-course-language'
    when 'sw' then 'sw'
    else 'rw'
  end
$$;

comment on function public.course_language() is
  'The course language of the request: sw when the x-course-language header says so, else rw (decision 296).';

grant execute on function public.course_language() to anon, authenticated;

-- The column, Kinyarwanda for every existing row; new rows take the request's language.
do $$
declare
  t text;
begin
  foreach t in array array[
    'items', 'item_forms', 'number_phrases', 'answer_events', 'drill_scores', 'my_words',
    'stories'
  ] loop
    execute format(
      'alter table public.%I add column language text not null default %L
         constraint %I check (language in (%L, %L))',
      t, 'rw', t || '_language_check', 'rw', 'sw'
    );
    execute format(
      'alter table public.%I alter column language set default public.course_language()', t
    );
  end loop;
end
$$;

-- Course downloads ask for rows changed since a time, in one language.
create index items_language_updated on public.items (language, updated_at, id);
create index item_forms_language_updated on public.item_forms (language, updated_at, id);

-- Read rules, now in the request's language.
drop policy "Everyone reads the course" on public.items;
create policy "Everyone reads the course in their language" on public.items
  for select to anon, authenticated
  using (language = (select public.course_language()));

drop policy "Everyone reads the forms" on public.item_forms;
create policy "Everyone reads the forms in their language" on public.item_forms
  for select to anon, authenticated
  using (language = (select public.course_language()));

drop policy "Everyone reads the numbers" on public.number_phrases;
create policy "Everyone reads the numbers in their language" on public.number_phrases
  for select to anon, authenticated
  using (language = (select public.course_language()));

drop policy "Learners read their own answers" on public.answer_events;
create policy "Learners read their own answers in their language" on public.answer_events
  for select to authenticated
  using ((select auth.uid()) = user_id and language = (select public.course_language()));

drop policy "Learners read their own scores" on public.drill_scores;
create policy "Learners read their own scores in their language" on public.drill_scores
  for select to authenticated
  using ((select auth.uid()) = user_id and language = (select public.course_language()));

drop policy "Learners read their own words" on public.my_words;
create policy "Learners read their own words in their language" on public.my_words
  for select to authenticated
  using (user_id = (select auth.uid()) and language = (select public.course_language()));

drop policy "Learners read their own stories" on public.stories;
create policy "Learners read their own stories in their language" on public.stories
  for select to authenticated
  using ((select auth.uid()) = user_id and language = (select public.course_language()));
