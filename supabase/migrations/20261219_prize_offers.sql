-- Monthly prize offers keyed by coach + competition month + place (V300 audit, Phase 2, 18 Dec 2026).
-- NOT APPLIED. Additive and safe to re-run. Rollback: supabase/migrations/rollback/20261219_prize_offers_down.sql.
-- Tested in tests/prize-offers.pglite.mjs (and every file together in tests/server-consent.pglite.mjs).
--
-- The defect: a coach keeps ONE prize list (profiles.prizes, "for this month"). When the coach confirmed LAST month's
-- winners, the dashboard (js/coach-extra.js award) sent the CURRENT list's text as the award's prize, and award_set
-- stored whatever it was sent. So December's new description could become November's award terms.
--
-- Now:
--   • public.prize_offers holds one description per coach, board month and place, with a version. A month's offer
--     can no longer change once that place has a confirmed or given award, or once the month has closed.
--   • award_set takes the prize from the offer for THAT month and place. The text the app sends is ignored.
--     With no offer, the award is still recorded, without a prize, marked needs_clarification.
--   • A direct write to rewards from an app (the old dashboard path) gets the same terms, and cannot rewrite the
--     prize of an award that is already confirmed or given.
--   • Legacy records are handled conservatively. The current profiles.prizes list is copied to the CURRENT board month
--     only, as 'legacy_profile'. It is never assumed for an earlier month.
--     An outstanding legacy award (under review or confirmed) is flagged needs_clarification, because its text may be
--     a later month's description. Given and withdrawn awards keep their text, marked 'recorded'.
--     Nothing is deleted or rewritten. award_terms_clarify() lets the coach record the real terms, with an audit row.
--   • Unchanged: eligibility (award_eligible), the 24-hour grace, at most 3 awards a month, one live award per place
--     (rewards_one_per_place: two confirmations at once cannot both win), withdrawal, and the audit trail.
--     Fulfilment is not blocked by unclear terms. [J] owner judgement: a prize that was physically given is
--     recorded as given; the flag stays until the coach clarifies.
--   • profiles.prizes stays. Writing it from an older app updates the current month's offers (trigger below).

-- The board month that is open now: the month of this week's Thursday, Asia/Dubai (as js/periods.js legacyMonthOf).
create or replace function public.board_month_now() returns date language sql stable as $$
  select date_trunc('month', date_trunc('week', now() at time zone 'Asia/Dubai') + interval '3 days')::date $$;

