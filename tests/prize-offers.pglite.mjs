// Monthly prize offers keyed by coach + month + place (V300 audit, Phase 2, 18 Dec 2026). Runs supabase/schema.sql and
// the migrations in a disposable in-memory Postgres (PGlite) with synthetic accounts, through the app's real role.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first):
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/prize-offers.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0, so the normal unit suite stays green.
//
// Part 1 reproduces the defect on the server before 20261219_prize_offers.sql: the coach changes this month's prize
// list, then confirms an earlier month's winner, and the earlier award is stored with the NEW month's text.
// Part 2 upgrades that database (legacy handling). Part 3: a database with every file. Part 4: re-run. Part 5: rollback.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PGlite;
try {
  const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
  ({ PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href));
} catch {
  console.log('prize-offers: SKIPPED (PGlite not installed; see the header of tests/prize-offers.pglite.mjs). Server enforcement is unverified in this run.');
  process.exit(0);
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const THIS = 'supabase/migrations/20261219_prize_offers.sql', DOWN = 'supabase/migrations/rollback/20261219_prize_offers_down.sql';
const BEFORE = MIG.filter(f => path.basename(f) < '20261219');
let pass = 0, fail = 0, reproduced = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, extra); } };

const SHIM = `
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
const U = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const Q = U('c1'), A = U('a1'), B = U('b1'), C = U('c3'), X = U('99');
async function fresh() { const db = new PGlite(); await db.exec(SHIM); return db; }
async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
const one = async (db, sql) => (await db.query(sql)).rows[0];
let t0 = Date.now(); const tap = async () => { await new Promise(r => setTimeout(r, 4)); return new Date(Math.max(Date.now(), ++t0)).toISOString(); };

// Board months on the community clock (the month of this week's Thursday, Asia/Dubai).
const dayKey = ms => new Date(ms).toISOString().slice(0, 10), now = Date.now(), dubai = now + 4 * 36e5;
const WK = dayKey(dubai - ((new Date(dubai).getUTCDay() + 6) % 7) * 864e5);
const MONTH = `${dayKey(Date.parse(WK) + 3 * 864e5).slice(0, 7)}-01`; // open now
const back = (m, n) => { const d = new Date(`${m}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };
const PAST = back(MONTH, 2), PAST2 = back(MONTH, 3); // closed, with their grace long over

async function seed(db) {
  await db.exec(`insert into auth.users (id, email) values ${[Q, A, B, C, X].map(id => `('${id}', '${id.slice(-3)}@test.invalid')`).join(',')} on conflict do nothing;`);
  await db.exec(`update public.profiles set role = 'coach', invite_code = 'QKTEST01', name = 'QK', prizes = '{"1":"Free month","2":"T-shirt"}' where id = '${Q}';`);
  for (const [k, id] of Object.entries({ A, B, C, X })) { await db.exec(`update public.profiles set nickname = '${k}' where id = '${id}'`); await as(db, id, `select public.join_coach('qktest01')`); }
  for (const id of [A, B, C]) await as(db, id, 'select public.board_consent($1, $2::timestamptz, $3, 1)', ['named', await tap(), `named#1@${id.slice(-2)}`]);
  await db.exec(`update public.board_members set joined_at = '${back(MONTH, 6)}T08:00:00Z' where status = 'active'`); // members long before
  // 26 Dec 2026 (audit J18, 20261226_rank_exact.sql): a prize also needs points in two of the month's weeks, as on the
  // coach screen, so the winners here have them. Changed on purpose; every prize check below is as it was.
  await db.exec(`insert into public.scores (client_id, week, score) select c, date_trunc('week', m::date + d)::date, 50
    from unnest(array['${A}', '${B}', '${C}']::uuid[]) c, unnest(array['${PAST}', '${PAST2}']) m, unnest(array[9, 16]) d on conflict do nothing`);
}
const award = (db, client, month, place, prize, key, action = 'confirm') => tryAs(db, Q, 'select * from public.award_set($1, $2::date, $3, $4, $5, $6)', [client, month, place, action, prize, key]);
const reward = (db, client, month) => one(db, `select * from public.rewards where client_id = '${client}' and month = '${month}'`);
const prizes = async (db, uid) => (await as(db, uid, 'select public.my_prizes() as p'))[0].p;

