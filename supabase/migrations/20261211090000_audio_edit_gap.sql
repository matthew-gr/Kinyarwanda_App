-- A piece taken out of the middle of a cut recording (decision 292): its start and end, in
-- seconds of what it was cut from, so the next edit opens on it again.
alter table public.audio_edits
  add column if not exists gap_start real,
  add column if not exists gap_end real;
