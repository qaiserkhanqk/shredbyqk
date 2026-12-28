-- Rollback for 20261219_session_sync.sql (19 Dec 2026, follow-up brief Phase 2).
-- After this, current apps find no sync_sets (404) and fall back to plain upserts and DELETEs for removed sets
-- (js/setsync.js), so undo, edits and back-dated sets still reach the coach; conflicts between two phones are no longer
-- detected.
-- Tombstones (sets members deleted) are removed for real first: with the coach policy restored they would otherwise be
-- shown to coaches again. The new columns and public.session_conflicts are KEPT (the record of two-phone conflicts);
-- drop them by hand only after exporting them.
begin;
drop function if exists public.sync_sets(jsonb);
drop trigger if exists sessions_guard on public.sessions;
drop function if exists public.sessions_guard();
delete from public.sessions where deleted_at is not null;
drop policy if exists "coach reads sessions" on public.sessions;
create policy "coach reads sessions" on public.sessions for select using (public.is_my_client(client_id));
drop index if exists public.sessions_client_live;
commit;
