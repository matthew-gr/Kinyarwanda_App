-- Decision 299 (learner feedback of 21 December: "permission denied for table item_forms"):
-- the audio editor points a form or number at its cut recording, but audio_path was never in
-- the column grants, so saving a cut always failed. The policies already limit changes to
-- admins; this grant only lets those changes touch audio_path.
grant update (audio_path) on public.item_forms to authenticated;
grant update (audio_path) on public.number_phrases to authenticated;
