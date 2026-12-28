-- Privacy test for supabase/migrations/20261210_perflab.sql against plain Postgres (run by tests/rls.sh, after rls.sql's
-- stand-in for Supabase). Athletes never read the full report or an unapproved draft; only club coaches approve; no
-- upload without consent; consent can't be typed in.
\set ON_ERROR_STOP on
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to authenticated; grant execute on function auth.uid() to authenticated;
\ir ../supabase/schema.sql
\ir ../supabase/migrations/20261210_perflab.sql
\ir ../supabase/migrations/20261211_perflab_server.sql
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- QK (owner), coach C, analyst N, adult athlete A, teen athlete T, outsider O.
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000a1', 'qk@x.com'), ('00000000-0000-0000-0000-0000000000a2', 'c@x.com'), ('00000000-0000-0000-0000-0000000000a3', 'n@x.com'),
 ('00000000-0000-0000-0000-0000000000a4', 'a@x.com'), ('00000000-0000-0000-0000-0000000000a5', 't@x.com'), ('00000000-0000-0000-0000-0000000000a6', 'o@x.com');
update public.profiles set role = 'coach' where id = '00000000-0000-0000-0000-0000000000a1';
create function pg_temp.as_user(uid text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', uid, false); end $$;
create table pg_temp.results (name text, ok boolean);
create function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into pg_temp.results values (name, ok) $$;
grant all on pg_temp.results to authenticated;
create table pg_temp.ids (k text primary key, v uuid); grant all on pg_temp.ids to authenticated;

-- QK makes a club and adds a coach and an analyst.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
insert into public.perf_clubs (name, owner_id, invite_code) values ('Test CC', auth.uid(), 'CLUB1');
insert into pg_temp.ids select 'club', id from public.perf_clubs;
select public.perf_add_staff((select v from pg_temp.ids where k = 'club'), 'c@x.com', 'coach');
select public.perf_add_staff((select v from pg_temp.ids where k = 'club'), 'n@x.com', 'analyst');
reset role;

-- A non-coach cannot create a club.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6'); set role authenticated;
do $$ begin insert into public.perf_clubs (name, owner_id) values ('Fake', auth.uid()); perform pg_temp.check('non-coach cannot create a club', false);
exception when others then perform pg_temp.check('non-coach cannot create a club', true); end $$;
reset role;

-- Adult athlete joins; can't upload before consent; agrees; uploads.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4'); set role authenticated;
insert into pg_temp.ids select 'a', public.perf_join_club('club1', 'Adult A', date '1995-01-01');
do $$ begin insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report) values ((select v from pg_temp.ids where k = 'club'), (select v from pg_temp.ids where k = 'a'), auth.uid(), 'squat', '{}');
  perform pg_temp.check('adult: no upload before consent', false); exception when others then perform pg_temp.check('adult: no upload before consent', true); end $$;
do $$ begin update public.perf_athletes set adult_consent_at = now(), adult_consent_version = 1; perform pg_temp.check('athlete cannot type consent in', (select adult_consent_at is null from public.perf_athletes));
  exception when others then perform pg_temp.check('athlete cannot type consent in', true); end $$;
select pg_temp.check('adult consent via function', public.perf_give_consent() = 1);
insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report, draft) values ((select v from pg_temp.ids where k = 'club'), (select v from pg_temp.ids where k = 'a'), auth.uid(), 'squat', '{"rows":[1]}', '{"findings":[{"text":"x","why":"secret"}]}');
select pg_temp.check('athlete cannot read their own full report or draft', (select count(*) from public.perf_tests) = 0);
select pg_temp.check('athlete sees one test waiting', public.perf_waiting() = 1);
select pg_temp.check('athlete sees no release before approval', (select count(*) from public.perf_releases) = 0);
do $$ begin insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report, status) values ((select v from pg_temp.ids where k = 'club'), (select v from pg_temp.ids where k = 'a'), auth.uid(), 'squat', '{}', 'released');
  perform pg_temp.check('athlete cannot insert a released test', false); exception when others then perform pg_temp.check('athlete cannot insert a released test', true); end $$;
do $$ begin perform public.perf_approve((select id from public.perf_tests limit 1), '{}', '{"findings":["x"]}');
  perform pg_temp.check('athlete cannot approve', (select count(*) from public.perf_releases) = 0); exception when others then perform pg_temp.check('athlete cannot approve', true); end $$;
reset role;
insert into pg_temp.ids select 't1', id from public.perf_tests;

-- Teen joins: no upload until a parent agrees.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a5'); set role authenticated;
insert into pg_temp.ids select 'teen', public.perf_join_club('CLUB1', 'Teen T', (current_date - interval '15 years')::date);
select pg_temp.check('teen: adult consent function does nothing', public.perf_give_consent() = 0);
do $$ begin insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report) values ((select v from pg_temp.ids where k = 'club'), (select v from pg_temp.ids where k = 'teen'), auth.uid(), 'squat', '{}');
  perform pg_temp.check('teen: no upload without parent agreement', false); exception when others then perform pg_temp.check('teen: no upload without parent agreement', true); end $$;
