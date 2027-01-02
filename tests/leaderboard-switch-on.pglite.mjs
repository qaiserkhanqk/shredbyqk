// The files QK pastes to switch the leaderboard on (tools/leaderboard-switch-on.mjs), on a disposable in-memory copy of what the
// live server has (docs/server/state-2026-12-31.md): schema.sql as it was on 14 Dec 2026 and the first five updates, with
// made-up members and records in it. No real project is touched. Run: PGLITE_DIR=<folder> node tests/leaderboard-switch-on.pglite.mjs
import { loadPg, SHIM, apply, as, tryAs, su, U } from './lib/club-pg.mjs';
import { notRun } from './lib/need-pg.mjs';
import { compWeekKey, legacyMonthOf } from '../js/periods.js';
import { FILES, LIVE_HAS, UPDATES, BOARD, switchOn } from '../tools/leaderboard-switch-on.mjs';
const PGlite = await loadPg(); if (!PGlite) notRun('leaderboard-switch-on.pglite');
let n = 0, bad = 0; const ok = (m, c, got) => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : ' ' + JSON.stringify(got).slice(0, 500)}`); };
const F = FILES(), now = Date.now(), W = compWeekKey(now), P = 'W' + W, LM = legacyMonthOf(now).id, iso = (d = 0) => new Date(now - d * 864e5).toISOString(), day = d => iso(d).slice(0, 10);
const last = async (db, sql) => (await db.exec(sql)).filter(r => r.fields?.length).at(-1)?.rows;
const run = (db, sql) => db.exec(sql).then(() => '', async e => { await db.exec('rollback').catch(() => {}); return e.message; });
const tables = async db => (await su(db, `select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1`)).map(r => r.t);
const cols = async (db, t) => (await su(db, `select column_name c from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position`, [t])).map(r => r.c);
const snap = async (db, shape) => { const o = {}; for (const [t, c] of Object.entries(shape)) o[t] = (await su(db, `select to_jsonb(x)::text j from (select ${c.map(k => `"${k}"`).join(',')} from public."${t}") x order by 1`)).map(r => r.j); return o; };
const shapeOf = async db => Object.fromEntries(await Promise.all((await tables(db)).map(async t => [t, await cols(db, t)])));
const fns = async db => (await su(db, `select p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' order by 1`)).map(r => r.f);
const differ = (a, b) => Object.keys(a).filter(t => JSON.stringify(a[t]) !== JSON.stringify(b[t])).map(t => [t, a[t].filter(r => !b[t]?.includes(r)).slice(0, 1), (b[t] || []).filter(r => !a[t].includes(r)).slice(0, 1)]);

