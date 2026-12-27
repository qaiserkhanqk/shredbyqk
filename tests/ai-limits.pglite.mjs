// The AI allowance counted in the database (supabase/migrations/20261227_ai_usage.sql), in a disposable in-memory Postgres.
// Synthetic accounts only. PGlite has one connection, so the lock itself (two servers in the same instant) is NOT proved here.
// Run:  PGLITE_DIR=/path/to/pg node tests/ai-limits.pglite.mjs   (without PGlite it prints NOT RUN, which is not a pass)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { notRun } from './lib/need-pg.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8');
let PGlite; try { ({ PGlite } = await import(pathToFileURL(createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json')).resolve('@electric-sql/pglite')).href)); } catch { notRun('ai-limits.pglite'); }
let pass = 0, fail = 0; const ok = (name, c, x = '') => { if (c) pass++; else { fail++; console.log('FAIL', name, JSON.stringify(x)); } };
const UP = 'migrations/20261227_ai_usage.sql', DOWN = 'migrations/rollback/20261227_ai_usage_down.sql', id = n => `00000000-0000-0000-0000-0000000000${n}`, A = id('a1'), B = id('b1'), C = id('c1');
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`);
await db.exec(read('schema.sql'));
for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort()) await db.exec(read('migrations/' + f));
await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}'), ('${C}') on conflict do nothing; update public.profiles set role = 'coach' where id = '${C}'`);
const one = async sql => Object.values((await db.query(sql)).rows[0] || {})[0];
const as = async (role, uid, sql) => { await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid || ''}', false)`); try { return await one(sql); } catch (e) { return 'ERR ' + e.message; } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`); } };
const take = (who = A, kind = 'photo', day = 6, month = 100) => as('service_role', null, `select public.ai_take('${who}', '${kind}', ${day}, ${month})`);
const back = (kind = 'photo') => as('service_role', null, `select public.ai_give_back('${A}', '${kind}')`), clear = () => db.exec('delete from public.ai_usage');
const seed = (daysAgo, n, kind = 'photo') => db.exec(`insert into public.ai_usage values ('${A}', public.ai_today('${A}') - ${daysAgo}, '${kind}', ${n})`);

{ const r = []; for (let i = 0; i < 7; i++) r.push(await take()); ok('six a day, then "day"', r.join() === 'ok,ok,ok,ok,ok,ok,day', r); ok('a refusal is not counted', (await one('select n from public.ai_usage')) === 6); }
ok('each client has their own', (await take(B)) === 'ok'); ok('each kind has its own', (await take(A, 'chat', 15, 150)) === 'ok');
await back(); ok('one given back can be used again, once', (await take()) === 'ok' && (await take()) === 'day');
await clear(); await back(); ok('giving back from nothing changes nothing', (await one('select count(*)::int from public.ai_usage')) === 0);
{ await db.exec(`insert into public.ai_usage values ('${A}', date_trunc('month', public.ai_today('${A}'))::date, 'photo', 100)`); ok('the month limit', (await take(A, 'photo', 500)) === 'month'); await clear();
  await db.exec(`insert into public.ai_usage values ('${A}', (date_trunc('month', public.ai_today('${A}')) - interval '1 day')::date, 'photo', 100)`); ok('last month does not count', (await take()) === 'ok'); await clear(); }
await seed(200, 5); await take(); ok('counts older than about three months are cleared', (await one(`select count(*)::int from public.ai_usage where day < public.ai_today('${A}') - 100`)) === 0);
ok('a limit of 0 is none at all', (await take(B, 'look', 0, 30)) === 'day' && (await take(B, 'look', 3, 0)) === 'month');
ok('an unknown kind, client or missing limit is an error, never an "ok"', [await take(A, 'nonsense'), await take(id('ff')), await take(A, 'photo', 'null', 'null')].every(r => String(r).startsWith('ERR')));
{ await db.exec(`update public.profiles set community_tz = 'Asia/Karachi' where id = '${C}'`); await db.exec(`alter table public.profiles disable trigger user; update public.profiles set coach_id = '${C}' where id = '${A}'; alter table public.profiles enable trigger user`);
  const day = z => one(`select ((now() at time zone '${z}')::date)::text`); ok('the day follows the client\'s community clock', (await one(`select public.ai_today('${A}')::text`)) === await day('Asia/Karachi') && (await one(`select public.ai_today('${B}')::text`)) === await day('Asia/Dubai')); }
await clear(); await take(); await take();
for (const [who, role, uid] of [['the client', 'authenticated', A], ['another client', 'authenticated', B], ['a coach', 'authenticated', C], ['signed out', 'anon', null]]) {
  const r = []; for (const q of ['select n from public.ai_usage', 'update public.ai_usage set n = 0 returning n', 'delete from public.ai_usage returning n', `select public.ai_take('${A}', 'photo', 999, 999)`, `select public.ai_give_back('${A}', 'photo')`, `select public.ai_today('${A}')`]) r.push(await as(role, uid, q));
  ok(`${who} cannot read, reset, use or give back a count`, r.every(x => /^ERR permission denied/.test(x)), r); }
ok('and the count is unchanged', (await one('select n from public.ai_usage')) === 2);
await db.exec(read(UP)); ok('running the file twice is harmless and keeps the counts', (await one('select n from public.ai_usage')) === 2);
await db.exec(`delete from auth.users where id = '${A}'`); ok('deleting the account deletes its counts', (await one('select count(*)::int from public.ai_usage')) === 0);
await db.exec(read(DOWN)); ok('the undo file removes everything', (await one(`select count(*)::int from pg_class where relname = 'ai_usage'`)) === 0 && (await one(`select count(*)::int from pg_proc where proname in ('ai_take', 'ai_give_back', 'ai_today')`)) === 0);
await db.exec(read(UP)); ok('and it can be put back', (await take(B)) === 'ok');
console.log(fail ? `ai-limits.pglite: ${fail} failed, ${pass} passed` : `ai-limits.pglite: all ${pass} passed`); process.exit(fail ? 1 : 0);
