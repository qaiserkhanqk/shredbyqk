-- Privacy test for supabase/schema.sql against plain Postgres (run by tests/rls.sh).
-- A minimal stand-in for Supabase: the auth schema, auth.uid() from a setting, and the API roles.
\set ON_ERROR_STOP on
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to authenticated; grant execute on function auth.uid() to authenticated;
\ir ../supabase/schema.sql
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke update on public.messages from authenticated; grant update (read_at) on public.messages to authenticated;
revoke update on public.chats from authenticated; grant update (read_at, handled_at, seen_by_coach_at) on public.chats to authenticated;
grant usage on all sequences in schema public to authenticated;

-- People: coach Q, client A (joins Q), client B (no coach), another coach Z.
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@x.com'), ('00000000-0000-0000-0000-00000000000b', 'b@x.com'),
 ('00000000-0000-0000-0000-0000000000c1', 'q@x.com'), ('00000000-0000-0000-0000-0000000000c2', 'z@x.com');
update public.profiles set role = 'coach', invite_code = 'QKTEST', name = 'QK' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'coach', invite_code = 'ZZZZZZ', name = 'Z' where id = '00000000-0000-0000-0000-0000000000c2';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', uid, false); end $$;
create table pg_temp.results (name text, ok boolean);
create function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into pg_temp.results values (name, ok) $$;
grant all on pg_temp.results to authenticated;

-- Client A signs in, joins coach Q, logs a set and an app open.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('profile auto-created as client', (select role from public.profiles where id = auth.uid()) = 'client');
select public.join_coach('qktest');
insert into public.sessions (client_id, at, ex, reps, good, kg) values (auth.uid(), now(), 'squat', 8, 8, 60);
insert into public.events (client_id) values (auth.uid());
update public.profiles set role = 'coach', invite_code = 'HACK', coach_id = '00000000-0000-0000-0000-0000000000c2' where id = auth.uid();
reset role;
select pg_temp.check('client cannot make themselves a coach or change coach', (select role = 'client' and invite_code is null and coach_id = '00000000-0000-0000-0000-0000000000c1' from public.profiles where id = '00000000-0000-0000-0000-00000000000a'));

-- Client B logs a set; can B see A?
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
insert into public.sessions (client_id, at, ex, reps, good, kg) values (auth.uid(), now(), 'bench', 5, 5, 40);
select pg_temp.check('client sees only their own sets', (select count(*) from public.sessions) = 1);
select pg_temp.check('client cannot see other profiles', (select count(*) from public.profiles) = 1);
do $$ begin insert into public.sessions (client_id, at, ex, reps) values ('00000000-0000-0000-0000-00000000000a', now(), 'fake', 1); perform pg_temp.check('client cannot write as someone else', false);
exception when others then perform pg_temp.check('client cannot write as someone else', true); end $$;
reset role;

-- Coach Q sees A (their client) but not B; sends A a cheer.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('coach sees their client', (select count(*) from public.profiles where coach_id = auth.uid()) = 1);
select pg_temp.check('coach sees their client''s sets only', (select count(*) from public.sessions where client_id <> auth.uid()) = 1 and (select ex from public.sessions limit 1) = 'squat');
select pg_temp.check('coach sees their client''s app opens', (select count(*) from public.events) = 1);
insert into public.messages (coach_id, client_id, kind, body) values (auth.uid(), '00000000-0000-0000-0000-00000000000a', 'cheer', 'Great week!');
do $$ begin insert into public.messages (coach_id, client_id, body) values (auth.uid(), '00000000-0000-0000-0000-00000000000b', 'spam'); perform pg_temp.check('coach cannot message someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot message someone else''s client', true); end $$;
do $$ begin update public.sessions set reps = 99; perform pg_temp.check('coach cannot edit client data', (select reps from public.sessions limit 1) <> 99);
exception when others then perform pg_temp.check('coach cannot edit client data', true); end $$;
insert into public.coach_plans (client_id, coach_id, plan, note) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), '{"meals":[]}', 'More protein');
select pg_temp.check('coach saves a plan for their client', (select count(*) from public.coach_plans) = 1);
insert into public.coach_habits (client_id, coach_id, habits, note) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), '[{"id":"steps","kind":"steps","target":8000}]', 'Walk daily');
select pg_temp.check('coach saves habits for their client', (select count(*) from public.coach_habits) = 1);
do $$ begin insert into public.coach_plans (client_id, coach_id, plan) values ('00000000-0000-0000-0000-00000000000b', auth.uid(), '{}'); perform pg_temp.check('coach cannot write a plan for someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot write a plan for someone else''s client', true); end $$;
select pg_temp.check('coach cannot see phones'' push addresses', (select count(*) from public.push_subs) = 0);
reset role;

