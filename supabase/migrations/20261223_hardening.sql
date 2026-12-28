-- 23 Dec 2026 (build 2, backend): closes the holes the privacy review found by reading the SQL
-- (docs/roadmap/privacy.md section 5: M4, H2, H3) and one more found by running every file in a test database
-- (tests/hardening.pglite.mjs). NOT APPLIED to any server: there is no server yet. Run after every earlier file.
-- Safe to run twice. Rollback: supabase/migrations/rollback/20261223_hardening_down.sql.
--
-- 1. Functions and signed-out callers (M4, widened).
--    Postgres lets everyone run a new function unless that is taken away, and Supabase also grants it to the
--    signed-out role (anon). In the test database 46 of 71 functions could be called without signing in, 25 of them
--    with the owner's rights (security definer): join_coach among them, where the hourly limit on wrong coach codes
--    counts by account and so never counted a signed-out caller. Every function now needs a sign-in, except the one
--    that is public by design: beacon_position(token), which a runner's contact opens from a link.
--    Whoever could run a function while signed in still can; functions kept for the server only stay that way.
do $$
declare f record; had_auth boolean; had_service boolean;
begin
  for f in select p.oid, p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    had_auth := has_function_privilege('authenticated', f.oid, 'execute');
    had_service := has_function_privilege('service_role', f.oid, 'execute');
    execute format('revoke execute on function %s from public, anon', f.sig);
    if had_auth then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if had_service then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
do $$ begin if to_regprocedure('public.beacon_position(text)') is not null then grant execute on function public.beacon_position(text) to anon; end if; end $$;

-- 2. Deleting a coach account (H2, the part with one right answer).
--    rewards.confirmed_by and score_corrections.reviewed_by pointed at the coach with no rule for deletion, so the
--    database refused to delete a coach who had ever confirmed a reward or reviewed a correction. The record stays;
--    the pointer to the deleted account becomes empty.
--    NOT changed here (QK decides, docs/server/go-live.md): whether a club keeps an athlete's Performance Lab tests
--    after the athlete deletes their account (perf_athletes.user_id is "set null" today).
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rewards' and column_name = 'confirmed_by') then
    alter table public.rewards drop constraint if exists rewards_confirmed_by_fkey;
    alter table public.rewards add constraint rewards_confirmed_by_fkey foreign key (confirmed_by) references public.profiles (id) on delete set null;
  end if;
  if to_regclass('public.score_corrections') is not null then
    alter table public.score_corrections drop constraint if exists score_corrections_reviewed_by_fkey;
    alter table public.score_corrections add constraint score_corrections_reviewed_by_fkey foreign key (reviewed_by) references public.profiles (id) on delete set null;
  end if;
end $$;

-- 3. Leaving a coach without deleting the account (H3).
--    Until now the only ways out were joining another coach or deleting everything. leave_coach() removes what the
--    coach wrote for this member and what the member shared for that coach, then disconnects. The member's own
--    history (sets, check-ins, food, scores) stays theirs: no coach can read it once coach_id is empty.
create or replace function public.leave_coach() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.coach_plans where client_id = auth.uid();
  if to_regclass('public.coach_habits') is not null then delete from public.coach_habits where client_id = auth.uid(); end if;
  if to_regclass('public.coach_programs') is not null then delete from public.coach_programs where client_id = auth.uid(); end if;
  if to_regclass('public.coach_correctives') is not null then delete from public.coach_correctives where client_id = auth.uid(); end if;
  if to_regclass('public.coach_bloodplan') is not null then delete from public.coach_bloodplan where client_id = auth.uid(); end if;
  if to_regclass('public.coach_brain') is not null then delete from public.coach_brain where client_id = auth.uid(); end if;
  if to_regclass('public.rehab_records') is not null then delete from public.rehab_records where client_id = auth.uid(); end if;
  update public.profiles set coach_id = null where id = auth.uid();
end $$;
revoke execute on function public.leave_coach() from public, anon;
grant execute on function public.leave_coach() to authenticated;

--    What a member shared while connected to one coach is not handed to the next one. When coach_id changes from one
--    coach to another, or to none, the shared columns are emptied in the same write. The member's app sends them
--    again only if the member's sharing choices on the phone still say so.
--    Named zy_ so it runs after protect_profile() (triggers run in name order) and sees the coach change that stands.
create or replace function public.coach_change_clears() returns trigger
language plpgsql as $$
begin
  if old.coach_id is not null and new.coach_id is distinct from old.coach_id then
    new.blood_plan := null; new.family_share := null; new.review_request := null; new.care := null; new.perf := null;
    new.support_ack_at := null;
  end if;
  return new;
end $$;
revoke execute on function public.coach_change_clears() from public, anon;
drop trigger if exists zy_coach_change_clears on public.profiles;
create trigger zy_coach_change_clears before update on public.profiles for each row execute function public.coach_change_clears();

-- 4. One copy of a chat message, however often it is sent (build 2, backend: sync retries).
--    A time-out does not tell the phone whether the server got the message. The sender now adds a key it made up
--    (js/sync.js chatRow); a second row with the same key for the same member is ignored. Old rows have no key.
alter table public.chats add column if not exists client_key text check (client_key is null or char_length(client_key) between 1 and 40);
create unique index if not exists chats_client_key on public.chats (client_id, client_key);

-- 5. A coach with clients could not delete their account (found by tests/hardening.pglite.mjs, 23 Dec 2026).
--    Deleting the coach empties coach_id on each client's profile; the board trigger then ends each client's board
--    membership through board_end(), which refused because the caller (the coach) is not that client:
--    "not your membership". The whole deletion was rolled back. board_end() now lets that one case through: a change
--    of community made by the database itself (inside a trigger). Called directly, it is still for yourself only.
--    Body otherwise unchanged from 20261218_board_consent.sql.
do $do$ begin if to_regclass('public.board_members') is not null then execute $sql$
create or replace function public.board_end(p_client uuid, p_reason text, p_choice_at timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is not null and auth.uid() <> p_client
     and not (pg_trigger_depth() > 0 and p_reason = 'community_change') then raise exception 'not your membership'; end if;
  if p_reason not in ('withdrawn', 'community_change') then raise exception 'unknown reason'; end if;
  update public.board_members set status = case when p_reason = 'withdrawn' then 'withdrawn' else 'ended' end, end_reason = p_reason,
    left_at = now(), left_choice_at = coalesce(p_choice_at, now())
    where client_id = p_client and status = 'active';
  if not found and p_reason = 'withdrawn' then
    -- Not on the board: still record the choice (when known), so an older "join" from another phone cannot win.
    select coach_id into cid from public.profiles where id = p_client;
    if cid is not null and p_choice_at is not null
       and not exists (select 1 from public.board_members where client_id = p_client and left_choice_at >= p_choice_at) then
      insert into public.board_members (client_id, coach_id, status, left_choice_at, left_at, end_reason)
        values (p_client, cid, 'withdrawn', p_choice_at, now(), 'withdrawn');
    end if;
  end if;
end $$
$sql$;
  revoke all on function public.board_end(uuid, text, timestamptz) from public, anon;
  grant execute on function public.board_end(uuid, text, timestamptz) to authenticated;
end if; end $do$;