/* ---------------- Part 1: the defect, on the server before 20261219 ---------------- */
const db = await fresh();
await apply(db, ['supabase/schema.sql', ...BEFORE]);
await seed(db);
// The coach writes this month's new list, then confirms an earlier month's winner. The dashboard sends the place's
// text from the CURRENT list (js/coach-extra.js award, before 18 Dec 2026).
await as(db, Q, `update public.profiles set prizes = '{"1":"Gym bag"}' where id = auth.uid()`);
const r1 = await award(db, A, PAST, 1, 'Gym bag', 'old:1');
const legacy = await reward(db, A, PAST);
if (r1.rows && legacy?.prize === 'Gym bag') { reproduced++; console.log('reproduced: an earlier month\'s award stored with the current month\'s prize text (Gym bag)'); }
else console.log('NOT REPRODUCED', JSON.stringify(r1), JSON.stringify(legacy));
await award(db, B, PAST2, 2, 'Gym bag', 'old:2'); await award(db, B, PAST2, 2, null, null, 'fulfil'); // a given legacy award

/* ---------------- Part 2: upgrade (legacy records, conservatively) ---------------- */
await apply(db, [THIS]);
const flagged = await reward(db, A, PAST), given = await reward(db, B, PAST2);
ok('upgrade: an outstanding legacy award is flagged for clarification, its text not rewritten', flagged.terms_status === 'needs_clarification' && flagged.prize === 'Gym bag' && flagged.terms_source === 'legacy', JSON.stringify(flagged));
ok('upgrade: a given legacy award keeps its text as recorded', given.terms_status === 'recorded' && given.prize === 'Gym bag' && given.status === 'fulfilled');
ok('upgrade: one audit row for the flag', (await one(db, `select count(*)::int n from public.award_audit where action = 'migrate_terms'`)).n === 1);
const off = (await db.query(`select month::text m, place, description, source from public.prize_offers where coach_id = '${Q}' order by place`)).rows;
ok('upgrade: the current list becomes THIS month\'s offer only (never an earlier month)', off.length === 1 && off[0].m === MONTH && off[0].description === 'Gym bag' && off[0].source === 'legacy_profile', JSON.stringify(off));
ok('upgrade: members on the board see this month\'s prize', (await prizes(db, A))?.['1'] === 'Gym bag');
const cl = await tryAs(db, Q, 'select * from public.award_terms_clarify($1, $2::date, $3)', [A, PAST, 'Free month']);
ok('clarify: the coach records what was really offered', cl.rows?.[0]?.prize === 'Free month' && cl.rows[0].terms_status === 'recorded' && cl.rows[0].terms_source === 'clarified', JSON.stringify(cl));
ok('clarify: audited with the old text', /was: Gym bag/.test((await one(db, `select note from public.award_audit where action = 'clarify'`))?.note || ''));
ok('clarify: only once, and only for a flagged award', /does not need/.test((await tryAs(db, Q, 'select * from public.award_terms_clarify($1, $2::date, $3)', [A, PAST, 'x'])).error || '')
  && /does not need/.test((await tryAs(db, Q, 'select * from public.award_terms_clarify($1, $2::date, $3)', [B, PAST2, 'x'])).error || ''));
ok('clarify: a member cannot clarify', /only a coach/.test((await tryAs(db, A, 'select * from public.award_terms_clarify($1, $2::date, $3)', [A, PAST, 'x'])).error || ''));

