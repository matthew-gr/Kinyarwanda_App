-- Decision 285: 🫘 comes back on the bean words (Jonathan, 10 December 2026: "Keep the beans
-- emoji"). Beans are a staple; decision 282 had taken it off for showing as a box on phones
-- older than Unicode 14.
update public.items
set emoji = '🫘'
where id in (
  '7b642de2-2e47-4b2e-b83e-3337259d6979',
  'a9fa8911-0310-47cf-8cf1-6e1b76b97493',
  'b2f56b75-6aa7-47bf-9fb8-c9899d2e116f'
);