create table if not exists public.prize_offers (
  coach_id uuid not null references public.profiles (id) on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  place int not null check (place between 1 and 3),
  description text not null check (char_length(btrim(description)) between 1 and 80),
  source text not null default 'coach' check (source in ('coach', 'coach_profile', 'legacy_profile', 'clarified')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (coach_id, month, place)
);
alter table public.prize_offers enable row level security;
drop policy if exists "coach reads own prize offers" on public.prize_offers;
create policy "coach reads own prize offers" on public.prize_offers for select using (coach_id = auth.uid());
-- Writes only through the functions below (they run as the owner).
revoke insert, update, delete on public.prize_offers from anon, authenticated;

create table if not exists public.prize_offer_audit (
  id bigserial primary key,
  coach_id uuid not null,
  month date not null,
  place int not null,
  action text not null check (action in ('set', 'remove', 'mirror', 'backfill', 'clarify')),
  old_description text,
  new_description text,
  version int,
  at timestamptz not null default now()
);
alter table public.prize_offer_audit enable row level security;
drop policy if exists "coach reads own prize offer audit" on public.prize_offer_audit;
create policy "coach reads own prize offer audit" on public.prize_offer_audit for select using (coach_id = auth.uid());
revoke insert, update, delete on public.prize_offer_audit from anon, authenticated;

-- How each award's terms were decided.
alter table public.rewards add column if not exists terms_source text;      -- offer | none | legacy | clarified
alter table public.rewards add column if not exists offer_version int;      -- prize_offers.version used, when an offer
alter table public.rewards add column if not exists terms_status text not null default 'recorded';
alter table public.rewards drop constraint if exists rewards_terms_status_check;
alter table public.rewards add constraint rewards_terms_status_check check (terms_status in ('recorded', 'needs_clarification'));
alter table public.rewards add column if not exists terms_note text;        -- e.g. the text an older app sent, kept for review

-- The audit trail accepts the two new actions.
alter table public.award_audit drop constraint if exists award_audit_action_check;
alter table public.award_audit add constraint award_audit_action_check
  check (action in ('confirm', 'fulfil', 'withdraw', 'migrate_review', 'migrate_terms', 'clarify'));

-- Is this coach's place for this month already decided (a confirmed or given award)?
create or replace function public.prize_place_awarded(p_coach uuid, p_month date, p_place int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rewards where coach_id = p_coach and month = date_trunc('month', p_month)::date
                 and place = p_place and status in ('confirmed', 'fulfilled')) $$;
revoke all on function public.prize_place_awarded(uuid, date, int) from public, anon, authenticated;

-- Write one offer (owner-only helper). Refuses a place that is already awarded. Empty text removes the offer.
create or replace function public.prize_offer_write(p_coach uuid, p_month date, p_place int, p_description text, p_source text, p_action text)
returns public.prize_offers language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month', p_month)::date; d text := nullif(left(btrim(coalesce(p_description, '')), 80), ''); was public.prize_offers; row public.prize_offers;
begin
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  select * into was from public.prize_offers where coach_id = p_coach and month = m and place = p_place for update;
  if was.description is not distinct from d then return was; end if; -- nothing changed (a retry)
  if public.prize_place_awarded(p_coach, m, p_place) then raise exception 'that place is already awarded: its prize terms are kept as they were'; end if;
  if d is null then
    delete from public.prize_offers where coach_id = p_coach and month = m and place = p_place;
    if was.coach_id is not null then
      insert into public.prize_offer_audit (coach_id, month, place, action, old_description, new_description, version)
        values (p_coach, m, p_place, 'remove', was.description, null, was.version);
    end if;
    return null;
  end if;
  insert into public.prize_offers (coach_id, month, place, description, source)
    values (p_coach, m, p_place, d, p_source)
    on conflict (coach_id, month, place) do update set description = excluded.description, source = excluded.source,
      version = public.prize_offers.version + 1, updated_at = now()
    returning * into row;
  insert into public.prize_offer_audit (coach_id, month, place, action, old_description, new_description, version)
    values (p_coach, m, p_place, p_action, was.description, d, row.version);
  return row;
end $$;
revoke all on function public.prize_offer_write(uuid, date, int, text, text, text) from public, anon, authenticated;

-- The coach sets (or clears) a place's prize for the board month that is open now or a later one. A month that has
-- started its awards (closed) is never changed here; award_terms_clarify records the terms of a past award instead.
create or replace function public.prize_offer_set(p_month date, p_place int, p_description text)
returns public.prize_offers language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can set prizes'; end if;
  if date_trunc('month', p_month)::date < public.board_month_now() then raise exception 'that month has closed: its prize terms are kept as they were'; end if;
  return public.prize_offer_write(me, p_month, p_place, p_description, 'coach', 'set');
end $$;
grant execute on function public.prize_offer_set(date, int, text) to authenticated;

-- An older app writes profiles.prizes ({"1": "...", "2": "..."}) "for this month". Mirror it into the current board
-- month's offers, place by place. A place that is already awarded is left as it is (never an error for the old app).
create or replace function public.prizes_mirror() returns trigger language plpgsql security definer set search_path = public as $$
declare k int; d text;
begin
  if new.role is distinct from 'coach' or new.prizes is not distinct from old.prizes then return new; end if;
  for k in 1..3 loop
    d := nullif(btrim(coalesce(new.prizes ->> k::text, '')), '');
    if public.prize_place_awarded(new.id, public.board_month_now(), k) then continue; end if;
    perform public.prize_offer_write(new.id, public.board_month_now(), k, d, 'coach_profile', 'mirror');
  end loop;
  return new;
end $$;
drop trigger if exists prizes_mirror on public.profiles;
create trigger prizes_mirror after update of prizes on public.profiles for each row execute function public.prizes_mirror();

-- Backfill (re-run safe): the list a coach has now is this board month's offer, nothing earlier.
insert into public.prize_offers (coach_id, month, place, description, source)
  select p.id, public.board_month_now(), k, left(btrim(p.prizes ->> k::text), 80), 'legacy_profile'
  from public.profiles p cross join generate_series(1, 3) k
  where p.role = 'coach' and jsonb_typeof(p.prizes) = 'object' and nullif(btrim(coalesce(p.prizes ->> k::text, '')), '') is not null
    and not public.prize_place_awarded(p.id, public.board_month_now(), k)
on conflict (coach_id, month, place) do nothing;
insert into public.prize_offer_audit (coach_id, month, place, action, new_description, version)
  select o.coach_id, o.month, o.place, 'backfill', o.description, o.version from public.prize_offers o
  where o.source = 'legacy_profile' and not exists (select 1 from public.prize_offer_audit a
    where a.coach_id = o.coach_id and a.month = o.month and a.place = o.place and a.action = 'backfill');

-- Legacy awards (re-run safe: only rows with no terms_source yet). An award that is still outstanding may carry a
-- later month's description: flag it. A given or withdrawn award keeps its text as recorded. Nothing is rewritten.
with flagged as (
  update public.rewards set terms_source = 'legacy', terms_status = 'needs_clarification',
         terms_note = 'Prize text set before prizes were kept per month: please confirm what was offered for this month.'
  where terms_source is null and status in ('under_review', 'confirmed')
  returning client_id, coach_id, month, place, status)
insert into public.award_audit (coach_id, client_id, month, place, action, from_status, to_status, note)
  select coach_id, client_id, month, place, 'migrate_terms', status, status, 'prize terms need clarification' from flagged;
update public.rewards set terms_source = 'legacy', terms_status = 'recorded' where terms_source is null;

-- This month's prizes: only for a member who is on their community's board now, and only this board month's offers.
create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(o.place::text, o.description) || jsonb_build_object('month', to_char(public.board_month_now(), 'YYYY-MM'))
  from public.profiles me join public.prize_offers o on o.coach_id = me.coach_id and o.month = public.board_month_now()
  where me.id = auth.uid() and public.board_since(me.id, me.coach_id) is not null
  having count(*) > 0 $$;
grant execute on function public.my_prizes() to authenticated;

-- The coach's offers for one month (the dashboard reads these, labelled by month).
create or replace function public.coach_prize_offers(p_month date)
returns setof public.prize_offers language sql stable security definer set search_path = public as $$
  select * from public.prize_offers where coach_id = auth.uid() and month = date_trunc('month', p_month)::date order by place $$;
grant execute on function public.coach_prize_offers(date) to authenticated;

-- award_set: as 20261218_board_consent.sql, but the prize comes from the month's own offer. p_prize is kept in the
-- signature for older apps and is never stored as the terms.
create or replace function public.award_set(p_client uuid, p_month date, p_place int, p_action text, p_prize text default null,
                                            p_request_key text default null, p_note text default null)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; live int; o public.prize_offers; m date := date_trunc('month', p_month)::date;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can change awards'; end if;
  if not exists (select 1 from public.profiles where id = p_client and coach_id = me) then raise exception 'not your member'; end if;
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  if p_action = 'confirm' then
    if p_request_key is not null then
      select * into row from public.rewards where request_key = p_request_key and coach_id = me;
      if found then return row; end if; -- the same request again (a delayed retry): nothing new
      if exists (select 1 from public.rewards where request_key = p_request_key) then raise exception 'request key already used'; end if;
    end if;
    if now() < public.board_month_end(p_month) + interval '1 day' then raise exception 'the month and its 24-hour grace are not over'; end if;
    if not public.award_eligible(p_client, me, p_month) then raise exception 'member is not on the board'; end if;
    select count(*) into live from public.rewards where coach_id = me and month = p_month and status in ('confirmed', 'fulfilled');
    if live >= 3 then raise exception 'at most 3 awards a month'; end if;
    select * into o from public.prize_offers where coach_id = me and month = m and place = p_place;
    insert into public.rewards (client_id, coach_id, month, place, prize, status, period_id, request_key, confirmed_by, updated_at,
                                terms_source, offer_version, terms_status, terms_note)
      values (p_client, me, p_month, p_place, o.description, 'confirmed', 'LM' || to_char(p_month, 'YYYY-MM'), p_request_key, me, now(),
              case when o.coach_id is null then 'none' else 'offer' end, o.version,
              case when o.coach_id is null and nullif(btrim(coalesce(p_prize, '')), '') is not null then 'needs_clarification' else 'recorded' end,
              case when o.coach_id is null and nullif(btrim(coalesce(p_prize, '')), '') is not null
                   then 'No prize was set for this month; the app sent: ' || left(p_prize, 80) end)
      on conflict (client_id, month) do update set place = excluded.place, prize = excluded.prize, status = 'confirmed',
        request_key = excluded.request_key, confirmed_by = me, updated_at = now(), terms_source = excluded.terms_source,
        offer_version = excluded.offer_version, terms_status = excluded.terms_status, terms_note = excluded.terms_note
        where public.rewards.status in ('under_review', 'withdrawn')
      returning * into row;
    if row is null then raise exception 'this member already has a confirmed award this month'; end if;
  elsif p_action = 'fulfil' then
    update public.rewards set status = 'fulfilled', given_at = coalesce(given_at, now()), updated_at = now()
      where client_id = p_client and month = p_month and coach_id = me and status = 'confirmed' returning * into row;
    if row is null then raise exception 'only a confirmed award can be marked given'; end if;
  elsif p_action = 'withdraw' then
    update public.rewards set status = 'withdrawn', updated_at = now()
      where client_id = p_client and month = p_month and coach_id = me and status in ('under_review', 'confirmed') returning * into row;
    if row is null then raise exception 'nothing to withdraw (a given prize is settled outside the app)'; end if;
  else raise exception 'unknown action %', p_action; end if;
  insert into public.award_audit (coach_id, client_id, month, place, action, from_status, to_status, note)
    values (me, p_client, p_month, p_place, p_action, null, row.status, left(p_note, 200));
  return row;
end $$;
grant execute on function public.award_set(uuid, date, int, text, text, text, text) to authenticated;

-- The coach records what was actually offered for an award whose terms are unclear. Audited; the old text is kept
-- in the audit note. Only a flagged award can be clarified, and only once.
create or replace function public.award_terms_clarify(p_client uuid, p_month date, p_description text)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; was text; d text := nullif(left(btrim(coalesce(p_description, '')), 80), '');
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can clarify awards'; end if;
  if d is null then raise exception 'say what was offered'; end if;
  select prize into was from public.rewards where client_id = p_client and month = p_month and coach_id = me and terms_status = 'needs_clarification' for update;
  if not found then raise exception 'this award does not need clarification'; end if;
  update public.rewards set prize = d, terms_status = 'recorded', terms_source = 'clarified', updated_at = now()
    where client_id = p_client and month = p_month and coach_id = me returning * into row;
  insert into public.award_audit (coach_id, client_id, month, place, action, from_status, to_status, note)
    values (me, p_client, p_month, row.place, 'clarify', row.status, row.status, left('was: ' || coalesce(was, '(none)'), 200));
  return row;
end $$;
grant execute on function public.award_terms_clarify(uuid, date, text) to authenticated;

-- Direct writes to rewards from an app (the dashboard's old fallback path): a new live award takes its prize from the
-- month's offer, never from the app; the prize of an award that is already confirmed or given never changes.
-- award_set, award_terms_clarify (owner) and the SQL editor are not touched here.
-- Not security definer on purpose: inside award_set (which runs as the owner) current_user is the owner and this
-- trigger leaves the row alone; for the app's own role it applies. It reads prize_offers under the coach's own policy.
create or replace function public.rewards_terms() returns trigger language plpgsql set search_path = public as $$
declare o public.prize_offers;
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' and old.status in ('confirmed', 'fulfilled') then
    new.prize := old.prize; new.terms_source := old.terms_source; new.offer_version := old.offer_version;
    new.terms_status := old.terms_status; new.terms_note := old.terms_note;
    return new;
  end if;
  if new.status in ('confirmed', 'fulfilled', 'under_review') then
    select * into o from public.prize_offers where coach_id = new.coach_id and month = date_trunc('month', new.month)::date and place = new.place;
    new.terms_note := case when o.coach_id is null and nullif(btrim(coalesce(new.prize, '')), '') is not null
                           then 'No prize was set for this month; the app sent: ' || left(new.prize, 80) end;
    new.terms_status := case when new.terms_note is not null then 'needs_clarification' else 'recorded' end;
    new.prize := o.description; new.offer_version := o.version;
    new.terms_source := case when o.coach_id is null then 'none' else 'offer' end;
  end if;
  return new;
end $$;
drop trigger if exists rewards_terms on public.rewards;
create trigger rewards_terms before insert or update on public.rewards for each row execute function public.rewards_terms();
