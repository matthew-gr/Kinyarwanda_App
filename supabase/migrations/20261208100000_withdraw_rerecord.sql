-- Withdrawing a re-record request (decision 263; learner feedback of 8 December): once the
-- recording is marked as right after all, its open request leaves the queue, so no paid
-- re-recording is made for it. Only the one who asked, or an admin, can withdraw it.
alter table public.audio_requests drop constraint if exists audio_requests_status_check;
alter table public.audio_requests add constraint audio_requests_status_check
  check (status in ('requested', 'queued', 'done', 'rejected', 'withdrawn'));

create or replace function public.withdraw_rerecord(p_form uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    update public.audio_requests
    set status = 'withdrawn', decided_at = now(), decided_by = auth.uid()
    where form_id = p_form
      and status in ('requested', 'queued')
      and (requested_by = auth.uid() or (select public.is_admin()))
    returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on function public.withdraw_rerecord(uuid) from public, anon;
grant execute on function public.withdraw_rerecord(uuid) to authenticated;
