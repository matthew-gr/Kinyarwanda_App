-- The Nyamirambo walk's photos (decision 256): four a checkpoint, one for each direction, in a
-- private bucket only admins can read, so they're downloaded only on admin devices and shown
-- only in debug mode until the people are drawn into them. Named <checkpoint>-<N|E|S|W>.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('walk-photos', 'walk-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Admins read walk photos" on storage.objects for select to authenticated
  using (bucket_id = 'walk-photos' and (select public.is_admin()));
create policy "Admins add walk photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'walk-photos' and (select public.is_admin()));
create policy "Admins replace walk photos" on storage.objects for update to authenticated
  using (bucket_id = 'walk-photos' and (select public.is_admin()));
