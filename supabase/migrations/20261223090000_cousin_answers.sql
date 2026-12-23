-- Kinyarwanda Cousins (decision 314) records a Swahili word answered right through its
-- Kinyarwanda cousin as a "cousins" answer, so every device replays it straight into Review.
alter table public.answer_events drop constraint answer_events_module_check;
alter table public.answer_events add constraint answer_events_module_check
  check (module in ('learn', 'review', 'placement', 'cousins'));
