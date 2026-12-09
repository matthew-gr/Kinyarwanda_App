-- Decision 282: an emoji check of the whole course (learner feedback of 9 December, after the
-- 🤞 of decision 269). Emoji that mislead (📿 is prayer beads, 💃 isn't intore), carry rude or
-- risky meanings (👌, 🍆, 🥃, 🔪 on "sharp", 🪓 on gutema, a word used in 1994's propaganda, the
-- French flag), or show as a box on older phones (Unicode 14 and 15) are replaced, or removed
-- where no fitting one exists. Updating restamps updated_at, so every device downloads them.
update public.items as i
set emoji = v.emoji
from (values
  ('88cf2e8e-7971-4cf5-bf85-3819af2843a1', null),
  ('23b39d04-b8a6-46bb-a2ab-ba10d252d431', '🥁'),
  ('e659c6dc-296a-4271-afb6-1f76189e3202', '📨'),
  ('afab8cc0-211d-434a-98eb-602d0a133d6c', null),
  ('1c4a6294-7174-4fb5-be81-5e788ac9dea3', '🙂'),
  ('754353b1-7445-438a-96ba-8bcbb38925e2', '💯'),
  ('6c97b64e-3817-41e8-ae49-328448ba0c0e', null),
  ('0b4b07f7-2478-46f9-96cf-b75af35841c1', null),
  ('92f6e840-1b45-40de-955a-3fbf54d8f161', null),
  ('33c4f871-8c42-48d0-91ab-8c939e7e62cd', '📌'),
  ('e7eef949-d906-488c-815b-53b5341b14a6', '💬'),
  ('80b4e888-4c3a-403e-bc99-c574797155f9', null),
  ('0de90d17-440f-4f03-98cd-cac33f77b05e', '💗'),
  ('c7d38424-b8b6-4aa2-8e41-ab226efd81f7', null),
  ('737a571c-285f-4fd1-8459-cffbe11c425f', null),
  ('006bb806-cd52-465b-bb57-601bbf607758', '🐦'),
  ('7b642de2-2e47-4b2e-b83e-3337259d6979', null),
  ('a9fa8911-0310-47cf-8cf1-6e1b76b97493', null),
  ('b2f56b75-6aa7-47bf-9fb8-c9899d2e116f', null),
  ('3ccd5dfb-ae25-476a-bbb5-ead2bf6a64b6', '🫖'),
  ('6e958324-8abd-43dd-b735-b3285ae89f5d', null),
  ('5dd216d3-1853-4fa2-a6a3-00da5bbe28eb', '🐣'),
  ('f50f0b25-89e1-4de8-8621-c07e46867dc2', null),
  ('24bf9a58-a076-431f-83b0-c7941de2b1fb', '🆔'),
  ('854a233d-8b69-47c6-b756-87da5163c5a8', '🚗'),
  ('6677bd72-d76d-422c-9f10-abe83afe4708', '🪵')
) as v(id, emoji)
where i.id = v.id::uuid;
