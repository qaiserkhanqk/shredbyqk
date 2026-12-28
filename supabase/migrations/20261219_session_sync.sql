-- 19 Dec 2026 (QK follow-up brief, Phase 2 "Fix workout synchronisation"). ADDITIVE and reversible: rollback in
-- supabase/migrations/rollback/20261219_session_sync_down.sql. NOT APPLIED to the live project: QK applies it.
-- Safe to re-run. Tested in a disposable Postgres: tests/setsync.pglite.mjs.
--
-- Before: the app sent only sets newer than its last sync, by upsert on (client_id, at, ex). A set logged for
-- yesterday after today's sync, an edit to reps or weight, and an undone set never reached the coach.
-- The app (js/setsync.js) now keeps a ledger of every set change with a revision and sends each one until the server
-- confirms it. This migration gives the server what it needs to confirm, detect conflicts and keep deletions:
--
--   sessions.rev         server revision of the row (0 for rows from before this migration)
--   sessions.deleted_at  a deletion (tombstone): the numbers are cleared, the key stays so a late or stale upload can
--                        never bring the set back.
--   sessions.edited_at   when the person made the change (phone clock), to pick the newer of two phones' edits
--   sessions.op_id       the last operation applied, so a retry of an already-applied change is recognised
--   sessions.device      which installation sent it (no personal data)
--   session_conflicts    the losing value whenever two phones changed the same set (never silently dropped)
--   sync_sets(p_rows)    applies a batch of operations for the signed-in member and answers per row
--
-- Rules in sync_sets, per operation { at, ex, deleted, content..., base_rev, op_id, edited_at, device }:
--   • no row yet: stored (a deletion is stored as a tombstone, with no numbers);
--   • same op_id as the stored row: a retry, answered 'applied' without changing anything;
--   • stored rev = base_rev (nothing changed here since the phone last heard): applied, rev + 1;
--   • otherwise another phone changed it since. A deletion beats an edit (same rule as js/workoutsync.js); a deleted
--     set is never brought back ('kept_deleted'); between two edits the later edited_at wins and the loser goes to
--     session_conflicts ('conflict' when the stored row was kept; the phone then takes the stored version).
-- Old app versions keep working: their plain upsert still writes content, but cannot clear a tombstone, and bumps
-- rev so newer phones notice the change.
-- Coaches never see tombstones (policy below), so a deleted set cannot count as training, a best or a nudge.
-- Not changed: scores, the board, awards. Closed board months stay protected by 20261219_closed_period_scores.sql;
-- a deleted or back-dated set never rewrites a closed week's score (js/scoresync.js queues it for review).

alter table public.sessions add column if not exists rev bigint not null default 0;
alter table public.sessions add column if not exists deleted_at timestamptz;
alter table public.sessions add column if not exists edited_at timestamptz;
alter table public.sessions add column if not exists op_id text;
alter table public.sessions add column if not exists device text;
create index if not exists sessions_client_live on public.sessions (client_id, at desc) where deleted_at is null;

create table if not exists public.session_conflicts (
  id bigserial primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null,
  ex text not null,
  kept jsonb,          -- what the server holds now ({"deleted": true} for a deletion)
  lost jsonb,          -- the change that did not win
  lost_device text,
  created_at timestamptz not null default now()
);
create index if not exists session_conflicts_client on public.session_conflicts (client_id, created_at desc);
alter table public.session_conflicts enable row level security;
drop policy if exists "own session conflicts" on public.session_conflicts;
create policy "own session conflicts" on public.session_conflicts for select using (client_id = auth.uid());
drop policy if exists "coach reads session conflicts" on public.session_conflicts;
create policy "coach reads session conflicts" on public.session_conflicts for select using (public.is_my_client(client_id));
-- Written only by sync_sets (security definer).
revoke insert, update, delete on public.session_conflicts from anon, authenticated;

-- Coaches see live sets only.
drop policy if exists "coach reads sessions" on public.sessions;
create policy "coach reads sessions" on public.sessions for select using (public.is_my_client(client_id) and deleted_at is null);

-- Writes that do not come through sync_sets (older app versions, a plain PATCH): a tombstone stays a tombstone and the
-- revision moves on, so a newer phone holding an older revision sees that the row changed.
create or replace function public.sessions_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('shred.sync_sets', true), '') = 'on' then return new; end if;
  if old.deleted_at is not null then new.deleted_at := old.deleted_at; end if;
  if new.rev is not distinct from old.rev then new.rev := old.rev + 1; end if;
  return new;
end $$;
drop trigger if exists sessions_guard on public.sessions;
create trigger sessions_guard before update on public.sessions for each row execute function public.sessions_guard();

