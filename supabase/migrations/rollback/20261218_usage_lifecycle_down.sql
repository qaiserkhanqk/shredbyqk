-- Disable / rollback for 20261218_usage_lifecycle.sql.
-- Default (DISABLE): nothing new can be sent; members can still read and delete their own rows; stored rows are kept.
begin;
drop policy if exists "open own sharing period" on public.usage_consents;
drop policy if exists "send own counts" on public.usage_counts;
drop policy if exists "resend own counts" on public.usage_counts;
drop policy if exists "send own lifecycle" on public.lifecycle_events;
drop policy if exists "resend own lifecycle" on public.lifecycle_events;
revoke insert, update on public.usage_consents, public.usage_counts, public.lifecycle_events from authenticated;
commit;
-- Full removal (deletes everything stored in these tables; QK's call):
-- drop function if exists public.usage_revoke(text);
-- drop table if exists public.usage_counts; drop table if exists public.lifecycle_events; drop table if exists public.usage_consents;
-- drop function if exists public.usage_open(text, timestamptz); drop function if exists public.usage_open_any(timestamptz);
