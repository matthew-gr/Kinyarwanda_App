-- Verb Builder level 7 (decision 322): whom at other times. The account's level may reach 7.
alter table public.profiles drop constraint profiles_verb_level_check;
alter table public.profiles add constraint profiles_verb_level_check
  check (verb_level between 1 and 7);
