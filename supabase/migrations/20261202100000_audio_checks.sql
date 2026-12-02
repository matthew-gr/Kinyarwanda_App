-- What each learner said about a recording: it sounds right or wrong (decisions 205 and 250;
-- learner feedback of 2 December: use these marks to cut the wrong ones again). Until now they
-- stayed on the device. The learner keeps their own; admins read them all, to judge cuts by.
create table public.audio_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- An item_forms or number_phrases row.
  form_id uuid not null,
  "check" text not null check ("check" in ('ok', 'wrong')),
  -- The recording that was judged, as it was then: a later cut or a new recording is another.
  audio_path text,
  updated_at timestamptz not null default now(),
  primary key (user_id, form_id)
);
create index audio_checks_form on public.audio_checks (form_id);

alter table public.audio_checks enable row level security;
create policy "Learners read their own audio checks" on public.audio_checks for select
  to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Learners add their own audio checks" on public.audio_checks for insert
  to authenticated with check (user_id = (select auth.uid()));
create policy "Learners change their own audio checks" on public.audio_checks for update
  to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Learners remove their own audio checks" on public.audio_checks for delete
  to authenticated using (user_id = (select auth.uid()));
revoke all on public.audio_checks from anon, authenticated;
grant select, insert, update, delete on public.audio_checks to authenticated;
