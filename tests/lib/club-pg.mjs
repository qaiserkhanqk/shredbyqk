// A disposable in-memory Postgres (PGlite) for the community server tests (Implementation Brief 03, 25 Dec 2026).
// Applies supabase/schema.sql and every migration in order, then lets a test act as separate ordinary signed-in
// accounts through the app's own role (authenticated, row-level security on). Synthetic accounts only. Never touches
// a real Supabase project.
//
// PGlite is NOT a project dependency (same convention as tests/prelaunch-integrity.pglite.mjs). Install it once in a
// scratch folder and point PGLITE_DIR at it:
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/club-a.pglite.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const MIGRATIONS = () => fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);

export async function loadPg() {
  try {
    const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
    return (await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href)).PGlite;
  } catch { return null; }
}
// What Supabase gives every project: the API roles, auth.users, auth.uid(), and broad default grants (which is why
// each community table revokes them and turns row-level security on).
export const SHIM = `
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

export const U = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
export async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
/** A new database with the base schema and every migration whose name passes `keep` (default: all). */
export async function freshDb(PGlite, keep = () => true) {
  const db = new PGlite(); await db.exec(SHIM);
  await apply(db, ['supabase/schema.sql', ...MIGRATIONS().filter(keep)]);
  return db;
}
/** Run SQL as one signed-in account (or as nobody when uid is null), through the app's role. */
export async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
export const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
/** The server's own hands (what QK's service role or a migration does). Tests use it to seed and to move time. */
export const su = async (db, sql, params = []) => (await db.query(sql, params)).rows;

/** What PostgREST does for js/community/api.js: one function call as that account. counter: { n } counts requests. */
export function transport(db, uid, { counter = null, fail = null } = {}) {
  return {
    async rpc(name, args = {}) {
      if (counter) counter.n++;
      if (fail) await fail(name, 'before');
      const keys = Object.keys(args), vals = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
      let rows;
      try { rows = await as(db, uid, sql, vals); } catch (e) { throw Object.assign(new Error(e.message), { status: 400 }); }
      if (fail) await fail(name, 'after'); // the write happened but the reply is lost
      return rows[0]?.r ?? null;
    },
  };
}
/** Synthetic people. names: ['a', 'b', …] → auth.users rows with made-up addresses; returns { name: uuid }. */
export async function people(db, names, { adults = names } = {}) {
  const ids = Object.fromEntries(names.map((n, i) => [n, U(String(1000 + i) + n.replace(/[^0-9a-f]/gi, '').slice(0, 4).padStart(4, '0'))]));
  for (const n of names) await su(db, `insert into auth.users (id, email) values ($1, $2) on conflict do nothing`, [ids[n], `${n}@test.invalid`]);
  for (const n of adults) await su(db, `insert into public.club_adults (user_id, verified_by) values ($1, 'test') on conflict do nothing`, [ids[n]]);
  return ids;
}
export const switches = (db, on) => su(db, `insert into public.club_switches (key, is_on) select k, $1::jsonb ? k from unnest(array['a1','a4','b7','c8','c10']) k on conflict (key) do update set is_on = excluded.is_on, changed_at = now()`, [JSON.stringify(on)]);
/** A QK-hosted club with one verified publisher (the role grant and the coach flag are written by the server side). */
export async function hostedClub(db, coach, name = 'QK Lahore Pilot', tz = 'Asia/Karachi') {
  await su(db, `update public.profiles set role = 'coach', name = 'QK' where id = $1`, [coach]);
  const [{ id }] = await su(db, `insert into public.clubs (kind, name, tz, owner_id) values ('hosted', $1, $2, $3) returning id`, [name, tz, coach]);
  await su(db, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'publisher')`, [id, coach]);
  return id;
}
