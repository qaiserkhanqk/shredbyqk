-- Rollback for 20261223_hardening.sql. NOT APPLIED. Fails safe: it removes leave_coach() and the clearing trigger and
-- puts the two foreign keys back as they were, but it does NOT give signed-out callers back the right to run
-- functions: no version of the app calls any function signed out except beacon_position, which keeps its grant.
drop trigger if exists zy_coach_change_clears on public.profiles;
drop function if exists public.coach_change_clears();
drop function if exists public.leave_coach();
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rewards' and column_name = 'confirmed_by') then
    alter table public.rewards drop constraint if exists rewards_confirmed_by_fkey;
    alter table public.rewards add constraint rewards_confirmed_by_fkey foreign key (confirmed_by) references public.profiles (id);
  end if;
  if to_regclass('public.score_corrections') is not null then
    alter table public.score_corrections drop constraint if exists score_corrections_reviewed_by_fkey;
    alter table public.score_corrections add constraint score_corrections_reviewed_by_fkey foreign key (reviewed_by) references public.profiles (id);
  end if;
end $$;
-- chats.client_key and its index are KEPT: the app sends the key when the column exists and works without it; dropping
-- the column while a new app is in use would only add one refused request per message.
-- board_end() keeps its 23 Dec form: putting the old one back would again stop a coach with clients from deleting
-- their account.
