-- Decision 247: fixing a word with something cut off. A batch's whole take is kept, and each
-- clip says where in it it sits, so the editor can widen the cut from the take itself. An edit
-- says what it was cut from: the clip, the clip with its neighbours from the same batch (for
-- clips made before takes were kept), or the take.

alter table public.audio_clips
  add column take_path text,
  add column take_start real,
  add column take_end real;

alter table public.audio_edits
  add column cut_from text not null default 'clip' check (cut_from in ('clip', 'neighbours', 'take')),
  add column cut_paths text[];
