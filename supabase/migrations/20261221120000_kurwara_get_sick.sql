-- Learner feedback of 21 December 2026: kurwara wasn't found by "to get sick" in "Mixed it up
-- with another word?" (decision 301). Its meaning names the everyday wording too. Updating
-- restamps updated_at.
update public.items
set en = 'to fall ill, to be ill, to get sick, to be sick'
where id = '3efee26b-b82d-48d9-8b41-e3beb32d474b';
