-- Learner feedback of 10 December 2026: kuremera wasn't found by "weigh" in "Mixed it up with
-- another word?". Its meaning names both senses. Updating restamps updated_at.
update public.items
set en = 'to be heavy, to weigh a lot'
where id = '1901caa6-01c6-4902-ad53-b1599a62c8c9';