const coach = U(1), A = U(10), B = U(11), teen = U(12), solo = U(13), quiet = U(14);
async function live() {
  const db = new PGlite(); await db.exec(SHIM); await apply(db, ['supabase/schema.sql']);
  // schema.sql gained two lines after the live server was made (git diff 87ddc810 -- supabase/schema.sql): take them out again.
  await db.exec('alter table public.coach_programs drop column if exists plan; alter table public.profiles drop column if exists family_share; alter table public.profiles drop column if exists ai_chat_ok;');
  await apply(db, LIVE_HAS.map(f => 'supabase/migrations/' + f));
  for (const [id, m] of [[coach, 'coach'], [A, 'a'], [B, 'b'], [teen, 'teen'], [solo, 'solo'], [quiet, 'quiet']]) await su(db, 'insert into auth.users (id, email) values ($1, $2)', [id, m + '@test.invalid']);
  await su(db, `update public.profiles set role = 'coach', name = 'Coach', invite_code = 'QATEST0001', prizes = '{"1":"Shoes","2":"Shirt"}' where id = $1`, [coach]);
  for (const [id, nm, c, age] of [[A, 'Aisha', coach, 30], [B, 'Bilal', coach, 41], [teen, 'Teen', coach, 15], [solo, 'Solo', null, 28], [quiet, 'Quiet', coach, 35]]) await su(db, `update public.profiles set name = $2, coach_id = $3, age = $4, goal = 'strength', nickname = $2, care = '{"note":"made up"}', sleep = '{"avg7":7.1}', pain_flags = '[{"j":"knee"}]', food_week = '{"kcal":2000}', week_report = '{"points":50}' where id = $1`, [id, nm, c, age]);
  for (const [i, id] of [A, B, teen, solo, quiet].entries()) {
    for (let d = 0; d < 12; d++) {
      await su(db, `insert into public.sessions (client_id, at, ex, name, reps, good, kg, faults) values ($1, $2, 'squat', 'Squat', 8, 7, $3, '["depth"]')`, [id, iso(d), 40 + i + d]);
      await su(db, `insert into public.food_days (client_id, at, kcal, protein, items) values ($1, $2, 2100, 120, '[{"name":"Daal & <rice>","kcal":400}]')`, [id, day(d)]);
      await su(db, `insert into public.events (client_id, at) values ($1, $2)`, [id, iso(d)]);
    }
    await su(db, `insert into public.checkins (client_id, at, data) values ($1, $2, '{"at":1}')`, [id, iso(1)]);
    await su(db, `insert into public.scores (client_id, week, score, parts) values ($1, $2, $3, '{"training":20}'), ($1, $2::date - 7, 40, null), ($1, $2::date - 35, 30, null)`, [id, W, 50 + i * 5]);
    await su(db, `insert into public.form_labels (client_id, at, ex, verdict) values ($1, $2, 'squat', 'right')`, [id, iso(2)]);
    await su(db, `insert into public.chats (client_id, coach_id, sender, body) values ($1, $2, 'client', 'Hello "coach", سلام')`, [id, id === solo ? null : coach]);
  }
  const prize = d => day(d).slice(0, 7) + '-01';
  await su(db, `insert into public.rewards (client_id, coach_id, month, place, prize, given_at) values ($1, $4, $5, 1, 'Shoes', now()), ($2, $4, $5, 1, 'Shoes', null), ($3, $4, $6, 2, 'Shirt', null)`, [A, B, quiet, coach, prize(40), prize(75)]);
  await su(db, `insert into public.messages (coach_id, client_id, body) values ($1, $2, 'Well done')`, [coach, A]); await su(db, `insert into public.push_subs (endpoint, client_id, p256dh, auth) values ('https://push.test/1', $1, 'k', 'a')`, [A]);
  await su(db, `insert into public.coach_plans (client_id, coach_id, plan, note) values ($1, $2, '{"days":[1,3]}', 'n')`, [A, coach]); await su(db, `insert into public.coach_habits (client_id, coach_id, habits) values ($1, $2, '["walk"]')`, [A, coach]);
  await su(db, `insert into public.coach_programs (client_id, coach_id, program_id) values ($1, $2, 'strength3')`, [A, coach]); await su(db, `insert into public.rehab_records (client_id, programme_id, cond, record, shared_with, consent_at) values ($1, 'p1', 'knee', '{"day":3}', $2, now())`, [B, coach]);
  await su(db, `insert into public.menu_submissions (id, client_id, name, items) values ('m1', $1, 'Cafe', '[{"name":"Chai"}]')`, [A]); await su(db, `insert into public.places (client_id, name, items) values ($1, 'Home', '[]')`, [A]);
  const club = (await su(db, `insert into public.perf_clubs (name, owner_id) values ('Club', $1) returning id`, [coach]))[0].id, at = (await su(db, `insert into public.perf_athletes (club_id, user_id, name) values ($1, $2, 'Aisha') returning id`, [club, A]))[0].id;
  await su(db, `insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, report) values ($1, $2, $3, 'squat', '{"angle":91}')`, [club, at, coach]);
  return db;
}
ok('the 20 updates, in the order of go-live.md', UPDATES().length === 20 && UPDATES()[0] === '20261215_awards.sql' && UPDATES().at(-1) === '20261227_ai_usage.sql' && UPDATES().includes('20261223_hardening.sql'));
ok('no update opens or closes a transaction of its own', (F['3-switch-on.sql'].match(/^\s*(begin|commit|rollback)\s*;/gim) || []).length === 2);

const db = await live(), shape = await shapeOf(db), before = await snap(db, shape), fBefore = await fns(db);
ok('the practice server holds records in most tables', Object.values(before).filter(r => r.length).length >= 20 && before.sessions.length === 60 && before.food_days.length === 60, Object.entries(before).filter(([, r]) => !r.length).map(x => x[0]));
const look = await last(db, F['1-look-first.sql']); ok('step 1: READY, with the number of accounts', /^READY/.test(look[0].answer) && Number(look[0].accounts) === 6, look);
ok('step 4 before step 3: NOT ON', /^NOT ON/.test((await last(db, F['4-final-check.sql']))[0].answer));
const copy = await last(db, F['2-save-a-copy.sql']);
ok('step 2: every table and every row is in the copy', copy.length === Object.keys(shape).length + 1 && Object.entries(before).every(([t, r]) => { const c = copy.find(x => x.table_name === t); return c && Number(c.how_many) === r.length && c.contents.length === r.length; }));
{ const lost = []; for (const c of copy.slice(1)) if (c.contents.length) { const back = (await su(db, `select to_jsonb(x)::text j from jsonb_populate_recordset(null::public."${c.table_name}", $1::jsonb) x order by 1`, [JSON.stringify(c.contents)])).map(r => r.j); if (JSON.stringify(back) !== JSON.stringify(before[c.table_name])) lost.push(c.table_name); }
  ok('…and every row can be rebuilt from it, exactly', !lost.length, lost); }
ok('steps 1, 2 and 4 changed nothing', !differ(before, await snap(db, shape)).length && JSON.stringify(await fns(db)) === JSON.stringify(fBefore) && (await tables(db)).length === Object.keys(shape).length);

