-- Privacy test for supabase/migrations/20261225_ig_recipes.sql (QK brief 02).
-- UNVERIFIED on the build machine (no Postgres there). Run on a scratch database that has supabase/schema.sql's
-- auth stubs loaded, the same way tests/rls.sql is run:  psql -d <scratch> -f tests/ig-recipes-rls.sql
-- It must end with the line "ig recipes rls: all pass".
\set ON_ERROR_STOP on
\i supabase/migrations/20261225_ig_recipes.sql
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000b2') on conflict do nothing;
insert into public.ig_links (uid, sender_hash, hint, state, at, updated_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'hash-a', '…111', 'connected', 1, 1),
  ('00000000-0000-0000-0000-0000000000b2', 'hash-b', '…222', 'connected', 1, 1);
insert into public.ig_shares (owner, media_key, src_type, via, at, fp, state, updated_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'ig:reel:AAAAA', 'ig_reel', 'dm', 1, 'f', 'received', 1),
  ('00000000-0000-0000-0000-0000000000b2', 'ig:reel:AAAAA', 'ig_reel', 'dm', 1, 'f', 'received', 1);
insert into public.ig_pairs (code_hash, uid, expires_at, at) values ('h', '00000000-0000-0000-0000-0000000000b2', 9e15, 1);
do $$
declare n int;
begin
  -- One sender cannot be connected to two accounts.
  begin
    insert into public.ig_links (uid, sender_hash, state, at, updated_at) values ('00000000-0000-0000-0000-0000000000b2', 'hash-a', 'connected', 2, 2);
    raise exception 'FAIL: one sender connected twice';
  exception when unique_violation then null; end;
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
  select count(*) into n from public.ig_shares; if n <> 1 then raise exception 'FAIL: A sees % shares', n; end if;
  select count(*) into n from public.ig_links; if n <> 1 then raise exception 'FAIL: A sees % links', n; end if;
  begin perform sender_hash from public.ig_links; raise exception 'FAIL: sender hash readable'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.ig_pairs; raise exception 'FAIL: pairing codes readable'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.ig_jobs; raise exception 'FAIL: queue readable'; exception when insufficient_privilege then null; end;
  begin insert into public.ig_shares (owner, src_type, via, at, fp, state, updated_at) values ('00000000-0000-0000-0000-0000000000a1', 'ig_reel', 'dm', 1, 'f', 'received', 1); raise exception 'FAIL: app user can insert a share'; exception when insufficient_privilege then null; end;
  begin update public.ig_shares set owner = '00000000-0000-0000-0000-0000000000a1'; raise exception 'FAIL: app user can take a share'; exception when insufficient_privilege then null; end;
  begin perform public.ig_claim_jobs(1, 1); raise exception 'FAIL: app user can claim jobs'; exception when insufficient_privilege then null; end;
  reset role;
  -- Deleting an account removes its link and its shares.
  delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1';
  select count(*) into n from public.ig_shares where owner = '00000000-0000-0000-0000-0000000000a1'; if n <> 0 then raise exception 'FAIL: shares outlive the account'; end if;
  select count(*) into n from public.ig_links where uid = '00000000-0000-0000-0000-0000000000a1'; if n <> 0 then raise exception 'FAIL: link outlives the account'; end if;
end $$;
select 'ig recipes rls: all pass';
