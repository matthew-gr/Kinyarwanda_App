-- Decision 235: every cut saved in Fix recordings (decision 228), with the recording it was cut
-- from, so the editor always starts from the original and nothing cut off is lost. Admins only.

create table public.audio_edits (
  id uuid primary key default gen_random_uuid(),
  target text not null check (target in ('item_forms', 'number_phrases')),
  target_id uuid not null,
  -- The recording before any cut; every cut is made from it.
  original_path text not null,
  before_path text not null,
  after_path text not null,
  -- The part of the original kept, in seconds; null when the original was put back.
  cut_start real,
  cut_end real,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index audio_edits_target on public.audio_edits (target_id, created_at desc);

alter table public.audio_edits enable row level security;
create policy "Admins read recording edits" on public.audio_edits for select to authenticated
  using ((select public.is_admin()));
create policy "Admins add recording edits" on public.audio_edits for insert to authenticated
  with check ((select public.is_admin()));
revoke all on public.audio_edits from anon, authenticated;
grant select, insert on public.audio_edits to authenticated;