select public.perf_parent_consent((select v from pg_temp.ids where k = 'teen'), 'Parent P');
insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report) values ((select v from pg_temp.ids where k = 'club'), (select v from pg_temp.ids where k = 'teen'), auth.uid(), 'kick', '{}');
select pg_temp.check('teen with parent agreement can upload; still reads nothing', (select count(*) from public.perf_tests) = 0);
reset role;

-- Analyst: reads club tests, records for an athlete, cannot approve.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3'); set role authenticated;
select pg_temp.check('analyst reads the club tests', (select count(*) from public.perf_tests) = 2);
do $$ begin perform public.perf_approve((select v from pg_temp.ids where k = 't1'), '{}', '{"findings":["x"]}'); perform pg_temp.check('analyst cannot approve', false);
  exception when others then perform pg_temp.check('analyst cannot approve', true); end $$;
reset role;

-- Outsider sees nothing.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6'); set role authenticated;
select pg_temp.check('outsider sees no clubs, athletes, tests or releases', (select count(*) from public.perf_clubs) + (select count(*) from public.perf_athletes) + (select count(*) from public.perf_tests) + (select count(*) from public.perf_releases) = 0);
reset role;

-- Coach: edits the draft, can't change the report or status directly, approves.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
update public.perf_tests set draft = '{"findings":[{"text":"edited"}]}' where id = (select v from pg_temp.ids where k = 't1');
select pg_temp.check('coach edits the draft', (select draft -> 'findings' -> 0 ->> 'text' from public.perf_tests where id = (select v from pg_temp.ids where k = 't1')) = 'edited');
do $$ begin update public.perf_tests set status = 'released' where id = (select v from pg_temp.ids where k = 't1'); perform pg_temp.check('coach cannot release by editing the status', false);
  exception when others then perform pg_temp.check('coach cannot release by editing the status', true); end $$;
do $$ begin perform public.perf_approve((select v from pg_temp.ids where k = 't1'), '{}', '{"findings":["This will cure it"]}'); perform pg_temp.check('approve refuses medical wording', false);
  exception when others then perform pg_temp.check('approve refuses medical wording', true); end $$;
select public.perf_approve((select v from pg_temp.ids where k = 't1'), '{"findings":[{"text":"Left knee moved in."}]}', '{"findings":[{"text":"Left knee moved in.","drills":[]}],"retestAt":1}');
select pg_temp.check('approved: test released', (select status from public.perf_tests where id = (select v from pg_temp.ids where k = 't1')) = 'released');
reset role;

-- Athlete now sees the approved version only; the teen sees nothing of it.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4'); set role authenticated;
select pg_temp.check('athlete reads their approved version', (select count(*) from public.perf_releases) = 1 and (select content::text from public.perf_releases) not like '%secret%');
select pg_temp.check('athlete still cannot read perf_tests', (select count(*) from public.perf_tests) = 0);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a5'); set role authenticated;
select pg_temp.check('another athlete sees no one else''s release', (select count(*) from public.perf_releases) = 0);
reset role;

-- The analysis server saves club tests itself (20261211_perflab_server.sql): service key only, same checks as the app.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4'); set role authenticated;
do $$ begin perform public.perf_server_add_test('00000000-0000-0000-0000-0000000000a4', (select v from pg_temp.ids where k = 'a'), 'squat', 'x', '[]', '{}');
  perform pg_temp.check('server add: an app user cannot call it', false); exception when others then perform pg_temp.check('server add: an app user cannot call it', true); end $$;
reset role;
grant all on pg_temp.results, pg_temp.ids to service_role;
set role service_role;
do $$ begin perform public.perf_server_add_test('00000000-0000-0000-0000-0000000000a6', (select v from pg_temp.ids where k = 'a'), 'squat', 'x', '[]', '{}');
  perform pg_temp.check('server add: refused for someone outside the club', false); exception when others then perform pg_temp.check('server add: refused for someone outside the club', true); end $$;
insert into pg_temp.ids select 'srv', public.perf_server_add_test('00000000-0000-0000-0000-0000000000a4', (select v from pg_temp.ids where k = 'a'), 'squat', 'SAM 3D Body + OpenSim (server)', '[]', '{"rows":[]}');
reset role;
select pg_temp.check('server add: saved for review with no draft', (select status = 'review' and draft is null and recorded_by = '00000000-0000-0000-0000-0000000000a4' from public.perf_tests where id = (select v from pg_temp.ids where k = 'srv')));
-- 2026-12-14: test set-up only. The guard stops even an admin clearing consent directly (found on the first live run),
-- so this stands in for the athlete withdrawing: it opens the same flag perf_withdraw_consent() does.
select set_config('perf.consent', 'on', false);
update public.perf_athletes set adult_consent_at = null where id = (select v from pg_temp.ids where k = 'a');
select set_config('perf.consent', 'off', false);
set role service_role;
do $$ begin perform public.perf_server_add_test('00000000-0000-0000-0000-0000000000a4', (select v from pg_temp.ids where k = 'a'), 'squat', 'x', '[]', '{}');
  perform pg_temp.check('server add: refused without consent', false); exception when others then perform pg_temp.check('server add: refused without consent', true); end $$;
reset role;

select name, case when ok then 'ok' else 'FAIL' end from pg_temp.results;
select case when bool_and(ok) then 'perflab rls: all pass' else 'perflab rls: FAILURES' end from pg_temp.results;
