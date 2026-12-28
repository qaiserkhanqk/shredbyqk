-- Rollback of supabase/migrations/20261220_prelaunch_integrity.sql (20 Dec 2026). Restores the 19 Dec definitions.
-- Drops the coach "received" marks and the deleted-set archive (their audit rows go with them: export first if needed).
drop trigger if exists sessions_soft_delete on public.sessions;
drop function if exists public.sessions_soft_delete();
drop function if exists public.restore_set(timestamptz, text);
drop trigger if exists sessions_archive on public.sessions;
drop function if exists public.sessions_archive();
drop table if exists public.session_archive;
create or replace function public.sessions_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('shred.sync_sets', true), '') = 'on' then return new; end if;
  if old.deleted_at is not null then new.deleted_at := old.deleted_at; end if;
  if new.rev is not distinct from old.rev then new.rev := old.rev + 1; end if;
  return new;
end $$;
drop trigger if exists messages_receipts on public.messages;
drop function if exists public.messages_receipts();
drop function if exists public.ack_review(uuid, text, int);
drop table if exists public.review_acks;
