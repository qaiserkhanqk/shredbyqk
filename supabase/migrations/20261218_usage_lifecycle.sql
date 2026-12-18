-- 18 Dec 2026 (brief §1B and §7A "Build and data reliability"): server storage for the counts and lifecycle rows the
-- app prepares in js/usage.js (uploadRows, milestoneRows) and reads in js/cohort.js. Definitions:
-- docs/launch/analytics-dictionary.md. Rollback / disable: supabase/migrations/rollback/20261218_usage_lifecycle_down.sql.
-- NOT APPLIED to the live project. The app does not upload these rows yet (no uploader is wired), so nothing is stored
-- until one is added and reviewed.
--
-- Minimised by design: fixed event names, dates, whole-number counts and timestamps only. No free text, photos,
-- symptoms, health values or coach notes can be stored: every column is a fixed type or a fixed list.
-- Account isolation: row-level security, own rows only; coaches cannot read them (reports are made by QK with the
-- service key, after the small-cell rules in js/cohort.js). Consent: a row is accepted only under an active sharing
-- period ("epoch") the member opened, and only for days / moments from when it opened. Idempotency: each row's id is
-- fixed by its content (account, period, day, kind), so a retry or a second upload upserts the same row, and two
-- phones (two periods) never overwrite each other.

create table if not exists public.usage_consents (
  client_id uuid not null references public.profiles (id) on delete cascade,
  epoch text not null check (epoch ~ '^[a-z0-9]{4,40}$'),
  from_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (client_id, epoch)
);

-- [J] sanity caps, not measurements: at most 10000 of one kind on one day (far above any real use), format versions 1-100.
create table if not exists public.usage_counts (
  id text primary key,
  client_id uuid not null,
  epoch text not null,
  day date not null,
  kind text not null check (kind in ('home_visit', 'home_open', 'score_open', 'wins_open', 'win_celebrated', 'board_open', 'board_join', 'board_leave', 'feedback_yes', 'feedback_no', 'feedback_skip')),
  count int not null check (count between 1 and 10000),
  v int not null check (v between 1 and 100),
  received_at timestamptz not null default now(),
  constraint usage_counts_id_shape check (id = client_id::text || ':' || epoch || ':' || to_char(day, 'YYYY-MM-DD') || ':' || kind),
  foreign key (client_id, epoch) references public.usage_consents (client_id, epoch) on delete cascade
);
create index if not exists usage_counts_day on public.usage_counts (day);

create table if not exists public.lifecycle_events (
  id text primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('first_visit', 'first_start', 'signup', 'quick_start', 'route_selected', 'draft_saved', 'preview_shown', 'deferred', 'onboarding_done', 'plan_accepted', 'first_action', 'second_opportunity', 'goal_complete', 'exit')),
  at timestamptz not null,
  v int not null check (v between 1 and 100),
  received_at timestamptz not null default now(),
  constraint lifecycle_events_id_shape check (id = client_id::text || ':m:' || kind)
);

alter table public.usage_consents enable row level security;
alter table public.usage_counts enable row level security;
alter table public.lifecycle_events enable row level security;

-- Is this sharing period open for the caller, and was the moment at or after it opened?
create or replace function public.usage_open(p_epoch text, p_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.usage_consents c where c.client_id = auth.uid() and c.epoch = p_epoch
    and c.revoked_at is null and p_at >= c.from_at) $$;
create or replace function public.usage_open_any(p_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.usage_consents c where c.client_id = auth.uid() and c.revoked_at is null and p_at >= c.from_at) $$;
revoke all on function public.usage_open(text, timestamptz) from public, anon;
revoke all on function public.usage_open_any(timestamptz) from public, anon;
grant execute on function public.usage_open(text, timestamptz) to authenticated;
grant execute on function public.usage_open_any(timestamptz) to authenticated;

drop policy if exists "own sharing periods" on public.usage_consents;
create policy "own sharing periods" on public.usage_consents for select using (client_id = auth.uid());
drop policy if exists "open own sharing period" on public.usage_consents;
create policy "open own sharing period" on public.usage_consents for insert
  with check (client_id = auth.uid() and revoked_at is null and from_at <= now() + interval '1 day');
-- No update or delete policy: a period is closed only through usage_revoke() below, and its start never moves.

-- A day counts only if it can be a local day at or after the opening moment anywhere (the earliest time zone is
-- UTC-12); the phone itself already drops anything before the exact moment.
drop policy if exists "own counts" on public.usage_counts;
create policy "own counts" on public.usage_counts for select using (client_id = auth.uid());
drop policy if exists "send own counts" on public.usage_counts;
create policy "send own counts" on public.usage_counts for insert
  with check (client_id = auth.uid() and public.usage_open(epoch, (day + 1)::timestamp at time zone 'Etc/GMT+12'));
drop policy if exists "resend own counts" on public.usage_counts;
create policy "resend own counts" on public.usage_counts for update using (client_id = auth.uid())
  with check (client_id = auth.uid() and public.usage_open(epoch, (day + 1)::timestamp at time zone 'Etc/GMT+12'));
drop policy if exists "delete own counts" on public.usage_counts;
create policy "delete own counts" on public.usage_counts for delete using (client_id = auth.uid());

drop policy if exists "own lifecycle" on public.lifecycle_events;
create policy "own lifecycle" on public.lifecycle_events for select using (client_id = auth.uid());
drop policy if exists "send own lifecycle" on public.lifecycle_events;
create policy "send own lifecycle" on public.lifecycle_events for insert
  with check (client_id = auth.uid() and at <= now() + interval '1 day' and public.usage_open_any(at));
drop policy if exists "resend own lifecycle" on public.lifecycle_events;
create policy "resend own lifecycle" on public.lifecycle_events for update using (client_id = auth.uid())
  with check (client_id = auth.uid() and at <= now() + interval '1 day' and public.usage_open_any(at));
drop policy if exists "delete own lifecycle" on public.lifecycle_events;
create policy "delete own lifecycle" on public.lifecycle_events for delete using (client_id = auth.uid());

-- Close a sharing period (the member turned sharing off). Rows already sent stay; nothing new is accepted for it.
create or replace function public.usage_revoke(p_epoch text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.usage_consents set revoked_at = now() where client_id = auth.uid() and revoked_at is null and (p_epoch is null or epoch = p_epoch);
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.usage_revoke(text) from public, anon;
grant execute on function public.usage_revoke(text) to authenticated;

revoke all on public.usage_consents, public.usage_counts, public.lifecycle_events from anon;
grant select, insert on public.usage_consents to authenticated;
grant select, insert, update, delete on public.usage_counts, public.lifecycle_events to authenticated;
