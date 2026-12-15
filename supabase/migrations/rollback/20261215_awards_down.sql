-- Rollback for 20261215_awards.sql. Restores the original member read policy, removes the coach function, the
-- indexes and the audit table. The added rewards columns are KEPT (they hold review outcomes); rows marked
-- under_review or withdrawn would then show to members again, so settle or delete those rows first (QK's call).
begin;
drop function if exists public.award_set(uuid, date, int, text, text, text, text);
drop policy if exists "client reads own confirmed rewards" on public.rewards;
drop policy if exists "client reads own rewards" on public.rewards;
create policy "client reads own rewards" on public.rewards for select using (client_id = auth.uid());
drop index if exists public.rewards_one_per_place;
drop index if exists public.rewards_request_key;
drop table if exists public.award_audit;
alter table public.rewards drop constraint if exists rewards_status_check;
commit;
-- alter table public.rewards drop column if exists status, drop column if exists period_id, drop column if exists request_key,
--   drop column if exists confirmed_by, drop column if exists updated_at;
