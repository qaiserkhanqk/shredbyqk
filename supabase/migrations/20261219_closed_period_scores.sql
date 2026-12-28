-- 19 Dec 2026 (QK final brief §3, "Evidence, competition and records"). ADDITIVE and reversible: rollback in
-- supabase/migrations/rollback/20261219_closed_period_scores_down.sql. NOT APPLIED to the live project: QK applies it.
-- Safe to re-run. Tested in a disposable Postgres: tests/closed-period-scores.pglite.mjs.
--
-- The phone already refuses to rewrite a week whose board month has closed (js/scoresync.js planUploads): the change
-- becomes a correction for review. Reproduced on 5a617201: week 2026-11-23 posted at 80 and corrected to 0 was still
-- sent as a rewrite at 00:00 on 1 December and at noon on 2 December (the `i < 2` shortcut, now removed). Older app
-- versions still have that shortcut, so the server enforces the SAME boundary:
--
--   A week belongs to the board month its Thursday falls in (Asia/Dubai, the community clock; js/periods.js
--   legacyMonthOf). That month closes at 00:00 Dubai on the Monday after its last week, and stays open for a 24-hour
--   sync grace (js/scoresync.js GRACE_MS). From then on a member's app cannot insert or change that week's score:
--   the attempted value is queued in public.score_corrections for the coach to review, and the stored score is kept.
--   Nothing is rejected with an error, so a phone sending several weeks at once is never stuck.
--
-- Not changed: open weeks (including a legitimate correction to 0 while open), leaderboard maths, awards, who is on a
-- board. Accepting a correction (review_score_correction) is a coach's explicit decision; it never issues, moves or
-- withdraws an award by itself (awards stay with js/awards.js and their own review).

-- When a week stops accepting changes from members' apps: 00:00 Asia/Dubai on the Monday after the last week of its
-- board month, plus the 24-hour sync grace. Week 2026-11-23 → 2026-12-01 00:00 +04.
create or replace function public.score_week_locked_at(wk date) returns timestamptz
language sql immutable set search_path = public as $$
  with m as (select (date_trunc('month', wk + 3))::date as m0),
  n as (select (m0 + interval '1 month')::date as nm from m),
  thu as (select nm + ((4 - extract(isodow from nm)::int + 7) % 7) as first_thu from n) -- first Thursday of next month
  select ((first_thu - 3)::timestamp + interval '24 hours') at time zone 'Asia/Dubai' from thu $$;

-- Attempted changes to closed weeks, for review. Members read their own; their coach reads and reviews them.
create table if not exists public.score_corrections (
  id bigserial primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  was_score int,                                   -- what the board holds (null: no row for that week)
  proposed_score int not null check (proposed_score between 0 and 100),
  proposed_parts jsonb,
  rules_version int,
  evidence_version int,
  rev bigint,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz
);
-- A phone that keeps retrying the same value queues it once.
create unique index if not exists score_corrections_once on public.score_corrections (client_id, week, proposed_score) where status = 'pending';
alter table public.score_corrections enable row level security;
drop policy if exists "own corrections" on public.score_corrections;
create policy "own corrections" on public.score_corrections for select using (client_id = auth.uid());
drop policy if exists "coach reads corrections" on public.score_corrections;
create policy "coach reads corrections" on public.score_corrections for select using (public.is_my_client(client_id));
-- No insert/update/delete policy: only the trigger and the review function below (security definer) write here.
revoke insert, update, delete on public.score_corrections from anon, authenticated;

create or replace function public.scores_closed_period() returns trigger
language plpgsql security definer set search_path = public as $$
declare prior public.scores%rowtype;
begin
  -- Open week, a server-side job (no signed-in member: auth.uid() is null), or an accepted review: unchanged.
  if now() < public.score_week_locked_at(new.week) or auth.uid() is null
     or current_setting('shred.score_review', true) = 'on' then
    return new;
  end if;
  select * into prior from public.scores where client_id = new.client_id and week = new.week;
  if found and prior.score = new.score then
    return case when tg_op = 'UPDATE' then old else null end; -- nothing changed: keep the stored row as it is
  end if;
  insert into public.score_corrections (client_id, week, was_score, proposed_score, proposed_parts, rules_version, evidence_version, rev)
    values (new.client_id, new.week, case when found then prior.score end, new.score, new.parts, new.rules_version, new.evidence_version, new.rev)
    on conflict (client_id, week, proposed_score) where status = 'pending' do nothing;
  -- Keep what the board holds: an update keeps the old row; an insert (including the insert half of an upsert) is skipped.
  return case when tg_op = 'UPDATE' then old else null end;
end $$;
drop trigger if exists scores_closed_period on public.scores;
-- Named so it runs before scores_keep_newest (triggers fire in name order).
create trigger scores_closed_period before insert or update on public.scores for each row execute function public.scores_closed_period();

-- The coach's one way to settle a queued correction. accept = true writes the proposed score to the closed week and
-- marks the correction accepted; false marks it rejected. Only the member's own coach; only pending rows.
create or replace function public.review_score_correction(correction_id bigint, accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare c public.score_corrections%rowtype;
begin
  select * into c from public.score_corrections where id = correction_id for update;
  if not found or c.status <> 'pending' then return 'not_pending'; end if;
  if not public.is_my_client(c.client_id) then raise exception 'not your member' using errcode = '42501'; end if;
  if accept then
    perform set_config('shred.score_review', 'on', true);
    insert into public.scores (client_id, week, score, parts, rules_version, evidence_version, rev, updated_at)
      values (c.client_id, c.week, c.proposed_score, c.proposed_parts, c.rules_version, c.evidence_version, c.rev, now())
      on conflict (client_id, week) do update set score = excluded.score, parts = excluded.parts, rules_version = excluded.rules_version,
        evidence_version = excluded.evidence_version, rev = greatest(coalesce(public.scores.rev, 0), coalesce(excluded.rev, 0)), updated_at = now();
    perform set_config('shred.score_review', 'off', true);
  end if;
  update public.score_corrections set status = case when accept then 'accepted' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now()
    where id = correction_id;
  return case when accept then 'accepted' else 'rejected' end;
end $$;
revoke all on function public.review_score_correction(bigint, boolean) from public, anon;
grant execute on function public.review_score_correction(bigint, boolean) to authenticated;
revoke all on function public.scores_closed_period() from public, anon, authenticated;