-- Coach Z sees nothing of Q's client.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach sees none of your clients', (select count(*) from public.sessions) = 0 and (select count(*) from public.profiles where id <> auth.uid()) = 0);
select pg_temp.check('another coach sees none of your plans', (select count(*) from public.coach_plans) = 0);
do $$ begin insert into public.coach_plans (client_id, coach_id, plan) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), '{}'); perform pg_temp.check('another coach cannot write your client''s plan', false);
exception when others then perform pg_temp.check('another coach cannot write your client''s plan', true); end $$;
reset role;

-- Client A reads the cheer and marks it read, but cannot rewrite it.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('client receives the coach''s cheer', (select body from public.messages) = 'Great week!');
update public.messages set read_at = now();
select pg_temp.check('client reads the plan QK wrote', (select note from public.coach_plans) = 'More protein');
update public.coach_plans set note = 'hacked';
select pg_temp.check('client cannot change QK''s plan', (select note from public.coach_plans) = 'More protein');
insert into public.push_subs (endpoint, client_id, p256dh, auth) values ('https://push.example/1', auth.uid(), 'k', 'a');
select pg_temp.check('client saves their phone''s push address', (select count(*) from public.push_subs) = 1);
do $$ begin insert into public.push_subs (endpoint, client_id, p256dh, auth) values ('https://push.example/2', '00000000-0000-0000-0000-00000000000b', 'k', 'a'); perform pg_temp.check('client cannot save a push address for someone else', false);
exception when others then perform pg_temp.check('client cannot save a push address for someone else', true); end $$;
do $$ begin update public.messages set body = 'edited'; perform pg_temp.check('client cannot rewrite a message', false);
exception when others then perform pg_temp.check('client cannot rewrite a message', true); end $$;
reset role;
select pg_temp.check('message marked read', (select read_at is not null from public.messages));

-- Switching coach: the old coach's plan goes, and the new coach can write one.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('client switches to coach Z', public.join_coach('zzzzzz') = 'Z');
reset role;
select pg_temp.check('old coach''s plan removed on switch', (select count(*) from public.coach_plans where client_id = '00000000-0000-0000-0000-00000000000a') = 0);
select pg_temp.check('old coach''s habits removed on switch', (select count(*) from public.coach_habits where client_id = '00000000-0000-0000-0000-00000000000a') = 0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
insert into public.coach_plans (client_id, coach_id, plan, note) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), '{"meals":[]}', 'from Z');
select pg_temp.check('new coach can save a plan', (select note from public.coach_plans) = 'from Z');
select pg_temp.check('new coach sees no habits or note from the old coach', (select count(*) from public.coach_habits) = 0);
reset role;
-- Back to coach Q for the leaderboard checks below.
update public.profiles set coach_id = (select id from public.profiles where invite_code = 'QKTEST') where id = '00000000-0000-0000-0000-00000000000a';

-- Invite codes can't be brute-forced: wrong codes return null and the 11th wrong try in an hour is refused.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check('wrong code → no match (null), no coach attached', public.join_coach('QK0000') is null and (select coach_id from public.profiles where id = auth.uid()) is null);
do $$ begin for i in 1..9 loop perform public.join_coach('QK' || i); end loop; end $$;
do $$ begin perform public.join_coach('qktest'); perform pg_temp.check('11th try in an hour is refused, even with the right code', false);
exception when others then perform pg_temp.check('11th try in an hour is refused, even with the right code', sqlerrm like 'Too many tries%'); end $$;
select pg_temp.check('client can''t read or clear the attempt log', (select count(*) from public.join_attempts) = 0);
reset role;
select pg_temp.check('anonymous visitors see nothing', not has_table_privilege('anon', 'public.sessions', 'select'));

