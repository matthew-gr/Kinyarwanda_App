-- Decision 225: the two past tenses labelled as the learner asked (30 November 2026): -a- is
-- "recently" (nakinnye), -ara- is "a long time ago" (narakinnye). Updating restamps updated_at
-- (stamp_content), so every device picks the new English up.

update public.item_forms set en = replace(en, '(earlier today)', '(recently)') where en like '%(earlier today)%';

update public.item_forms set en = replace(en, '(before today)', '(a long time ago)') where en like '%(before today)%'