create or replace function public.sync_sets(p_rows jsonb)
returns table (at timestamptz, ex text, status text, rev bigint, "row" jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  r jsonb; o public.sessions%rowtype; found_row boolean;
  v_at timestamptz; v_ex text; v_del boolean; v_base bigint; v_op text; v_ed timestamptz; v_dev text;
  v_new jsonb; v_old jsonb; v_status text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'p_rows must be an array'; end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'too many rows (max 500)'; end if;
  perform set_config('shred.sync_sets', 'on', true);
  for r in select * from jsonb_array_elements(p_rows) loop
    v_at := (r->>'at')::timestamptz; v_ex := r->>'ex';
    if v_at is null or v_ex is null or length(v_ex) > 120 then continue; end if;
    v_del := coalesce((r->>'deleted')::boolean, false);
    v_base := coalesce((r->>'base_rev')::bigint, 0);
    v_op := left(r->>'op_id', 200);
    v_ed := least(coalesce((r->>'edited_at')::timestamptz, now()), now() + interval '1 day'); -- a phone clock far ahead cannot win every conflict
    v_dev := left(r->>'device', 80);
    v_new := jsonb_build_object('name', r->'name', 'reps', r->'reps', 'good', r->'good', 'kg', r->'kg', 'secs', r->'secs',
      'target', r->'target', 'guided', r->'guided', 'faults', r->'faults', 'vl', r->'vl');
    select * into o from public.sessions s where s.client_id = uid and s.at = v_at and s.ex = v_ex for update;
    found_row := found;
    v_status := 'applied';
    if found_row then
      v_old := jsonb_build_object('name', o.name, 'reps', o.reps, 'good', o.good, 'kg', o.kg, 'secs', o.secs, 'target', o.target,
        'guided', o.guided, 'faults', o.faults, 'vl', o.vl);
    end if;
    if not found_row then
      insert into public.sessions (client_id, at, ex, name, reps, good, kg, secs, target, guided, faults, vl, rev, deleted_at, edited_at, op_id, device)
      values (uid, v_at, v_ex,
        case when v_del then null else r->>'name' end, case when v_del then null else (r->>'reps')::int end,
        case when v_del then null else (r->>'good')::int end, case when v_del then null else (r->>'kg')::numeric end,
        case when v_del then null else (r->>'secs')::int end, case when v_del then null else (r->>'target')::int end,
        case when v_del then false else coalesce((r->>'guided')::boolean, false) end,
        case when v_del or jsonb_typeof(r->'faults') <> 'object' then null else r->'faults' end,
        case when v_del then null else (r->>'vl')::numeric end,
        1, case when v_del then now() end, v_ed, v_op, v_dev);
    elsif v_op is not null and o.op_id = v_op then
      null; -- a retry of the operation already applied
    elsif o.rev = v_base or (o.deleted_at is null and v_del) or (o.deleted_at is null and v_ed > coalesce(o.edited_at, '-infinity'::timestamptz)) then
      -- In order, or another phone changed it and this change wins (a deletion, or the later edit). Never un-deletes:
      -- a tombstone only takes this branch when the phone saw the tombstone (rev = base_rev).
      if o.rev <> v_base then
        insert into public.session_conflicts (client_id, at, ex, kept, lost, lost_device)
        values (uid, v_at, v_ex, case when v_del then '{"deleted": true}'::jsonb else v_new end, v_old, o.device);
      end if;
      if v_del then
        -- The numbers go with the deletion: a tombstone keeps only the key.
        update public.sessions s set name = null, reps = null, good = null, kg = null, secs = null, target = null, guided = false, faults = null, vl = null,
          deleted_at = coalesce(o.deleted_at, now()), rev = o.rev + 1, edited_at = v_ed, op_id = v_op, device = v_dev
        where s.client_id = uid and s.at = v_at and s.ex = v_ex;
      else
        update public.sessions s set name = r->>'name', reps = (r->>'reps')::int, good = (r->>'good')::int, kg = (r->>'kg')::numeric,
          secs = (r->>'secs')::int, target = (r->>'target')::int, guided = coalesce((r->>'guided')::boolean, false),
          faults = case when jsonb_typeof(r->'faults') = 'object' then r->'faults' end, vl = (r->>'vl')::numeric,
          deleted_at = null, rev = o.rev + 1, edited_at = v_ed, op_id = v_op, device = v_dev
        where s.client_id = uid and s.at = v_at and s.ex = v_ex;
      end if;
    elsif o.deleted_at is not null and v_del then
      null; -- both phones deleted it
    else
      -- The stored version stays: a deleted set is never brought back, and an older edit never overwrites a newer one.
      v_status := case when o.deleted_at is not null then 'kept_deleted' else 'conflict' end;
      insert into public.session_conflicts (client_id, at, ex, kept, lost, lost_device)
      values (uid, v_at, v_ex, case when o.deleted_at is not null then '{"deleted": true}'::jsonb else v_old end,
        case when v_del then '{"deleted": true}'::jsonb else v_new end, v_dev);
    end if;
    select * into o from public.sessions s where s.client_id = uid and s.at = v_at and s.ex = v_ex;
    at := o.at; ex := o.ex; status := v_status; rev := o.rev;
    "row" := jsonb_build_object('name', o.name, 'reps', o.reps, 'good', o.good, 'kg', o.kg, 'secs', o.secs, 'target', o.target,
      'guided', o.guided, 'faults', o.faults, 'vl', o.vl, 'deleted', o.deleted_at is not null);
    return next;
  end loop;
  perform set_config('shred.sync_sets', '', true);
end $$;
revoke execute on function public.sync_sets(jsonb) from public, anon;
grant execute on function public.sync_sets(jsonb) to authenticated;