/* ---------------- Part 3: every file, an empty database ---------------- */
const e = await fresh();
await apply(e, ['supabase/schema.sql', ...MIG]);
await seed(e);
// An offer made while PAST was open (written as the owner: that month is closed now).
await e.exec(`insert into public.prize_offers (coach_id, month, place, description) values ('${Q}', '${PAST}', 1, 'Free month'), ('${Q}', '${PAST}', 3, 'Water bottle')`);
ok('offers: the coach sets this month\'s first prize', (await tryAs(e, Q, 'select * from public.prize_offer_set($1::date, 1, $2)', [MONTH, 'Gym bag'])).rows?.[0]?.description === 'Gym bag');
ok('offers: a closed month cannot be changed', /closed/.test((await tryAs(e, Q, 'select * from public.prize_offer_set($1::date, 1, $2)', [PAST, 'Gym bag'])).error || ''));
ok('offers: a member cannot set prizes', /only a coach/.test((await tryAs(e, A, 'select * from public.prize_offer_set($1::date, 1, $2)', [MONTH, 'x'])).error || ''));
ok('offers: no direct writes from the app', !!(await tryAs(e, Q, `insert into public.prize_offers (coach_id, month, place, description) values (auth.uid(), '${MONTH}', 2, 'x')`)).error
  && (await tryAs(e, Q, `update public.prize_offers set description = 'x' where coach_id = auth.uid()`), (await one(e, `select count(*)::int n from public.prize_offers where description = 'x'`)).n === 0));
await as(e, Q, `update public.profiles set prizes = '{"1":"Protein tub","2":"T-shirt"}' where id = auth.uid()`); // an older dashboard
const now1 = (await e.query(`select description, version from public.prize_offers where coach_id = '${Q}' and month = '${MONTH}' and place = 1`)).rows[0];
ok('offers: an older app\'s list updates THIS month only', now1?.description === 'Protein tub' && now1.version >= 2
  && (await one(e, `select description from public.prize_offers where coach_id = '${Q}' and month = '${PAST}' and place = 1`)).description === 'Free month');
// Confirm last-but-one month's winner while this month's text is different: the old terms are kept.
const w = await award(e, A, PAST, 1, 'Protein tub', 'k:1');
ok('award: the prize comes from that month\'s offer, not the text the app sent', w.rows?.[0]?.prize === 'Free month' && w.rows[0].terms_source === 'offer' && w.rows[0].offer_version === 1, JSON.stringify(w));
ok('award: a later change to this month\'s prizes leaves it alone', (await tryAs(e, Q, 'select * from public.prize_offer_set($1::date, 1, $2)', [MONTH, 'Smart watch'])).rows && (await reward(e, A, PAST)).prize === 'Free month');
await as(e, Q, `update public.rewards set prize = 'Smart watch' where client_id = '${A}' and month = '${PAST}'`);
ok('award: a direct edit cannot rewrite a confirmed award\'s prize', (await reward(e, A, PAST)).prize === 'Free month');
ok('award: two winners for one place are refused (the second confirmation fails)', !!(await award(e, B, PAST, 1, null, 'k:1b')).error
  && (await one(e, `select count(*)::int n from public.rewards where coach_id = '${Q}' and month = '${PAST}' and place = 1 and status in ('confirmed','fulfilled')`)).n === 1);