-- Leaderboard: client C also joins Q. Scores are shared as rank + board name + score only.
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-00000000000d', 'c@x.com', '{"name": "Sara Ahmed"}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select public.join_coach('QKTEST');
insert into public.scores (client_id, week, score, parts) values (auth.uid(), '2026-11-23', 81, '{"sleep": 3}');
do $$ begin insert into public.scores (client_id, week, score) values ('00000000-0000-0000-0000-00000000000a', '2026-11-23', 1); perform pg_temp.check('client cannot post a score for someone else', false);
exception when others then perform pg_temp.check('client cannot post a score for someone else', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
insert into public.scores (client_id, week, score, parts) values (auth.uid(), '2026-11-23', 64, '{"sleep": 9}');
insert into public.scores (client_id, week, score) values (auth.uid(), '2026-11-16', 70);
update public.profiles set nickname = 'Beast Mode' where id = auth.uid();
select pg_temp.check('board: both clients ranked, highest first', (select string_agg(rank || ':' || name || ':' || score, ',' order by rank) from public.leaderboard('2026-11-23')) = '1:Sara A.:81,2:Beast Mode:64');
select pg_temp.check('board: my own row is marked', (select rank from public.leaderboard('2026-11-23') where me) = 2);
select pg_temp.check('board: month = average points a week since joining (70 + 64 over 2 weeks = 67), counted from their first week', (select score from public.leaderboard('2026-11-23', 1) where me) = 67);
select pg_temp.check('board: a week that hasn''t happened yet doesn''t count', (select score from public.leaderboard('2026-11-16', 1) where me) = 70);
-- A week belongs to the month of its Thursday: 30 Nov to 6 Dec 2026 is December's first week (December's board isn't empty on the 1st).
insert into public.scores (client_id, week, score) values (auth.uid(), '2026-11-30', 75);
select pg_temp.check('board: the week of 30 Nov counts for December, not November', (select score from public.leaderboard('2026-11-30', 1) where me) = 75 and (select score from public.leaderboard('2026-11-23', 1) where me) = 67);
select pg_temp.check('board: other clients'' health details stay private', (select count(*) from public.scores where client_id <> auth.uid()) = 0);
update public.profiles set board_hidden = true where id = auth.uid();
select pg_temp.check('board: hidden shows as Anonymous', (select name from public.leaderboard('2026-11-23') where me) = 'Anonymous');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check('board: someone outside the coach''s community sees nothing', (select count(*) from public.leaderboard('2026-11-23')) = 0);
reset role;
-- Coach Q: sees the board, sets prizes, records a winner, broadcasts.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('coach sees their community''s board', (select count(*) from public.leaderboard('2026-11-23')) = 2);
update public.profiles set prizes = '{"1": "Free month", "2": "Shaker", "3": "Shoutout"}' where id = auth.uid();
insert into public.rewards (client_id, coach_id, month, place, prize) values ('00000000-0000-0000-0000-00000000000d', auth.uid(), '2026-11-01', 1, 'Free month');
do $$ begin insert into public.rewards (client_id, coach_id, month, place) values ('00000000-0000-0000-0000-00000000000b', auth.uid(), '2026-11-01', 2); perform pg_temp.check('coach cannot reward someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot reward someone else''s client', true); end $$;
insert into public.messages (coach_id, client_id, kind, title, body) values (auth.uid(), '00000000-0000-0000-0000-00000000000d', 'broadcast', 'Dr. Doom aa gaya', 'Lekin tum gym nahi aaye');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check('client sees the coach''s prizes', (select public.my_prizes()->>'1') = 'Free month');
select pg_temp.check('winner sees their reward', (select place from public.rewards) = 1);
select pg_temp.check('client receives the broadcast', (select title from public.messages where kind = 'broadcast') = 'Dr. Doom aa gaya');
do $$ begin insert into public.rewards (client_id, coach_id, month, place) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', '2026-12-01', 1); perform pg_temp.check('client cannot award themselves a prize', false);
exception when others then perform pg_temp.check('client cannot award themselves a prize', true); end $$;
reset role;

-- Chat: client D (coach Q) messages QK; Muhammad's replies come from the server (service key), never from an app.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
insert into public.chats (client_id, coach_id, sender, body) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'client', 'My knee hurts');
select pg_temp.check('client can message their coach', (select count(*) from public.chats) = 1);
do $$ begin insert into public.chats (client_id, coach_id, sender, body) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'assistant', 'fake Muhammad'); perform pg_temp.check('client cannot write as Muhammad', false);
exception when others then perform pg_temp.check('client cannot write as Muhammad', true); end $$;
do $$ begin insert into public.chats (client_id, coach_id, sender, body) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'coach', 'fake QK'); perform pg_temp.check('client cannot write as QK', false);
exception when others then perform pg_temp.check('client cannot write as QK', true); end $$;
do $$ begin insert into public.chats (client_id, coach_id, sender, body) values (auth.uid(), '00000000-0000-0000-0000-0000000000c2', 'client', 'hi Z'); perform pg_temp.check('client cannot message another coach', false);
exception when others then perform pg_temp.check('client cannot message another coach', true); end $$;
do $$ begin insert into public.chats (client_id, coach_id, sender, body) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'client', 'as A'); perform pg_temp.check('client cannot write as another client', false);
exception when others then perform pg_temp.check('client cannot write as another client', true); end $$;
do $$ begin insert into public.chats (client_id, coach_id, sender, body, handled_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'client', 'x', now()); perform pg_temp.check('client cannot pre-mark a message handled', false);
exception when others then perform pg_temp.check('client cannot pre-mark a message handled', true); end $$;
reset role;
-- The server (no signed-in user) flags it and Muhammad hands over.
update public.chats set flagged = 'Pain or injury' where body = 'My knee hurts';
insert into public.chats (client_id, coach_id, sender, body) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000c1', 'assistant', 'QK will reply to you himself.');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
do $$ begin update public.chats set handled_at = now() where body = 'My knee hurts'; perform pg_temp.check('client cannot hide a flag from QK', false);
exception when others then perform pg_temp.check('client cannot hide a flag from QK', true); end $$;
do $$ begin update public.chats set flagged = null where body = 'My knee hurts'; perform pg_temp.check('client cannot clear the flag', false);
exception when others then perform pg_temp.check('client cannot clear the flag', true); end $$;
do $$ begin update public.chats set body = 'edited' where sender = 'assistant'; perform pg_temp.check('client cannot edit Muhammad''s reply', false);
exception when others then perform pg_temp.check('client cannot edit Muhammad''s reply', true); end $$;
update public.chats set read_at = now() where sender = 'assistant';
select pg_temp.check('client marks the reply read', (select read_at is not null from public.chats where sender = 'assistant'));
reset role;
-- Coach Q sees it, replies, marks it handled, and can switch Muhammad off for this client.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('coach sees the conversation and the flag', (select flagged from public.chats where sender = 'client') = 'Pain or injury');
insert into public.chats (client_id, coach_id, sender, body) values ('00000000-0000-0000-0000-00000000000d', auth.uid(), 'coach', 'Rest it 3 days, then we test it together');
update public.chats set handled_at = now(), seen_by_coach_at = now() where sender = 'client';
select pg_temp.check('coach marks it handled', (select handled_at is not null from public.chats where sender = 'client'));
do $$ begin update public.chats set read_at = now() where sender = 'coach'; perform pg_temp.check('coach cannot mark the client''s read receipt', false);
exception when others then perform pg_temp.check('coach cannot mark the client''s read receipt', true); end $$;
do $$ begin insert into public.chats (client_id, coach_id, sender, body) values ('00000000-0000-0000-0000-00000000000b', auth.uid(), 'coach', 'hi B'); perform pg_temp.check('coach cannot message someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot message someone else''s client', true); end $$;
insert into public.assistant_off (client_id, coach_id) values ('00000000-0000-0000-0000-00000000000d', auth.uid());
select pg_temp.check('coach switches Muhammad off for a client', (select count(*) from public.assistant_off) = 1);
do $$ begin insert into public.assistant_off (client_id, coach_id) values ('00000000-0000-0000-0000-00000000000b', auth.uid()); perform pg_temp.check('coach cannot pause someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot pause someone else''s client', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach sees none of it', (select count(*) from public.chats) = 0 and (select count(*) from public.assistant_off) = 0);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('another client sees none of it', (select count(*) from public.chats) = 0);
select pg_temp.check('client cannot switch Muhammad off', (select count(*) from public.assistant_off) = 0);
reset role;

-- "Was QK right?" labels: the client's own, readable by their coach only.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
insert into public.form_labels (client_id, at, ex, counted, reps, cue, verdict) values (auth.uid(), now(), 'squat', 8, 9, 'sq_depth', 'count');
do $$ begin insert into public.form_labels (client_id, at, ex, counted) values ('00000000-0000-0000-0000-00000000000d', now(), 'squat', 5); perform pg_temp.check('client cannot write labels for someone else', false);
exception when others then perform pg_temp.check('client cannot write labels for someone else', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('coach reads their client''s accuracy labels', (select count(*) from public.form_labels) = 1);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach sees no labels', (select count(*) from public.form_labels) = 0);
reset role;

-- Squad: coach Q's athletes and 3D Lab results; nobody else sees them.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
insert into public.athletes (id, coach_id, name, team, position) values ('00000000-0000-0000-0000-0000000000a1', auth.uid(), 'Test Bowler', 'U19', 'Fast bowler');
insert into public.lab_tests (coach_id, athlete_id, preset, cameras, summary) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'bowling', 4, '{"rows": []}');
select pg_temp.check('coach adds an athlete and saves a 3D test', (select count(*) from public.lab_tests) = 1 and (select count(*) from public.athletes) = 1);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach sees none of your squad or its tests', (select count(*) from public.athletes) = 0 and (select count(*) from public.lab_tests) = 0);
do $$ begin insert into public.lab_tests (coach_id, athlete_id, summary) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', '{}'); perform pg_temp.check('another coach cannot add tests to your athlete', false);
exception when others then perform pg_temp.check('another coach cannot add tests to your athlete', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('a client sees no squad data', (select count(*) from public.athletes) = 0 and (select count(*) from public.lab_tests) = 0);
reset role;

-- PH-5 rehab records (gap #6): shared with the coach the client had joined, nobody else; a coach switch deletes them.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
insert into public.rehab_records (client_id, programme_id, cond, record, consent_at, shared_with) values (auth.uid(), '1765000000000', 'acl', '{"v":1}', now(), '00000000-0000-0000-0000-0000000000c2');
select pg_temp.check('rehab record is shared with the client''s coach, whatever the app sends', (select shared_with from public.rehab_records) = '00000000-0000-0000-0000-0000000000c1');
update public.rehab_records set shared_with = '00000000-0000-0000-0000-0000000000c2', record = '{"v":1,"x":2}';
select pg_temp.check('the client cannot move the record to another coach', (select shared_with from public.rehab_records) = '00000000-0000-0000-0000-0000000000c1' and (select record->>'x' from public.rehab_records) = '2');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('the coach reads the shared rehab record', (select count(*) from public.rehab_records) = 1);
do $$ begin update public.rehab_records set record = '{}'; perform pg_temp.check('the coach cannot change the record', (select record::text from public.rehab_records) <> '{}');
exception when others then perform pg_temp.check('the coach cannot change the record', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach cannot read it', (select count(*) from public.rehab_records) = 0);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check('another client cannot read it', (select count(*) from public.rehab_records) = 0);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select public.join_coach('zzzzzz');
reset role;
select pg_temp.check('joining another coach deletes the record shared with the old one', (select count(*) from public.rehab_records) = 0);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select public.join_coach('qktest');
insert into public.rehab_records (client_id, programme_id, cond, record, consent_at) values (auth.uid(), '1765000000001', 'acl', '{"v":1}', now());
delete from public.rehab_records where programme_id = '1765000000001';
select pg_temp.check('the client deletes their record by stopping sharing', (select count(*) from public.rehab_records) = 0);
reset role;

-- Readiness/load/jumps summary (profiles.perf) and programmes QK assigns (coach_programs).
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
update public.profiles set perf = '{"at":"2026-12-09","load":{"week":900,"chronic":500,"acwr":1.8}}' where id = auth.uid();
do $$ begin insert into public.coach_programs (client_id, coach_id, program_id) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'gluteLab'); perform pg_temp.check('client cannot assign themselves a programme', false);
exception when others then perform pg_temp.check('client cannot assign themselves a programme', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
select pg_temp.check('coach reads the client''s perf summary', (select perf->'load'->>'acwr' from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = '1.8');
insert into public.coach_programs (client_id, coach_id, program_id, note) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), 'ath-cricket-spin-pre', 'Pre-season starts');
select pg_temp.check('coach assigns a programme to their client', (select count(*) from public.coach_programs) = 1);
do $$ begin insert into public.coach_programs (client_id, coach_id, program_id) values ('00000000-0000-0000-0000-00000000000b', auth.uid(), 'gluteLab'); perform pg_temp.check('coach cannot assign someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot assign someone else''s client', true); end $$;
do $$ begin insert into public.coach_programs (client_id, coach_id, program_id) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), 'x''; drop table x') on conflict (client_id) do update set program_id = excluded.program_id; perform pg_temp.check('programme ids must look like ids', false);
exception when others then perform pg_temp.check('programme ids must look like ids', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
select pg_temp.check('another coach sees neither the perf summary nor the assignment', (select count(*) from public.profiles where perf is not null) = 0 and (select count(*) from public.coach_programs) = 0);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check('another client cannot see the assignment', (select count(*) from public.coach_programs) = 0 and public.accept_program() is null);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.check('client reads the programme QK set', (select program_id from public.coach_programs) = 'ath-cricket-spin-pre');
update public.coach_programs set program_id = 'gluteLab', accepted_at = now();
select pg_temp.check('client cannot change the assignment directly', (select program_id = 'ath-cricket-spin-pre' and accepted_at is null from public.coach_programs));
-- 2026-12-14: call, then look, as two steps. One SELECT cannot see a change made by a function it called itself, so the
-- old one-line form failed on a real server although the function works (first live run, Supabase).
do $$ declare r text; begin r := public.accept_program(); perform pg_temp.check('client accepts it through accept_program()', r = 'ath-cricket-spin-pre' and (select accepted_at is not null from public.coach_programs)); end $$;
select public.join_coach('zzzzzz');
reset role;
select pg_temp.check('joining another coach removes the old coach''s assignment', (select count(*) from public.coach_programs) = 0);
update public.profiles set coach_id = '00000000-0000-0000-0000-0000000000c1' where id = '00000000-0000-0000-0000-00000000000a';

-- "Mark as seen" on a support request (ack_support, 13 Dec 2026 review): the client cannot set it, another coach cannot,
-- the client's own coach can while a request is open, and not for someone else's client or with no request.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
update public.profiles set care = '{"support":{"at":1765600000000,"state":"delivered"}}', support_ack_at = now() where id = auth.uid();
select pg_temp.check('client cannot mark their own support request seen', (select care->'support' is not null and support_ack_at is null from public.profiles where id = auth.uid()));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
set role authenticated;
do $$ begin perform public.ack_support('00000000-0000-0000-0000-00000000000a'); perform pg_temp.check('another coach cannot mark it seen', false);
exception when others then perform pg_temp.check('another coach cannot mark it seen', true); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
-- 2026-12-14: two steps, for the same reason as accept_program() above.
do $$ declare t timestamptz; begin t := public.ack_support('00000000-0000-0000-0000-00000000000a'); perform pg_temp.check('coach marks their client''s support request seen', t is not null and (select support_ack_at is not null from public.profiles where id = '00000000-0000-0000-0000-00000000000a')); end $$;
do $$ begin perform public.ack_support('00000000-0000-0000-0000-00000000000b'); perform pg_temp.check('coach cannot mark someone else''s client', false);
exception when others then perform pg_temp.check('coach cannot mark someone else''s client', true); end $$;
reset role;
update public.profiles set care = null, support_ack_at = null where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
do $$ begin perform public.ack_support('00000000-0000-0000-0000-00000000000a'); perform pg_temp.check('no open request: nothing to mark seen', false);
exception when others then perform pg_temp.check('no open request: nothing to mark seen', true); end $$;
reset role;
-- "I didn't log everything" goes with the food day.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
insert into public.food_days (client_id, at, kcal, incomplete) values (auth.uid(), '2026-12-13', 300, true);
select pg_temp.check('a food day can be marked incomplete', (select incomplete from public.food_days where client_id = auth.uid() and at = '2026-12-13'));
reset role;

select (case when ok then 'ok   ' else 'FAIL ' end) || name from pg_temp.results;
select case when bool_and(ok) then 'rls: all pass' else 'rls: FAILED' end from pg_temp.results;
