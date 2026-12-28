-- Recipes shared to QK's Instagram inbox (QK brief 02, 25 Dec 2026).
-- NOT APPLIED ANYWHERE. Written for supabase/functions/ig-webhook; never run (no Postgres on the build machine),
-- so it is UNVERIFIED until it is run on a scratch project and tests/sql/ig_recipes_rls.sql passes there.
-- Rollback: supabase/migrations/rollback/20261225_ig_recipes_rollback.sql
--
-- What is kept, and what is not:
--   • The Instagram sender is kept only as a salted hash (sender_hash) and a three-character hint. No handle is
--     fetched or stored by this build.
--   • No health information is stored here at all: no allergies, targets, plans or outcomes. Those stay on the phone.
--   • The caption text of a share is kept so it can be re-read; it is deleted with the share, with the account, or
--     when the owner disconnects and asks for deletion.
-- Every table has row security on. Only the Edge Function (service role) writes. A signed-in person may read only
-- their own shares and their own link; nothing else is readable by any app user.
-- Times are epoch milliseconds (bigint), the same numbers the function uses.

create table if not exists public.ig_links (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references auth.users(id) on delete cascade,
  sender_hash text,
  hint text,
  handle text,
  state text not null check (state in ('pending', 'connected', 'collision', 'revoked')),
  ai boolean not null default false,
  at bigint not null,
  updated_at bigint not null
);
-- One Instagram sender is connected to at most one QK account, and one QK account to at most one sender.
create unique index if not exists ig_links_one_sender on public.ig_links (sender_hash) where state = 'connected';
create unique index if not exists ig_links_one_account on public.ig_links (uid) where state = 'connected';
create index if not exists ig_links_uid on public.ig_links (uid);

create table if not exists public.ig_pairs (
  code_hash text primary key,
  uid uuid not null references auth.users(id) on delete cascade,
  expires_at bigint not null,
  used_at bigint,
  at bigint not null
);

create table if not exists public.ig_deliveries (key text primary key, at_ms bigint not null);
create table if not exists public.ig_hits (bucket text not null, at_ms bigint not null);
create index if not exists ig_hits_bucket on public.ig_hits (bucket, at_ms);

create table if not exists public.ig_shares (
  sid uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  media_key text,
  src_type text not null check (src_type in ('ig_reel', 'ig_post')),
  link text,
  mid text,
  via text not null check (via in ('dm', 'transfer')),
  at bigint not null,
  ver int not null default 1,
  fp text not null,
  text text,
  state text not null check (state in ('received', 'extracting', 'extracted', 'unavailable', 'retrying', 'failed', 'removed', 'revoked')),
  reason text,
  attempts int not null default 0,
  x jsonb,
  used_model boolean not null default false,
  updated_at bigint not null
);
create unique index if not exists ig_shares_one_version on public.ig_shares (owner, media_key, ver) where media_key is not null;
create index if not exists ig_shares_owner on public.ig_shares (owner, updated_at);

create table if not exists public.ig_jobs (
  jid uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  sid uuid not null references public.ig_shares(sid) on delete cascade,
  ver int not null,
  at bigint not null,
  state text not null default 'queued' check (state in ('queued', 'working', 'done', 'revoked')),
  attempts int not null default 0,
  not_before bigint,
  claimed_at bigint,
  result text
);
create index if not exists ig_jobs_queue on public.ig_jobs (state, at);

alter table public.ig_links enable row level security;
alter table public.ig_pairs enable row level security;
alter table public.ig_deliveries enable row level security;
alter table public.ig_hits enable row level security;
alter table public.ig_shares enable row level security;
alter table public.ig_jobs enable row level security;

drop policy if exists ig_links_read_own on public.ig_links;
create policy ig_links_read_own on public.ig_links for select to authenticated using (uid = auth.uid());
drop policy if exists ig_shares_read_own on public.ig_shares;
create policy ig_shares_read_own on public.ig_shares for select to authenticated using (owner = auth.uid());
-- No insert, update or delete policy on any table, and no policy at all on pairs, deliveries, hits and jobs:
-- an app user can change nothing here and cannot read anyone's pairing codes or queue.
revoke all on public.ig_links, public.ig_pairs, public.ig_deliveries, public.ig_hits, public.ig_shares, public.ig_jobs from anon;
revoke insert, update, delete on public.ig_links, public.ig_pairs, public.ig_deliveries, public.ig_hits, public.ig_shares, public.ig_jobs from authenticated;
revoke select on public.ig_pairs, public.ig_deliveries, public.ig_hits, public.ig_jobs from authenticated;
-- The sender hash is not for the app either.
revoke select on public.ig_links from authenticated;
grant select (id, uid, hint, handle, state, ai, at, updated_at) on public.ig_links to authenticated;

-- The worker takes jobs so that two workers never take the same one. A job left "working" for ten minutes
-- (a worker that died) is taken again. [J] ten minutes.
create or replace function public.ig_claim_jobs(p_n int, p_now bigint)
returns setof public.ig_jobs language sql security definer set search_path = public as $$
  update public.ig_jobs j set state = 'working', attempts = j.attempts + 1, claimed_at = p_now
  where j.jid in (
    select jid from public.ig_jobs
    where (state = 'queued' and coalesce(not_before, 0) <= p_now) or (state = 'working' and claimed_at < p_now - 600000)
    order by at limit greatest(1, least(p_n, 20)) for update skip locked)
  returning j.*;
$$;
revoke all on function public.ig_claim_jobs(int, bigint) from public, anon, authenticated;

-- Housekeeping, to be called by the worker's schedule: delivery ids older than 3 days (Meta retries for 36 hours),
-- rate counters older than 2 hours, used or expired pairing codes older than a day.
create or replace function public.ig_housekeep(p_now bigint)
returns void language sql security definer set search_path = public as $$
  delete from public.ig_deliveries where at_ms < p_now - 259200000;
  delete from public.ig_hits where at_ms < p_now - 7200000;
  delete from public.ig_pairs where expires_at < p_now - 86400000;
$$;
revoke all on function public.ig_housekeep(bigint) from public, anon, authenticated;
