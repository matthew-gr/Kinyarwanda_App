-- Decision 233: where a story's recording splits into its sentences, set by hand in debug mode.
-- Shares of the recording, 0 to 1, one between each two sentences; null for the estimate by
-- length. The learner may change it on their own story, like their reading progress.

alter table public.stories add column splits real[];
grant update (splits) on public.stories to authenticated;
