-- Decision 228: the audio editor. Admins may upload a cut recording to the public audio bucket,
-- under edited/ only; the form is then pointed at it (item_forms already lets admins change
-- forms). Everyone can already read the bucket, as it is public.

create policy "Admins upload edited recordings" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'audio'
    and (storage.foldername(name))[1] = 'edited'
    and (select public.is_admin())
  )
