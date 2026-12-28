-- Rollback for 20261219_prize_offers.sql. NOT APPLIED. Fails safe: it puts back the 18 Dec functions and removes the
-- new triggers, and KEEPS the data (prize_offers, prize_offer_audit, the new rewards columns, and the clarified terms),
-- so nothing a coach decided is lost and the migration can be applied again later.
-- After this, my_prizes() reads profiles.prizes again (still only for members on the board), and award_set stores the
-- prize text the app sends (the 18 Dec behaviour, including the defect this migration fixed).

drop trigger if exists prizes_mirror on public.profiles;
drop trigger if exists rewards_terms on public.rewards;
drop function if exists public.prizes_mirror();
drop function if exists public.rewards_terms();
drop function if exists public.prize_offer_set(date, int, text);
drop function if exists public.coach_prize_offers(date);
drop function if exists public.award_terms_clarify(uuid, date, text);
drop function if exists public.prize_offer_write(uuid, date, int, text, text, text);
drop function if exists public.prize_place_awarded(uuid, date, int);

-- my_prizes as in 20261218_board_consent.sql.
create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select c.prizes from public.profiles me join public.profiles c on c.id = me.coach_id
  where me.id = auth.uid() and public.board_since(me.id, me.coach_id) is not null $$;
grant execute on function public.my_prizes() to authenticated;

-- award_set as in 20261218_board_consent.sql.
create or replace function public.award_set(p_client uuid, p_month date, p_place int, p_action text, p_prize text default null,
                                            p_request_key text default null, p_note text default null)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; live int;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can change awards'; end if;
  if not exists (select 1 from public.profiles where id = p_client and coach_id = me) then raise exception 'not your member'; end if;
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  if p_action = 'confirm' then
    if p_request_key is not null then
      select * into row from public.rewards where request_key = p_request_key and coach_id = me;
      if found then return row; end if;
      if exists (select 1 from public.rewards where request_key = p_request_key) then raise exception 'request key already used'; end if;
    end if;
    if now() < public.board_month_end(p_month) + interval '1 day' then raise exception 'the month and its 24-hour grace are not over'; end if;
    if not public.award_eligible(p_client, me, p_month) then raise exception 'member is not on the board'; end if;
    select count(*) into live from public.rewards where coach_id = me and month = p_month and status in ('confirmed', 'fulfilled');
    if live >= 3 then raise exception 'at most 3 awards a month'; end if;
    insert into public.rewards (client_id, coach_id, month, place, prize, status, period_id, request_key, confirmed_by, updated_at)
      values (p_client, me, p_month, p_place, left(p_prize, 80), 'confirmed', 'LM' || to_char(p_month, 'YYYY-MM'), p_request_key, me, now())
      on conflict (client_id, month) do update set place = excluded.place, prize = excluded.prize, status = 'confirmed',
        request_key = excluded.request_key, confirmed_by = me, updated_at = now()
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

-- board_month_now() and the award_audit action list are left in place (harmless; audit rows that use the new actions
-- must stay valid).
-- To remove the data as well (loses the per-month offers and their audit; only after exporting them):
--   drop table if exists public.prize_offer_audit; drop table if exists public.prize_offers;
--   alter table public.rewards drop column if exists terms_source, drop column if exists offer_version,
--     drop column if exists terms_status, drop column if exists terms_note;
