-- 20 Dec 2026 (pre-launch brief §10 and QK decisions F and K). FORWARD and ADDITIVE; does not edit any earlier file.
-- Rollback: supabase/migrations/rollback/20261220_prelaunch_integrity_down.sql. NOT APPLIED to the live project: QK applies
-- it, after 20261219_session_sync.sql and 20261219_message_delivery.sql (it replaces sessions_guard from the first and
-- guards the columns the second added). Safe to re-run. Tested only in a disposable in-memory Postgres (PGlite):
-- tests/prelaunch-integrity.pglite.mjs. Never run against a real Supabase project in this change.
--
-- 1. review_acks + ack_review(): a coach may mark a physio review request as RECEIVED (QK decision F). Received is not
--    a clinical review and not clearance: nothing here touches warnings, phases or permissions, and the app keeps the
--    three states apart (js/joints.js reviewStates). Only the member's own coach, only for the request id the server
--    holds now, and only up to the revision the server holds (a later edit is a new revision, not yet received).
-- 2. Message receipts (follow-up messages.md review): a member could clear, back-date or future-date read_at and
--    delivered_at. Now each is set once, never cleared, clamped between the message's created_at and now(), and a read
--    message is always also delivered. Old apps (set read_at on fetch) keep working: their write is still accepted.
-- 3. Tombstones (session_sync review): an old app's plain upsert on a deleted set wrote its numbers into the tombstone
--    (the guard kept deleted_at but not the empty content). The replaced guard also keeps the content empty.
-- 4. Deleted-set archive and restore (QK decision K): whenever a set becomes a tombstone, its last numbers are copied to
--    session_archive with the reason (op ids ending ':legacy-del' are the member's answer to "sets from an older app
--    version"), so every deletion has an audit trail; restore_set() lets the member undo one within 30 days [J].
--    A member's hard DELETE through the API now leaves a tombstone instead (archived, restorable); account deletion
--    cascades and service-role deletes are unchanged. Every trigger here checks that the 19 Dec columns exist, so rolling
--    back an earlier migration first never breaks writes.

-- 1 ---------------------------------------------------------------------------------------------------------------
create table if not exists public.review_acks (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid references public.profiles (id) on delete set null,
  review_id text not null,
  review_rev int not null check (review_rev >= 1),
  acked_at timestamptz not null default now()
);
alter table public.review_acks enable row level security;
drop policy if exists "own review ack" on public.review_acks;
create policy "own review ack" on public.review_acks for select using (client_id = auth.uid());
drop policy if exists "coach reads review ack" on public.review_acks;
create policy "coach reads review ack" on public.review_acks for select using (public.is_my_client(client_id));
revoke insert, update, delete on public.review_acks from anon, authenticated; -- written only by ack_review()

create or replace function public.ack_review(cid uuid, rid text, rrev int) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare req jsonb; t timestamptz := now();
begin
  if auth.uid() is null or not public.is_my_client(cid) then raise exception 'not your client'; end if;
  select review_request into req from public.profiles where id = cid;
  if req is null or jsonb_typeof(req) <> 'object' or req->>'id' is distinct from rid then raise exception 'no matching review request'; end if;
  if rrev is null or rrev < 1 or jsonb_typeof(req->'rev') <> 'number' or rrev > (req->>'rev')::int then raise exception 'revision not on the server'; end if;
  insert into public.review_acks (client_id, coach_id, review_id, review_rev, acked_at) values (cid, auth.uid(), rid, rrev, t)
  on conflict (client_id) do update set coach_id = excluded.coach_id, review_id = excluded.review_id,
    review_rev = case when public.review_acks.review_id = excluded.review_id then greatest(public.review_acks.review_rev, excluded.review_rev) else excluded.review_rev end,
    acked_at = excluded.acked_at;
  return t;
end $$;
revoke execute on function public.ack_review(uuid, text, int) from public, anon;
grant execute on function public.ack_review(uuid, text, int) to authenticated;

-- 2 ---------------------------------------------------------------------------------------------------------------
create or replace function public.messages_receipts() returns trigger
language plpgsql set search_path = public as $$
declare has_delivered boolean := to_jsonb(old) ? 'delivered_at'; -- still correct if 20261219_message_delivery is rolled back
begin
  if old.read_at is not null then new.read_at := old.read_at;
  elsif new.read_at is not null then new.read_at := greatest(least(new.read_at, now()), old.created_at); end if;
  if has_delivered then
    if old.delivered_at is not null then new.delivered_at := old.delivered_at;
    elsif new.delivered_at is not null then new.delivered_at := greatest(least(new.delivered_at, now()), old.created_at); end if;
    if new.read_at is not null and (new.delivered_at is null or new.delivered_at > new.read_at) then new.delivered_at := new.read_at; end if; -- read implies delivered
  end if;
  return new;
end $$;
drop trigger if exists messages_receipts on public.messages;
create trigger messages_receipts before update on public.messages for each row execute function public.messages_receipts();

-- 3 ---------------------------------------------------------------------------------------------------------------
create or replace function public.sessions_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('shred.sync_sets', true), '') = 'on' then return new; end if;
  if old.deleted_at is not null then
    new.deleted_at := old.deleted_at;
    new.name := null; new.reps := null; new.good := null; new.kg := null; new.secs := null; new.target := null;
    new.guided := false; new.faults := null; new.vl := null; -- 20 Dec 2026: a tombstone keeps only the key
  end if;
  if new.rev is not distinct from old.rev then new.rev := old.rev + 1; end if;
  return new;
