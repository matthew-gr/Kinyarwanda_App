-- The Nyamirambo walk's sounds (decision 257): a street recording for each stretch of the
-- square, played behind the walk. Private and for admins only, like the photos (decision 256).
-- Named after the checkpoints they cover, such as N1_N2_N3.m4a.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('walk-sounds', 'walk-sounds', false, 10485760, array['audio/mp4'])
on conflict (id) do nothing;

create policy "Admins read walk sounds" on storage.objects for select to authenticated
  using (bucket_id = 'walk-sounds' and (select public.is_admin()));
create policy "Admins add walk sounds" on storage.objects for insert to authenticated
  with check (bucket_id = 'walk-sounds' and (select public.is_admin()));
create policy "Admins replace walk sounds" on storage.objects for update to authenticated
  using (bucket_id = 'walk-sounds' and (select public.is_admin()));
