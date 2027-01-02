// One leaderboard for the whole app (supabase/migrations/20270101_app_board.sql), in a disposable in-memory Postgres. Made-up
// accounts; no real project is touched. Run: PGLITE_DIR=<folder with @electric-sql/pglite> node tests/app-board.pglite.mjs
import { loadPg, freshDb, apply, as, tryAs, su, U } from './lib/club-pg.mjs';
import { notRun } from './lib/need-pg.mjs';
import { compWeekKey, legacyMonthOf } from '../js/periods.js';
const PGlite = await loadPg(); if (!PGlite) notRun('app-board.pglite');
let n = 0, bad = 0; const ok = (m, c, got) => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : ' ' + JSON.stringify(got).slice(0, 400)}`); };
const UP = 'supabase/migrations/20270101_app_board.sql', db = await freshDb(PGlite); await apply(db, [UP]);
const now = Date.now(), W = compWeekKey(now), P = 'W' + W, LM = legacyMonthOf(now).id, coach = U(1), id = {};
const add = async (name, i, { withCoach = false, pts = null } = {}) => { id[name] = U(i); await su(db, 'insert into auth.users (id, email) values ($1, $2)', [id[name], `${name}@test.invalid`]); await su(db, 'update public.profiles set name = $1, coach_id = $2 where id = $3', [name + ' Realname', withCoach ? coach : null, id[name]]); if (pts != null) await as(db, id[name], 'insert into public.scores (client_id, week, score) values ($1, $2, $3)', [id[name], W, pts]); };
await su(db, 'insert into auth.users (id, email) values ($1, $2)', [coach, 'c@test.invalid']); await su(db, `update public.profiles set role = 'coach', name = 'Coach', invite_code = 'QA1' where id = $1`, [coach]);
await add('client', 10, { withCoach: true, pts: 70 }); await add('alone', 11, { pts: 90 }); await add('teen', 12, { pts: 50 }); await add('quiet', 13, { pts: 99 }); await add('viewer', 14); await add('r3', 15);
const at = (m = 0) => new Date(now - 3600e3 + m * 60e3).toISOString();
const choose = async (who, state, name, when = at(), adult = true) => (await as(db, id[who], 'select public.app_board_choose($1, $2, $3, $4) as r', [state, name, when, adult]))[0].r;
const board = (who, p = P) => as(db, id[who], 'select rank::int, name, score::int, me, players::int, ref from public.app_board($1)', [p]);
// An old yes to the coach's board is not a yes to the whole app.
await as(db, id.client, `select public.board_consent('named', $1, 'k1', 1)`, [new Date().toISOString()]);
ok('nobody is carried over from a coach\'s board', (await board('viewer')).length === 0);
ok('a client joins', await choose('client', 'named', 'Bilal') === 'joined'); ok('a member with no coach joins', await choose('alone', 'named', '  Sana   K ') === 'joined');
ok('an under-18 joins without a name, whatever is sent', await choose('teen', 'named', 'Teen Name', at(), false) === 'joined');
let b = await board('viewer');
ok('one board, in order, for someone who only looks', b.map(r => r.name).join() === 'Sana K,Bilal,Anonymous' && b.map(r => r.rank).join() === '1,2,3' && b[0].players === 3, b);
ok('a member who never joined is not on it, with the most points', !b.some(r => r.score === 99));
ok('no real name and no account id', !/Realname/.test(JSON.stringify(b)) && !Object.values(id).some(x => JSON.stringify(b).includes(x)));
ok('each sees their own row', (await board('teen')).find(r => r.me)?.rank === 3);
ok('the month board has the same people', (await board('alone', LM)).length === 3, await board('alone', LM));
for (const bad1 of ['a', 'call 0501234567', 'site.com', 'Coach', '<b>x</b>', 'me@x.com', '']) ok(`name refused: ${bad1 || '(empty)'}`, await choose('client', 'named', bad1, at(1)) === 'name');
ok('an Arabic name is fine', await choose('client', 'named', 'بلال', at(2)) === 'joined');
// Leaving.
ok('leaving works', await choose('alone', 'private', null, at(5)) === 'left' && !(await board('viewer')).some(r => r.name === 'Sana K'));
ok('an older join from another phone cannot undo it', await choose('alone', 'named', 'Sana', at(4)) === 'stale' && await choose('alone', 'named', 'Sana', at(5)) === 'stale');
ok('a new yes can', await choose('alone', 'named', 'Sana', at(6)) === 'joined'); ok('an old leave cannot undo that', await choose('alone', 'private', null, at(5)) === 'joined' && (await board('viewer'))[0].name === 'Sana');
ok('a clock far ahead is refused', await choose('quiet', 'named', 'Quiet', new Date(now + 3 * 864e5).toISOString()) === 'clock');
// Reports.
const ref = (await board('viewer'))[0].ref, rep = who => as(db, id[who], 'select public.app_board_report($1) as r', [ref]).then(r => r[0].r);
await rep('viewer'); await rep('viewer'); ok('one person counts once', (await board('client'))[0].name === 'Sana'); ok('not your own name', await rep('alone') === false);
await rep('client'); await rep('r3'); ok('three people hide the name, the place stays', (await board('client'))[0].name === 'Anonymous' && (await board('client'))[0].rank === 1);
await choose('alone', 'named', 'Newname', at(9)); ok('a new name waits for the owner', (await board('client'))[0].name === 'Anonymous');
// Nobody writes or reads the tables directly.
for (const q of [`insert into public.app_board_members (client_id, active, choice_at) values ('${id.viewer}', true, now())`, `update public.app_board_members set active = true`, `select * from public.app_board_reports`]) ok('refused: ' + q.slice(0, 42), !!(await tryAs(db, id.viewer, q)).error);
ok('a member reads only their own place', (await as(db, id.teen, 'select client_id from public.app_board_members')).length === 1);
ok('a signed-out visitor gets nothing', !!(await tryAs(db, null, `select * from public.app_board('${P}')`)).error); ok('a made-up period is refused', !!(await tryAs(db, id.viewer, `select * from public.app_board('W2026-12-29')`)).error);
ok('the coach\'s own board is as it was', (await as(db, coach, `select name from public.leaderboard_v2($1)`, [P])).length === 1);
await su(db, 'delete from auth.users where id = $1', [id.alone]).catch(() => {}); await su(db, 'delete from public.profiles where id = $1', [id.alone]); ok('deleting an account removes the place', !(await board('viewer')).some(r => r.score === 90));
// 1 Jan 2027: never on a server without the security step, or with schema.sql alone, as the live project is today.
for (const [what, keep] of [['schema.sql only', () => false], ['every update but the security step', f => !/20261223_hardening|20270101_app_board/.test(f)]]) {
  const d2 = await freshDb(PGlite, keep), e = await apply(d2, [UP]).then(() => '', x => x.message);
  ok(`refuses: ${what}`, /STOP\. Nothing was changed/.test(e), e); ok(`…and leaves nothing behind: ${what}`, (await su(d2, `select to_regclass('public.app_board_members') as t, to_regprocedure('public.app_board(text)') as f`)).every(r => !r.t && !r.f)); }
// Who can see and who is seen.
{ const gone = `select * from public.app_board('${P}')`;
  for (const q of [gone, `select public.app_board_choose('named', 'Nobody', now(), true)`, `select public.app_board_report('${id.teen}')`, 'select * from public.app_board_members', 'select * from public.app_board_reports', 'select * from public.scores']) { const r = await tryAs(db, null, q); ok('signed out, nothing: ' + q.slice(0, 48), !!r.error || r.rows.length === 0, r); }
  ok('an under-18 never has a name on the board, in the week or the month', ![...await board('viewer'), ...await board('viewer', LM)].some(r => /teen/i.test(r.name)) && !(await su(db, 'select alias from public.app_board_members where client_id = $1', [id.teen]))[0].alias);
  ok('someone who never joined is on neither board', ![...await board('quiet'), ...await board('quiet', LM)].some(r => r.me || r.score === 99));
  await choose('teen', 'private', null, at(20)); ok('leaving takes a member off both boards at once', ![...await board('viewer'), ...await board('viewer', LM), ...await board('teen')].some(r => r.score === 50 || r.me), await board('viewer'));
  ok('…and joining again works', await choose('teen', 'anonymous', null, at(21), false) === 'joined' && (await board('teen')).some(r => r.me && r.name === 'Anonymous')); }
await apply(db, [UP]); ok('safe to run twice', (await board('viewer')).length === 2);
await apply(db, ['supabase/migrations/rollback/20270101_app_board_down.sql']); ok('rollback closes it', !!(await tryAs(db, id.viewer, `select * from public.app_board('${P}')`)).error);
await apply(db, [UP]); ok('and it opens again with the same people', (await board('viewer')).length === 2);
await db.close(); console.log(`app-board.pglite: ${n - bad} PASS, ${bad} FAIL`); process.exitCode = bad ? 1 : 0;