end $$;

-- 4 ---------------------------------------------------------------------------------------------------------------
create table if not exists public.session_archive (
  id bigserial primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null,
  ex text not null,
  content jsonb not null,
  reason text not null,
  device text,
  op_id text,
  archived_at timestamptz not null default now(),
  restored_at timestamptz
);
create index if not exists session_archive_key on public.session_archive (client_id, at, ex, archived_at desc);
alter table public.session_archive enable row level security;
drop policy if exists "own session archive" on public.session_archive;
create policy "own session archive" on public.session_archive for select using (client_id = auth.uid());
revoke insert, update, delete on public.session_archive from anon, authenticated;

create or replace function public.sessions_archive() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not (to_jsonb(old) ? 'deleted_at') then return null; end if; -- 20261219_session_sync rolled back: nothing to archive
  if old.deleted_at is null and new.deleted_at is not null then
    insert into public.session_archive (client_id, at, ex, content, reason, device, op_id)
    values (old.client_id, old.at, old.ex,
      jsonb_build_object('name', old.name, 'reps', old.reps, 'good', old.good, 'kg', old.kg, 'secs', old.secs, 'target', old.target,
        'guided', old.guided, 'faults', old.faults, 'vl', old.vl, 'rev', old.rev, 'device', old.device),
      case when new.op_id like '%:legacy-del' then 'legacy-reconcile' when new.op_id = 'api-delete' then 'deleted (API)' else 'deleted' end,
      new.device, new.op_id);
  end if;
  return null;
end $$;
drop trigger if exists sessions_archive on public.sessions;
create trigger sessions_archive after update on public.sessions for each row execute function public.sessions_archive();

-- A member's DELETE of a set row through the API (js/setsync.js legacy mode, or any old client) becomes a tombstone,
-- so it is archived and can be restored, and the key stays so a stale upload cannot bring the set back. Deletes made
-- by the database itself (account deletion cascades: trigger depth > 1) and by the service role are unchanged, and so
-- is everything when 20261219_session_sync is not applied or was rolled back (no sync_sets).
create or replace function public.sessions_soft_delete() returns trigger
language plpgsql set search_path = public as $$
begin
  if pg_trigger_depth() > 1 or current_user not in ('authenticated', 'anon') or not (to_jsonb(old) ? 'deleted_at')
     or to_regprocedure('public.sync_sets(jsonb)') is null then return old; end if; -- 20261219_session_sync absent or rolled back: a real delete, as before
  if old.deleted_at is null then
    perform set_config('shred.sync_sets', 'on', true);
    update public.sessions s set name = null, reps = null, good = null, kg = null, secs = null, target = null, guided = false, faults = null, vl = null,
      deleted_at = now(), rev = old.rev + 1, edited_at = now(), op_id = 'api-delete'
    where s.client_id = old.client_id and s.at = old.at and s.ex = old.ex;
    perform set_config('shred.sync_sets', '', true);
  end if;
  return null; -- the row stays, as a tombstone
end $$;
drop trigger if exists sessions_soft_delete on public.sessions;
create trigger sessions_soft_delete before delete on public.sessions for each row execute function public.sessions_soft_delete();

create or replace function public.restore_set(p_at timestamptz, p_ex text) returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a public.session_archive%rowtype; o public.sessions%rowtype; c jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into o from public.sessions s where s.client_id = uid and s.at = p_at and s.ex = p_ex for update;
  if not found or o.deleted_at is null then raise exception 'nothing to restore'; end if;
  select * into a from public.session_archive x where x.client_id = uid and x.at = p_at and x.ex = p_ex and x.restored_at is null
    order by x.archived_at desc limit 1;
  if not found or a.archived_at < now() - interval '30 days' then raise exception 'too late to restore'; end if; -- [J] 30 days
  c := a.content;
  perform set_config('shred.sync_sets', 'on', true);
  update public.sessions s set name = c->>'name', reps = (c->>'reps')::int, good = (c->>'good')::int, kg = (c->>'kg')::numeric,
    secs = (c->>'secs')::int, target = (c->>'target')::int, guided = coalesce((c->>'guided')::boolean, false),
    faults = case when jsonb_typeof(c->'faults') = 'object' then c->'faults' end, vl = (c->>'vl')::numeric,
    deleted_at = null, rev = o.rev + 1, edited_at = now(), op_id = 'restore:' || a.id
  where s.client_id = uid and s.at = p_at and s.ex = p_ex;
  perform set_config('shred.sync_sets', '', true);
  update public.session_archive set restored_at = now() where id = a.id;
  return o.rev + 1;
end $$;
revoke execute on function public.restore_set(timestamptz, text) from public, anon;
grant execute on function public.restore_set(timestamptz, text) to authenticated;
