-- Decision 279: admins can change a card's emoji in the editor. The policies already limit
-- changes to admins; the column grants decide which columns those changes may touch.
grant insert (emoji) on public.items to authenticated;
grant update (emoji) on public.items to authenticated;