// All or nothing.
const broke = await run(db, switchOn({ beforeCommit: 'select public.no_such_function();' }));
ok('a fault in the very last line undoes everything', /no_such_function/.test(broke) && (await tables(db)).length === Object.keys(shape).length && !differ(before, await snap(db, shape)).length && JSON.stringify(await fns(db)) === JSON.stringify(fBefore), broke);
const empty = new PGlite(); await empty.exec(SHIM); ok('an empty or wrong project is refused', /STOP\. Nothing was changed/.test(await run(empty, F['3-switch-on.sql'])) && !(await tables(empty)).length && /^STOP/.test((await last(empty, F['1-look-first.sql']))[0].answer));

const e1 = await run(db, F['3-switch-on.sql']); ok('step 3 runs', !e1, e1);
const d1 = differ(before, await snap(db, shape)); ok('every old record is unchanged', !d1.length, d1);
const fin = (await last(db, F['4-final-check.sql']))[0].answer; ok('step 4: ON', /^ON\./.test(fin), fin); ok('step 1 now says it is on', /^ALREADY ON/.test((await last(db, F['1-look-first.sql']))[0].answer));
ok('nobody was put on a board', !(await su(db, 'select 1 from public.app_board_members')).length && !(await su(db, `select 1 from public.board_members where status = 'active'`)).length);
ok('an award already given stays given; two people in one place wait for the coach', (await su(db, 'select status from public.rewards where client_id = $1', [A]))[0].status === 'under_review' && (await su(db, 'select given_at from public.rewards where client_id = $1', [A]))[0].given_at !== null);

const at = (m = 0) => new Date(now - 3600e3 + m * 60e3).toISOString(), choose = (id, s, nm, m, adult = true) => as(db, id, 'select public.app_board_choose($1, $2, $3, $4) r', [s, nm, at(m), adult]).then(r => r[0].r), board = (id, p = P) => as(db, id, 'select name, score::int, me from public.app_board($1)', [p]);
const both = async id => [...await board(id), ...await board(id, LM)];
ok('members join, with a coach or without', await choose(A, 'named', 'Aisha K', 0) === 'joined' && await choose(solo, 'named', 'Solo', 0) === 'joined' && (await board(B)).length === 2);
ok('an under-18 joins only as Anonymous', await choose(teen, 'named', 'Teen Name', 0, false) === 'joined' && (await board(teen)).find(r => r.me)?.name === 'Anonymous' && !(await both(A)).some(r => /teen/i.test(r.name)));
ok('someone who has not joined is not on it', !(await both(quiet)).some(r => r.me || r.score === 70));
for (const q of [`select * from public.app_board('${P}')`, `select public.app_board_choose('named', 'X Y', now(), true)`, 'select * from public.app_board_members', 'select * from public.scores', 'select * from public.profiles', 'select * from public.food_days', `select public.join_coach('QATEST0001')`]) { const r = await tryAs(db, null, q); ok('signed out, nothing: ' + q.slice(0, 50), !!r.error || !r.rows.length, r); }
ok('a member still sees only their own records', (await as(db, A, 'select distinct client_id from public.food_days')).length === 1 && (await as(db, solo, 'select id from public.profiles')).length === 1); ok('the coach still sees their own clients only', !(await as(db, coach, 'select client_id from public.food_days where client_id = $1', [solo])).length && (await as(db, coach, 'select distinct client_id from public.food_days')).length === 4);
ok('leaving takes a member off at once', await choose(A, 'private', null, 5) === 'left' && !(await both(B)).some(r => r.name === 'Aisha K'));

// A second run.
const shape2 = await shapeOf(db), s2 = await snap(db, shape2), f2 = await fns(db), e2 = await run(db, F['3-switch-on.sql']), d2 = differ(s2, await snap(db, shape2));
ok('a second run is harmless: no record, table or function changes', !e2 && !d2.length && JSON.stringify(await shapeOf(db)) === JSON.stringify(shape2) && JSON.stringify(await fns(db)) === JSON.stringify(f2), [e2, d2]); ok('…people stay as they chose', (await board(B)).length === 2);

// Undo.
const ref = await live(); await run(ref, switchOn({ files: UPDATES() })); const noBoard = await fns(ref), refTables = await tables(ref);
const e3 = await run(db, F['UNDO-leaderboard-only.sql']); ok('undo removes the leaderboard and nothing else', !e3 && JSON.stringify(await fns(db)) === JSON.stringify(noBoard) && !differ(s2, await snap(db, shape2)).length && (await tables(db)).filter(t => !refTables.includes(t)).join() === 'app_board_members,app_board_reports', [e3, (await fns(db)).filter(f => !noBoard.includes(f)).length, noBoard.length, differ(s2, await snap(db, shape2))]);
ok('…step 4 then says NOT ON, and the board cannot be opened', /^NOT ON/.test((await last(db, F['4-final-check.sql']))[0].answer) && !!(await tryAs(db, B, `select * from public.app_board('${P}')`)).error);
ok('…and step 3 turns it on again with the same people', !(await run(db, F['3-switch-on.sql'])) && (await board(B)).length === 2);
console.log(`leaderboard-switch-on.pglite: ${n - bad} PASS, ${bad} FAIL (step 3 is ${Math.round(F['3-switch-on.sql'].length / 1024)} KB)`); process.exit(bad ? 1 : 0);