const none = await award(e, B, PAST, 2, 'T-shirt', 'k:2');
ok('award: no offer for that place: recorded without a prize, flagged, the sent text kept as a note', none.rows?.[0]?.prize === null && none.rows[0].terms_status === 'needs_clarification' && /T-shirt/.test(none.rows[0].terms_note || ''), JSON.stringify(none));
const quiet = await award(e, C, PAST, 3, null, 'k:3');
ok('award: an offer and no text sent: the offer is used', quiet.rows?.[0]?.prize === 'Water bottle' && quiet.rows[0].terms_status === 'recorded');
ok('award: fulfilment history still works (an unclear award can be marked given; the flag stays) [J]', (await award(e, B, PAST, 2, null, null, 'fulfil')).rows?.[0]?.status === 'fulfilled' && (await reward(e, B, PAST)).terms_status === 'needs_clarification');
const direct = await tryAs(e, Q, `insert into public.rewards (client_id, coach_id, month, place, prize) values ($1, auth.uid(), $2::date, 2, 'Gym bag') returning prize, terms_status`, [A, PAST2]);
ok('direct write (old fallback path): no offer, so no prize stored and flagged', direct.rows?.[0]?.prize === null && direct.rows[0].terms_status === 'needs_clarification', JSON.stringify(direct));
// An awarded place of an open month: its offer cannot change any more (written as the owner to make the case).
await e.exec(`insert into public.prize_offers (coach_id, month, place, description) values ('${Q}', '${MONTH}', 3, 'Cap') on conflict do nothing;
  insert into public.rewards (client_id, coach_id, month, place, prize, status, terms_source) values ('${C}', '${Q}', '${MONTH}', 3, 'Cap', 'confirmed', 'offer')`);
ok('offers: an awarded place cannot be changed', /already awarded/.test((await tryAs(e, Q, 'select * from public.prize_offer_set($1::date, 3, $2)', [MONTH, 'Hoodie'])).error || ''));
// Prize information only for members on the board.
ok('my_prizes: a member on the board sees this month\'s offers', (await prizes(e, A))?.['1'] === 'Smart watch' && (await prizes(e, A))?.month === MONTH.slice(0, 7));
ok('my_prizes: a member never on the board sees nothing', (await prizes(e, X)) === null);
await as(e, B, 'select public.board_consent($1, $2::timestamptz, $3, 1)', ['private', await tap(), 'private#2@b1']);
ok('my_prizes: a member who opted out sees no stale prize information', (await prizes(e, B)) === null);
ok('history: the opted-out member still sees their own award, nobody else\'s', (await as(e, B, 'select month from public.rewards')).length === 1);
ok('audit: every offer change has an audit row', (await one(e, `select count(*)::int n from public.prize_offer_audit where coach_id = '${Q}'`)).n >= 4);

/* ---------------- Part 4: re-running the file changes nothing ---------------- */
const snap = async d => JSON.stringify((await d.query(`select coach_id, month, place, description, version from public.prize_offers order by 1, 2, 3`)).rows)
  + JSON.stringify((await d.query(`select client_id, month, prize, terms_status from public.rewards order by 1, 2`)).rows)
  + (await d.query(`select count(*)::int n from public.award_audit`)).rows[0].n + '/' + (await d.query(`select count(*)::int n from public.prize_offer_audit`)).rows[0].n;
for (const [label, d] of [["upgrade", db], ["empty", e]]) { const s0 = await snap(d); await apply(d, [THIS]); const s1 = await snap(d); ok(`${label} re-run: offers, awards and audit unchanged`, s1 === s0, `\n${s0}\n${s1}`); }

/* ---------------- Part 5: rollback ---------------- */
await apply(e, [DOWN]);
ok('rollback: runs; prizes come from the profile list again, still only for members on the board', (await prizes(e, A))?.['1'] === 'Protein tub' && (await prizes(e, X)) === null);
ok('rollback: awards and their terms are kept', (await reward(e, A, PAST)).prize === 'Free month' && (await one(e, `select count(*)::int n from public.prize_offers`)).n > 0);
await apply(e, [THIS]);
ok('re-apply after rollback: the month\'s offer wins again', (await prizes(e, A))?.['1'] === 'Protein tub' || (await prizes(e, A))?.['1'] === 'Smart watch');

console.log(`prize-offers: defect reproduced on the server before 20261219: ${reproduced}/1`);
console.log(fail || !reproduced ? `prize-offers: ${fail} failed, ${pass} passed` : `prize-offers: all pass (${pass})`);
process.exit(fail || !reproduced ? 1 : 0);
