// Community server, Stage C (Implementation Brief 03, 26 Dec 2026): the collective goal and its reward status (C8) and
// verified local updates (C10), on the real schema with every migration, exercised by separate ordinary signed-in
// accounts in a disposable in-memory Postgres (PGlite). Synthetic accounts only. The calls go through the app's own
// client (js/community/api.js); the one call that client does not name yet (club_goal_consent) goes through the same
// transport by its server name.
//
// Run:  PGLITE_DIR=/tmp/pg node tests/club-c.pglite.mjs     (how to install PGlite: tests/lib/club-pg.mjs)
// Without PGlite it prints NOT RUN, which is not a pass; with REQUIRE_PGLITE=1 it fails (tests/lib/need-pg.mjs).
//
// Acceptance matrix rows covered (brief §12): 09 (small groups for a goal window: 0, 1, 9, 10 and more; a running
// total that would give a withheld window away; a lost reply and a retry for the reward), 10 for stage C (a local
// report expires, a collective goal is corrected, a reward release is retried: each ends in the right no-action).
import { notRun } from './lib/need-pg.mjs';
import { loadPg, freshDb, apply, as, tryAs, su, transport, people, switches, hostedClub, read, MIGRATIONS } from './lib/club-pg.mjs';
import { makeApi, clubError } from '../js/community/api.js';

const PGlite = await loadPg();
if (!PGlite) notRun('club-c.pglite');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)); } };
const code = async p => { try { await p; return 'ok'; } catch (e) { return e.code || (e.offline ? 'offline' : e.message); } };
const api = (db, uid, o) => makeApi(transport(db, uid, o));
const A = 'supabase/migrations/20261225_club_a.sql', A_DOWN = 'supabase/migrations/rollback/20261225_club_a_down.sql';
const C = 'supabase/migrations/20261226_club_c.sql', C_DOWN = 'supabase/migrations/rollback/20261226_club_c_down.sql';
const C_TABLES = ['club_goals', 'club_goal_corrections', 'club_goal_consents', 'club_rewards', 'club_reward_events', 'club_venues', 'club_venue_picks', 'club_venue_reports'];
const C_FUNCS = ['club_goal_save', 'club_goal_consent', 'club_goal_release', 'club_goal_view', 'club_reward_release', 'club_reward_correct', 'club_venues', 'club_venue_pick', 'club_venue_report', 'club_venue_report_withdraw', 'club_venue_review', 'club_venue_updates', 'club_venue_queue', 'club_c_export', 'club_c_delete_mine'];
const tables = async db => (await su(db, `select count(*)::int n from information_schema.tables where table_schema = 'public'`))[0].n;
const funcs = async (db, schema) => (await su(db, `select p.proname n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = $1`, [schema])).map(x => x.n);
/** The member's own yes or no to the goal. Not in js/community/api.js yet, so it is called by its server name. */
const consent = async (db, uid, gid, on = true) => { try { return await transport(db, uid).rpc('club_goal_consent', { gid, is_on: on }); } catch (e) { throw clubError(e); } };
const join = async (db, coachApi, club, uid) => (await api(db, uid).join(await coachApi.invite(club)));

/* ============ 1 · migration order, re-run, rollback, re-apply ============ */
{
  const db = await freshDb(PGlite, f => f < C);
  const before = await tables(db), aFuncs = (await funcs(db, 'public')).filter(n => n.startsWith('club_')).sort().join(), xFuncs = (await funcs(db, 'clubx')).sort().join();
  const colsOfA = async () => JSON.stringify(await su(db, `select table_name t, column_name c, data_type d from information_schema.columns where table_schema = 'public' and table_name in ('club_releases', 'club_reports', 'club_claims', 'club_members', 'club_switches', 'clubs', 'profiles') order by 1, 2`));
  const colsBefore = await colsOfA();
  // 26 Dec 2026 (audit N2): 20261225_ig_recipes.sql now sorts between the two stages. What matters is the order and that
  // nothing in between touches a community table, so that is what is checked; "straight after" was an accident of the list.
  const order = MIGRATIONS(), between = order.slice(order.indexOf(A) + 1, order.indexOf(C));
  ok('this migration sorts after Stage A, and no file in between touches the community tables', order.includes(A) && order.indexOf(C) > order.indexOf(A) && between.every(f => !/\bclub(s|x)?(_|\.|\b)/i.test(read(f).replace(/--.*$/gm, ''))), between);
  await apply(db, [C]); await apply(db, [C]);
  ok('the migration applies on top of Stage A, and a second run changes nothing', (await tables(db)) === before + C_TABLES.length);
  const have = await funcs(db, 'public');
  ok('every stage C function exists after it', C_FUNCS.every(n => have.includes(n)), C_FUNCS.filter(n => !have.includes(n)));
  ok('no existing table was altered (Stage A tables and profiles keep exactly their columns)', (await colsOfA()) === colsBefore && colsBefore.length > 200);
  const P = await people(db, ['c']); const club = await hostedClub(db, P.c);
  await su(db, `insert into public.club_releases (kind, ref_id, window_no, payload) values ('goal', gen_random_uuid(), 1, '{"status":"withheld"}'), ('poll', gen_random_uuid(), 0, '{"status":"withheld"}')`);
  await su(db, `insert into public.club_venues (club_id, name) values ($1, 'Test Gym')`, [club]);
  await apply(db, [C_DOWN]);
  ok('the rollback removes the eight stage C tables and nothing else', (await tables(db)) === before);
  ok('…and every stage C function, while every Stage A function and helper is exactly as before',
    (await funcs(db, 'public')).filter(n => n.startsWith('club_')).sort().join() === aFuncs && (await funcs(db, 'clubx')).sort().join() === xFuncs);
  ok('…and the frozen goal totals this stage wrote, leaving Stage A\'s own frozen rows', (await su(db, `select kind from public.club_releases`)).map(x => x.kind).join() === 'poll');
  await apply(db, [C_DOWN]);
  ok('the rollback can be run twice', (await tables(db)) === before);
  await apply(db, [C]);
  ok('the migration applies again after a rollback', (await tables(db)) === before + C_TABLES.length && (await su(db, `select count(*)::int n from public.club_venues`))[0].n === 0);
  await apply(db, [C_DOWN, A_DOWN]);
  ok('rolling back stage C and then Stage A leaves no community table or function', !(await su(db, `select 1 from information_schema.tables where table_schema = 'public' and table_name like 'club%'`)).length
    && !(await funcs(db, 'public')).some(n => n.startsWith('club_')));
  await db.close();
}

const db = await freshDb(PGlite);
const CROWD = Array.from({ length: 12 }, (_, i) => `g${i}`);
const P = await people(db, ['coach', 'coach2', 'sara', 'ali', 'hira', 'outsider', 'mod', 'omar', ...CROWD]);
const G = CROWD.map(n => P[n]);
const Coach = api(db, P.coach), Coach2 = api(db, P.coach2), Sara = api(db, P.sara), Ali = api(db, P.ali), Hira = api(db, P.hira), Out = api(db, P.outsider), Mod = api(db, P.mod);
await switches(db, ['a1', 'a4']);
const club = await hostedClub(db, P.coach), club2 = await hostedClub(db, P.coach2, 'Another club', 'Asia/Dubai');
for (const uid of [P.sara, P.ali, P.hira, P.omar, ...G]) { await su(db, `delete from public.club_attempts`); await join(db, Coach, club, uid); }
await su(db, `delete from public.club_attempts`);
const today = (await su(db, `select (now() at time zone 'Asia/Karachi')::date::text d`))[0].d;
const today2 = (await su(db, `select (now() at time zone 'Asia/Dubai')::date::text d`))[0].d;
const mkChallenge = async (C0, c, day) => { const id = await C0.responseSave({ club: c, kind: 'challenge', template: 'consistency-30', title: '30 days of consistency', body: 'Your own plan, one day at a time.', starts_on: day }); await C0.responsePublish(id); return id; };
let ch = await mkChallenge(Coach, club, today);
for (const uid of [P.sara, P.ali, ...G]) await api(db, uid).challengeJoin(ch);
const RULES = 'Together we count the days people add to the challenge. Each person counts for at most 3 days in a 5-day window. Totals are shared after each window closes.';
const draft = { club, challenge: ch, target: 45, cap: 3, window_days: 5, windows: 6, starts_on: today, rules: RULES, resource: 'resource:workshop-recording-1' };
/** Seeded days, by the server's own hands: member × window → n days from the first day of that window. */
const days = async (uid, win, n) => { for (let i = 0; i < n; i++) await su(db, `insert into public.club_claims (challenge_id, user_id, day, basis) values ($1, $2, $3::date + $4::int, 'local-check') on conflict do nothing`, [ch, uid, today, (win - 1) * 5 + i]); };
/** Move the whole story d days into the past (the test's clock). */
const shift = async d => {
  await su(db, `update public.club_responses set starts_on = starts_on - $1::int, ends_on = ends_on - $1::int where kind = 'challenge'`, [d]);
  await su(db, `update public.club_goals set starts_on = starts_on - $1::int`, [d]); await su(db, `update public.club_claims set day = day - $1::int`, [d]);
  await su(db, `update public.club_joins set joined_on = joined_on - $1::int`, [d]);
  await su(db, `update public.club_goal_consents set given_at = given_at - make_interval(days => $1::int)`, [d]);
  await su(db, `update public.club_rewards set expires_at = expires_at - make_interval(days => $1::int)`, [d]);
};
const snap = async () => JSON.stringify(await su(db, `select window_no, payload from public.club_releases where kind = 'goal' order by ref_id, window_no`));

/* ============ 2 · everything off by default ============ */
let goal;
{
  ok('goal switch off: nothing can be set, chosen, read or released', (await code(Coach.goalSave(draft))) === 'off' && (await code(Sara.goalView(club))) === 'off');
  ok('venue switch off: no choice, no report, no update', (await code(Sara.venuePick(P.sara))) === 'off' && (await code(Sara.venueReport(P.sara, 'bench'))) === 'off' && (await code(Sara.venueUpdates())) === 'off');
  ok('venue switch off: my list still answers, empty', (await Sara.venues()).on === false && (await Sara.venues()).venues.length === 0);
  await switches(db, ['a1', 'a4', 'c8', 'c10']);
}

/* ============ 3 · the tables are closed; only the functions answer ============ */
{
  const leaks = [];
  for (const t of C_TABLES) { if (!(await tryAs(db, P.sara, `select count(*)::int n from public.${t}`)).error) leaks.push(`${t}: select`); if (!(await tryAs(db, null, `select count(*)::int n from public.${t}`)).error) leaks.push(`${t}: anon`); }
  ok('a signed-in member can read no stage C table directly (8 tables), and nobody signed out can either', !leaks.length, leaks);
  const w = [await tryAs(db, P.sara, `insert into public.club_venues (club_id, name) values ($1, 'My gym')`, [club]), await tryAs(db, P.sara, `update public.club_rewards set state = 'released'`),
    await tryAs(db, P.sara, `insert into public.club_goal_consents (goal_id, user_id) values (gen_random_uuid(), $1)`, [P.ali]), await tryAs(db, P.sara, `delete from public.club_venue_reports`)];
  ok('a member cannot add a venue, open a reward, say yes for someone else or delete reports', w.every(x => x.error), w.map(x => x.error || 'ALLOWED'));
  const h = [await tryAs(db, P.sara, `select clubx.goal_shared(gen_random_uuid())`), await tryAs(db, P.sara, `select clubx.reward_eval(gen_random_uuid(), 'x', null)`), await tryAs(db, P.sara, `select clubx.venue_shown(gen_random_uuid())`)];
  ok('the stage C helper functions cannot be called from the app', h.every(x => x.error), h.map(x => x.error || 'ALLOWED'));
  ok('signed out: the stage C functions refuse', (await code(api(db, null).goalView(club))) !== 'ok' && (await code(api(db, null).venues())) !== 'ok' && (await code(api(db, null).venueUpdates())) !== 'ok');
  ok('every stage C function is closed to signed-out callers and open to signed-in ones', (await su(db, `select p.proname n, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') b from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = any ($1)`, [C_FUNCS])).every(x => !x.a && x.b));
  const cols = await su(db, `select table_name t, column_name c, data_type d from information_schema.columns where table_schema = 'public' and table_name = any ($1)`, [C_TABLES]);
  ok('no stage C table has a free-form JSON column, a place on a map, a visit record, a photo, a timetable, money or points',
    !cols.some(x => x.d === 'jsonb' || /lat|lng|lon$|geo|gps|coord|photo|image|visit|hours|timetable|schedule|price|amount|money|cash|points|discount|sponsor|donat|subscr/.test(x.c)), cols.filter(x => x.d === 'jsonb').map(x => x.c));
  const fk = await su(db, `select c.conrelid::regclass::text t, c.confdeltype d from pg_constraint c where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.conrelid::regclass::text = any ($1)`, [C_TABLES.map(t => t)]);
  ok('every account column in the stage C tables goes when the account goes', fk.length >= 6 && fk.every(x => x.d === 'c'), fk);
  const src = read('js/community/api.js'), miss = [];
  for (const m of src.matchAll(/call\('(club_(?:goal|reward|venue)[a-z_]*)'(?:, \{([^}]*)\})?\)/g)) {
    const want = (m[2] || '').split(',').map(s => s.split(':')[0].trim()).filter(Boolean);
    const row = (await su(db, `select p.proargnames a from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = $1`, [m[1]]))[0];
    if (!row || want.some(k => !(row.a || []).includes(k)) || (row.a || []).length !== want.length) miss.push(`${m[1]}(${want.join(', ')}) vs (${(row?.a || []).join(', ')})`);
  }
  ok('every stage C call in js/community/api.js has a server function with exactly those argument names (13 calls)', !miss.length && [...src.matchAll(/call\('club_(?:goal|reward|venue)/g)].length === 13, miss); // 13 since goalConsent was added to api.js (25 Dec 2026)
}

/* ============ 4 · who may set a goal ============ */
{
  ok('a member cannot set a goal', (await code(Sara.goalSave(draft))) === 'not-publisher');
  ok('a coach of another club cannot set one for this club', (await code(Coach2.goalSave(draft))) === 'not-publisher');
  await su(db, `update public.club_roles set revoked_at = now() where club_id = $1 and user_id = $2`, [club, P.coach]);
  ok('a coach whose role was revoked cannot set one', (await code(Coach.goalSave(draft))) === 'not-publisher');
  await su(db, `update public.club_roles set revoked_at = null where club_id = $1 and user_id = $2`, [club, P.coach]);
  ok('a reward resource must be an id of something in the app, never an address', (await code(Coach.goalSave({ ...draft, resource: 'https://example.com/video' }))) === 'text' && (await code(Coach.goalSave({ ...draft, resource: 'workshop' }))) === 'text');
  ok('founding rules with a link or markup are refused', (await code(Coach.goalSave({ ...draft, rules: 'See www.example.com' }))) === 'text' && (await code(Coach.goalSave({ ...draft, rules: '<b>win</b>' }))) === 'text');
  ok('windows must fit inside the challenge they reuse', (await code(Coach.goalSave({ ...draft, windows: 7 }))) === 'dates' && (await code(Coach.goalSave({ ...draft, starts_on: '2020-01-01' }))) === 'dates');
  ok('a cap above the window length, or a target under 10, is refused', (await code(Coach.goalSave({ ...draft, cap: 6 }))) === 'dates' && (await code(Coach.goalSave({ ...draft, target: 5 }))) === 'dates');
  ok('a goal cannot reuse another club\'s challenge or a plain response', (await code(Coach.goalSave({ ...draft, challenge: club2 }))) === 'not-live');
  goal = await Coach.goalSave(draft);
  ok('the coach saves a draft goal', /^[0-9a-f-]{36}$/.test(goal));
  ok('one goal per club at a time', (await code(Coach.goalSave(draft))) === 'state');
  ok('a draft is not shown to members', (await Sara.goalView(club)).goal === null && (await code(Sara.goalView(goal))) === 'not-member' && (await code(consent(db, P.sara, goal))) === 'not-live');
  ok('an outsider sees no goal, by goal id or by club id', (await code(Out.goalView(goal))) === 'not-member' && (await code(Out.goalView(club))) === 'not-member');
  await Coach.goalSave({ ...draft, id: goal, rules: RULES + ' Nobody is asked to do more than their own plan.' });
  ok('a draft can be edited', (await Coach.goalView(goal)).goal.rules.endsWith('own plan.') && (await Coach.goalView(goal)).goal.state === 'draft');
  ok('a member cannot start it', (await code(Sara.goalSave({ id: goal, action: 'start' }))) === 'not-publisher');
  await Coach.goalSave({ id: goal, action: 'start' });
  ok('once started, the rules and numbers cannot be edited', (await code(Coach.goalSave({ ...draft, id: goal, target: 20 }))) === 'not-draft' && (await Coach.goalView(goal)).goal.target === 45);
  const v = await Sara.goalView(club);
  ok('a member sees the founding rules, the cap, the windows and the dates', v.goal.id === goal && v.goal.rules.startsWith('Together we count') && v.goal.cap === 3 && v.goal.windows === 6 && v.goal.window_days === 5 && v.goal.state === 'running');
  ok('the reward starts locked, and the resource is not shown to a member', v.reward.state === 'locked' && v.reward.resource === null && (await Coach.goalView(goal)).reward.resource === 'resource:workshop-recording-1');
  ok('setting a goal touched no points, prize, score or profile', (await su(db, `select count(*)::int n from public.scores`))[0].n === 0 && (await su(db, `select count(*)::int n from public.rewards`))[0].n === 0);
}

/* ============ 5 · a yes to the goal is its own choice ============ */
{
  ok('joining the challenge said nothing about the goal: nobody is counted yet', (await su(db, `select count(*)::int n from public.club_goal_consents`))[0].n === 0 && (await Sara.goalView(goal)).consent === null);
  ok('an outsider cannot say yes', (await code(consent(db, P.outsider, goal))) === 'not-member');
  for (const uid of G) await consent(db, uid, goal);
  const c1 = await consent(db, G[0], goal), c2 = await consent(db, G[0], goal);
  ok('saying yes twice is one yes with the same date', c1.consent === true && c1.since === c2.since && (await su(db, `select count(*)::int n from public.club_goal_consents where user_id = $1`, [G[0]]))[0].n === 1);
  ok('my own view shows my choice; the coach view shows nobody\'s', (await api(db, G[0]).goalView(goal)).consent.on === true && (await Coach.goalView(goal)).consent === null && !JSON.stringify(await Coach.goalView(goal)).includes(G[0]));
  ok('the coach sees how many said yes only from 10 people up', (await Coach.goalView(goal)).people === 12 && (await api(db, G[0]).goalView(goal)).people === null);
  // The story: w1 12 people (one of them over the cap), w2 9 + Sara, w3 9, w4 10 + Sara, w5 one person, w6 nobody.
  for (let i = 0; i < 12; i++) await days(G[i], 1, i === 0 ? 5 : 2);
  for (let i = 0; i < 9; i++) { await days(G[i], 2, 2); await days(G[i], 3, 2); }
  for (let i = 0; i < 10; i++) await days(G[i], 4, 2);
  await days(G[0], 5, 2);
  for (const w of [1, 2, 4]) await days(P.sara, w, 2);
  await days(P.ali, 1, 3); await days(P.ali, 2, 3);
}

/* ============ 6 · windows: nothing live, 10 people, frozen ============ */
let w1;
{
  const open = await Coach.goalRelease(goal, 1);
  ok('before a window closes there is no figure at all', open.status === 'open' && !('days' in open) && (await Sara.goalView(goal)).windows.length === 0 && !/"days"|"cumulative"/.test(JSON.stringify(await Coach.goalView(goal))));
  ok('a window number outside the goal is refused', (await code(Coach.goalRelease(goal, 0))) === 'window' && (await code(Coach.goalRelease(goal, 7))) === 'window');
  await shift(5);
  ok('a member cannot ask for a release', (await code(Sara.goalRelease(goal, 1))) === 'not-publisher' && (await code(Coach2.goalRelease(goal, 1))) === 'not-publisher');
  await consent(db, P.sara, goal);   // a late yes: after window 1 closed, before it was released
  w1 = await Coach.goalRelease(goal, 1);
  ok('window 1 (12 people): the total is shared, with the cap applied (5 days count as 3)', w1.status === 'released' && w1.days === 25 && w1.cumulative === 25 && w1.shared_total === 25 && w1.min === 10);
  ok('…a yes given after the window closed adds nothing to it, and days without a yes never count', w1.days === 11 * 2 + 3);
  ok('the released window says how the days are known, and never "verified"', /self-reported/.test(w1.basis) && !/verified/i.test(JSON.stringify(w1)));
  ok('the release holds no person, no count of people and no per-person figure', Object.keys(w1).sort().join() === 'basis,cap,cumulative,cumulative_why,days,from,min,shared_total,status,to,window' && !Object.values(P).some(id => JSON.stringify(w1).includes(id)));
  ok('asking again gives the same frozen answer', JSON.stringify(await Coach.goalRelease(goal, 1)) === JSON.stringify(w1) && JSON.stringify((await Sara.goalView(goal)).windows) === JSON.stringify([w1]));
  ok('the reward is still locked, and asking to open it opens nothing', (await Coach.rewardRelease(goal)).state === 'locked' && (await su(db, `select opened from public.club_rewards where goal_id = $1`, [goal]))[0].opened === 0);

  /* frozen after a deletion */
  await as(db, G[11], `select public.delete_my_account()`);
  ok('a contributor deletes their account: their days are gone from the server', !(await su(db, `select 1 from public.club_claims where user_id = $1`, [G[11]])).length && !(await su(db, `select 1 from public.club_goal_consents where user_id = $1`, [G[11]])).length);
  ok('…and the released figure does not move', JSON.stringify(await Coach.goalRelease(goal, 1)) === JSON.stringify(w1));
  /* frozen after a correction */
  const before = await snap();
  await Coach.goalSave({ id: goal, action: 'correct', rules: RULES + ' Corrected: rest days you say you followed count too.' });
  const cv = await Sara.goalView(goal);
  ok('a correction to a started goal is a numbered record members can see', cv.goal.version === 2 && cv.goal.corrections.length === 1 && cv.goal.corrections[0].rules_changed === true && cv.goal.rules.includes('Corrected'));
  ok('…kept with what the rules were before', (await su(db, `select rules_was, rules_now from public.club_goal_corrections where goal_id = $1`, [goal]))[0].rules_was.endsWith('own plan.'));
  ok('a member cannot correct a goal', (await code(Sara.goalSave({ id: goal, action: 'correct', rules: 'Mine now' }))) === 'not-publisher');
  ch = await Coach.responseCorrect(ch, '30 days of consistency', 'Your own plan, one day at a time. Rest days count.');
  ok('the goal or its challenge being corrected moves no released figure', (await snap()) === before && JSON.stringify((await Sara.goalView(goal)).windows) === JSON.stringify([w1]));
  ok('a correction changed nobody\'s choice and nobody\'s days', (await su(db, `select count(*)::int n from public.club_goal_consents where withdrawn_at is null`))[0].n === 12 && (await su(db, `select count(*)::int n from public.club_claims where user_id = $1`, [P.sara]))[0].n === 6);
}

/* ============ 7 · the minimum, a late joiner, successive releases ============ */
{
  await shift(5);
  const w2 = await Coach.goalRelease(goal, 2);
  ok('window 2 (exactly 10 people, the late joiner among them): shared', w2.status === 'released' && w2.days === 20);
  ok('the late joiner counts from the window after their yes, never backwards', w2.days === 9 * 2 + 2 && JSON.stringify(await Coach.goalRelease(goal, 1)) === JSON.stringify(w1));
  ok('the corrected challenge still feeds the goal (its days moved to the new version)', w2.days > 0 && (await su(db, `select count(*)::int n from public.club_claims where challenge_id = $1`, [ch]))[0].n > 0);
  ok('successive releases cannot single out the person who left: the running total is built from the frozen windows', w2.cumulative === 45 && w2.cumulative - w2.days === w1.days);
  ok('…although a live recount of window 1 would now be 2 lower', (await su(db, `select coalesce(sum(least(n, 3)), 0)::int s from (select count(*)::int n from public.club_claims c join public.club_goal_consents s on s.user_id = c.user_id where c.day < (select starts_on + 5 from public.club_goals where id = $1) and s.given_at < now() - interval '9 days' group by c.user_id) q`, [goal]))[0].s === 23);
  ok('reaching the target on shared figures makes the reward earned, not opened', (await Sara.goalView(goal)).reward.state === 'earned' && (await Sara.goalView(goal)).reward.resource === null && (await su(db, `select opened from public.club_rewards where goal_id = $1`, [goal]))[0].opened === 0);
}

/* ============ 8 · the reward: locked, earned, released once, corrected ============ */
{
  ok('a member or another club\'s coach cannot open or reverse a reward', (await code(Sara.rewardRelease(goal))) === 'not-publisher' && (await code(Coach2.rewardRelease(goal))) === 'not-publisher' && (await code(Sara.rewardCorrect(goal, 'corrected'))) === 'not-publisher');
  /* a corrected goal: the target moves, and the status follows the shared total without opening anything */
  await Coach.goalSave({ id: goal, action: 'correct', target: 50 });
  ok('the target is corrected upward: the reward is locked again, and the change is recorded', (await Coach.goalView(goal)).reward.state === 'locked' && (await Coach.rewardRelease(goal)).state === 'locked'
    && (await su(db, `select was, became, why from public.club_reward_events where goal_id = $1 order by at desc limit 1`, [goal]))[0].why === 'goal-correction');
  await Coach.goalSave({ id: goal, action: 'correct', target: 45 });
  ok('corrected back: earned again, still not opened, and the released figures never moved', (await Coach.goalView(goal)).reward.state === 'earned' && (await Sara.goalView(goal)).windows[0].days === 25 && (await Sara.goalView(goal)).goal.corrections.length === 3);
  /* reconcile before release */
  await su(db, `update public.club_releases set payload = payload || '{"days": 5}' where kind = 'goal' and ref_id = $1 and window_no = 2`, [goal]);
  const held = await Coach.rewardRelease(goal);
  ok('the total is added up again before release: figures that do not add up open nothing', held.held === 'reconcile' && held.state === 'earned' && held.opened === 0);
  await su(db, `update public.club_releases set payload = payload || '{"days": 20}' where kind = 'goal' and ref_id = $1 and window_no = 2`, [goal]);
  /* a lost reply, then a retry, then a second phone */
  let lost = false;
  const Flaky = api(db, P.coach, { fail: async (name, when) => { if (name === 'club_reward_release' && when === 'after' && !lost) { lost = true; throw new TypeError('Failed to fetch'); } } });
  ok('the reply to the release is lost on the way back', (await code(Flaky.rewardRelease(goal))) === 'offline' && (await su(db, `select state, opened from public.club_rewards where goal_id = $1`, [goal]))[0].state === 'released');
  const r1 = await Flaky.rewardRelease(goal), r2 = await Coach.rewardRelease(goal);
  ok('the retry and a second phone get the same answer', r1.state === 'released' && JSON.stringify(r1) === JSON.stringify(r2) && r1.resource === 'resource:workshop-recording-1');
  ok('…and it was opened once: one release in the record, the counter at 1', (await su(db, `select count(*)::int n from public.club_reward_events where goal_id = $1 and became = 'released'`, [goal]))[0].n === 1 && r2.opened === 1);
  ok('the counter cannot go past 1 even by the server\'s own hand', !!(await su(db, `update public.club_rewards set opened = 2 where goal_id = $1`, [goal]).then(() => null, e => e.message)));
  ok('a member now sees the reward as released, with the resource id', (await Sara.goalView(goal)).reward.state === 'released' && (await Sara.goalView(goal)).reward.resource === 'resource:workshop-recording-1');
  ok('opening a reward wrote no points, prize or score', (await su(db, `select count(*)::int n from public.scores`))[0].n === 0 && (await su(db, `select count(*)::int n from public.rewards`))[0].n === 0);
  ok('an unknown new state is refused', (await code(Coach.rewardCorrect(goal, 'released'))) === 'action' && (await code(Coach.rewardCorrect(goal, 'expired'))) === 'state');
  const cor = await Coach.rewardCorrect(goal, 'corrected');
  ok('a correction is a recorded new state', cor.state === 'corrected' && (await su(db, `select was, became, why, by_user from public.club_reward_events where goal_id = $1 and became = 'corrected'`, [goal]))[0].was === 'released');
  ok('correcting twice records it once', (await Coach.rewardCorrect(goal, 'corrected')).state === 'corrected' && (await su(db, `select count(*)::int n from public.club_reward_events where goal_id = $1 and became = 'corrected'`, [goal]))[0].n === 1);
  ok('a corrected reward cannot be opened a second time', (await Coach.rewardRelease(goal)).state === 'corrected' && (await su(db, `select count(*)::int n from public.club_reward_events where goal_id = $1 and became = 'released'`, [goal]))[0].n === 1
    && (await Sara.goalView(goal)).reward.state === 'corrected' && (await Sara.goalView(goal)).reward.resource === null);
}

/* ============ 9 · 9 people, then a running total that would give them away, then 1 and 0 ============ */
{
  await shift(10);
  const w4 = await Coach.goalRelease(goal, 4), w3 = await Coach.goalRelease(goal, 3);
  ok('window 3 (9 people): withheld, with no figure and no zero', w3.status === 'withheld' && w3.days === null && w3.cumulative === null && w3.why === 'fewer-than-10' && !/"days": ?0/.test(JSON.stringify(w3)));
  ok('asking for window 4 first still froze window 3 first, in order', (await su(db, `select released_at from public.club_releases where kind = 'goal' and ref_id = $1 and window_no = 3`, [goal]))[0].released_at <= (await su(db, `select released_at from public.club_releases where kind = 'goal' and ref_id = $1 and window_no = 4`, [goal]))[0].released_at);
  ok('window 4 (11 people): its own total is shared', w4.status === 'released' && w4.days === 22);
  ok('…but the running total is withheld: with window 2\'s running total it would give window 3 away', w4.cumulative === null && w4.cumulative_why === 'earlier-window-withheld');
  const view = await Sara.goalView(goal), nums = JSON.stringify(view.windows);
  ok('no payload holds the withheld window (18) or a total that includes it (85, 63)', w4.shared_total === 67 && !/\b(18|85|63)\b/.test(nums.replace(/"(from|to)":"[^"]*"/g, '')));
  ok('what is shown is only the sum of windows already shared', w4.shared_total === view.windows.filter(x => x.status === 'released').reduce((a, x) => a + x.days, 0));
  await shift(10);
  const w6 = await Coach.goalRelease(goal, 6), w5 = (await Sara.goalView(goal)).windows[4];
  ok('window 5 (1 person): withheld', w5.status === 'withheld' && w5.days === null && w5.cumulative === null);
  ok('window 6 (nobody): withheld, never a zero', w6.status === 'withheld' && w6.days === null && w6.shared_total === 67);
  ok('six windows, six frozen rows, and the member and coach views agree', view.windows.length === 4 && (await Sara.goalView(goal)).windows.length === 6 && JSON.stringify((await Sara.goalView(goal)).windows) === JSON.stringify((await Coach.goalView(goal)).windows));
  const frozen = await snap();
  await consent(db, G[0], goal, false); await api(db, G[1]).challengeSet(ch, 'forget'); await api(db, G[2]).deleteMine();
  ok('taking a yes back, forgetting my days or deleting my community data moves no shared figure', (await snap()) === frozen && (await api(db, G[0]).goalView(goal)).consent.on === false);
  ok('the goal has ended: no new yes is taken', (await Sara.goalView(goal)).goal.state === 'ended' && (await code(consent(db, P.hira, goal))) === 'closed');
  const shown = JSON.stringify([await Sara.goalView(goal), await Coach.goalView(goal), await Coach.goalRelease(goal, 4)]);
  ok('no goal payload, for a member or the coach, carries a person', !Object.values(P).some(id => shown.includes(id)));
}

/* ============ 10 · a reward that expires, and a goal that is ended ============ */
{
  const ch2 = await mkChallenge(Coach2, club2, today2);
  const g2 = await Coach2.goalSave({ club: club2, challenge: ch2, target: 10, cap: 1, window_days: 7, windows: 2, starts_on: today2, rules: 'Two weeks, one counted day a week each.', resource: 'resource:workshop-recording-2' });
  await Coach2.goalSave({ id: g2, action: 'start' });
  ok('the first club\'s coach cannot touch another club\'s goal', (await code(Coach.goalSave({ id: g2, action: 'withdraw' }))) === 'not-publisher' && (await code(Coach.goalView(g2))) === 'not-member');
  await su(db, `update public.club_rewards set expires_at = now() - interval '1 minute' where goal_id = $1`, [g2]);
  ok('past its date a locked reward reads as expired', (await Coach2.goalView(g2)).reward.state === 'expired');
  const ex = await Coach2.rewardRelease(g2);
  ok('an expired reward is not opened, and the expiry is recorded once', ex.state === 'expired' && ex.opened === 0 && (await Coach2.rewardRelease(g2)).state === 'expired'
    && (await su(db, `select count(*)::int n from public.club_reward_events where goal_id = $1 and became = 'expired'`, [g2]))[0].n === 1);
  ok('…and it cannot be turned into a release', (await code(Coach2.rewardCorrect(g2, 'corrected'))) === 'state' && (await Coach2.rewardCorrect(g2, 'expired')).state === 'expired');
  await Coach2.goalSave({ id: g2, action: 'withdraw' });
  ok('an ended goal takes no release and no yes', (await code(Coach2.goalRelease(g2, 1))) === 'closed' && (await Coach2.goalView(g2)).goal.state === 'withdrawn');
  const g3 = await Coach2.goalSave({ club: club2, challenge: ch2, target: 10, cap: 1, window_days: 7, windows: 2, starts_on: today2, rules: 'A second try.' });
  await Coach2.goalSave({ id: g3, action: 'start' }); await Coach2.goalSave({ id: g3, action: 'withdraw' });
  ok('ending a goal closes its locked reward, with the reason kept', (await su(db, `select w.state, e.why from public.club_rewards w join public.club_reward_events e on e.goal_id = w.goal_id where w.goal_id = $1`, [g3]))[0]?.why === 'goal-ended');
  ok('a goal with no reward resource has none to show', (await su(db, `select resource_ref from public.club_rewards where goal_id = $1`, [g3]))[0].resource_ref === null);
}

/* ============ 11 · verified local updates ============ */
let v1, v2, repHira;
{
  const seen = [];   // every payload someone other than the reporter received
  const look = async (who, call) => { const r = await call; seen.push(JSON.stringify(r)); return r; };
  [v1, v2] = (await su(db, `insert into public.club_venues (club_id, name, area) values ($1, 'Test Gym One', 'Test Town'), ($1, 'Test Gym Two', 'Test Town') returning id`, [club])).map(x => x.id);
  const v3 = (await su(db, `insert into public.club_venues (club_id, name) values ($1, 'Other Club Gym') returning id`, [club2]))[0].id;
  await su(db, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'moderator')`, [club, P.mod]);
  const list = await Sara.venues();
  ok('a member sees the approved venues of their own club only, none chosen yet', list.on === true && list.venues.map(x => x.id).sort().join() === [v1, v2].sort().join() && list.venues.every(x => x.picked === false) && Object.keys(list.venues[0]).sort().join() === 'area,club,id,name,picked');
  ok('reporting or reading needs my own choice of that venue first', (await code(Sara.venueReport(v1, 'squat-rack'))) === 'not-venue' && (await Sara.venueUpdates()).length === 0);
  ok('an outsider, or a member of another club, cannot choose a venue', (await code(Out.venuePick(v1))) === 'not-member' && (await code(Sara.venuePick(v3))) === 'not-member' && (await code(Sara.venuePick(P.sara))) === 'not-venue');
  await Sara.venuePick(v1); await Sara.venuePick(v1); await Ali.venuePick(v1); await Hira.venuePick(v2);
  ok('choosing a venue is one row, mine, and shows as chosen', (await su(db, `select count(*)::int n from public.club_venue_picks where user_id = $1`, [P.sara]))[0].n === 1 && (await Sara.venues()).venues.find(x => x.id === v1).picked === true);
  ok('a report is fixed fields: free words are refused', (await code(Sara.venueReport(v1, 'the rack by the door is broken'))) === 'action' && (await code(Sara.venueReport(v1, null))) === 'action');
  const rep = await Sara.venueReport(v1, 'squat-rack');
  ok('Sara reports the squat rack unavailable: it is pending', rep.state === 'pending' && (await Sara.venues()).my_reports[0].state === 'pending');
  ok('a pending report is shown to nobody', (await look('ali', Ali.venueUpdates())).length === 0 && (await Sara.venueUpdates()).length === 0);
  const dup = await Ali.venueReport(v1, 'squat-rack');
  ok('the same thing reported again adds nothing, and says nothing about who', dup.duplicate === true && !('id' in dup) && (await su(db, `select count(*)::int n from public.club_venue_reports`))[0].n === 1);
  ok('a member, or another club\'s coach, cannot review', (await code(Ali.venueReview(rep.id, 'verify', 'staff-confirmed', 3))) === 'not-publisher' && (await code(Coach2.venueReview(rep.id, 'verify', 'staff-confirmed', 3))) === 'not-publisher' && (await code(Ali.venueQueue())) === 'not-publisher');
  const q = await look('mod', Mod.venueQueue());
  ok('the reviewer\'s list shows the item only: venue, equipment, state. Never the reporter', q.length === 1 && Object.keys(q[0]).sort().join() === 'at,disputed,equipment,expired,expires_at,flags,id,state,status,venue,venue_name,version' && !JSON.stringify(q).includes(P.sara));
  await su(db, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'moderator')`, [club, P.sara]);
  ok('nobody checks their own report, whatever role they hold', (await code(Sara.venueReview(rep.id, 'verify', 'staff-confirmed', 3))) === 'state');
  await su(db, `delete from public.club_roles where user_id = $1`, [P.sara]);
  ok('a check needs a known source and an end date of 1 to 14 days', (await code(Mod.venueReview(rep.id, 'verify', 'a friend said so', 3))) === 'action' && (await code(Mod.venueReview(rep.id, 'verify', null, 3))) === 'action' && (await code(Mod.venueReview(rep.id, 'verify', 'staff-confirmed', 30))) === 'dates');
  const ver = await look('mod', Mod.venueReview(rep.id, 'verify', 'staff-confirmed', 3));
  ok('the reviewer verifies it: fact, source, review date and end date are all set', ver.state === 'verified' && ver.source === 'staff-confirmed' && !!ver.reviewed_at && new Date(ver.expires_at) - new Date(ver.reviewed_at) === 3 * 864e5);
  const forAli = await look('ali', Ali.venueUpdates());
  ok('Ali, who chose that venue, sees the verified update', forAli.length === 1 && forAli[0].equipment === 'squat-rack' && forAli[0].status === 'unavailable' && forAli[0].venue === v1 && forAli[0].scope === 'venue');
  ok('the update is these fields and no others', Object.keys(forAli[0]).sort().join() === 'basis,disputed,equipment,expires_at,id,reviewed_at,scope,source,state,status,venue,venue_name,version');
  ok('the reporter sees exactly what everyone else sees: nothing marks it as hers', JSON.stringify(await Sara.venueUpdates()) === JSON.stringify(forAli));
  ok('it says how it is known: reported by a member, checked by a reviewer', /Reported by a member/.test(forAli[0].basis));
  ok('someone who chose another venue, chose none, is outside the club, or is the coach sees nothing', (await look('hira', Hira.venueUpdates())).length === 0 && (await look('omar', api(db, P.omar).venueUpdates())).length === 0 && (await look('out', Out.venueUpdates())).length === 0 && (await look('coach', Coach.venueUpdates())).length === 0);
  ok('a verified update leaves the reviewer\'s list', (await Mod.venueQueue()).length === 0);
  /* disputed: a member's abuse report, then the reviewer's own hold */
  await Ali.report(club, 'local', rep.id, 'wrong');
  ok('a member reports the update as wrong: it stops showing for everyone until it is looked at', (await Ali.venueUpdates()).length === 0 && (await Sara.venueUpdates()).length === 0 && (await look('mod', Mod.venueQueue()))[0].flags === 1);
  const open = await look('mod', Mod.reportsOpen(club));
  await Mod.moderate(open.find(x => x.kind === 'local').id, 'dismiss');
  ok('the reviewer dismisses the report: the update shows again', (await Ali.venueUpdates()).length === 1 && !JSON.stringify(open).includes(P.ali));
  await Mod.venueReview(rep.id, 'dispute');
  ok('the reviewer marks it disputed: hidden', (await Ali.venueUpdates()).length === 0 && (await Mod.venueQueue())[0].disputed === true);
  await Mod.venueReview(rep.id, 'clear');
  ok('…and cleared: shown', (await Ali.venueUpdates()).length === 1);
  const cor = await Mod.venueReview(rep.id, 'correct', 'reviewer-visit', 2);
  ok('a correction is a new version with a new check and a new end date', cor.version === 2 && cor.source === 'reviewer-visit' && (await Ali.venueUpdates())[0].version === 2);
  await su(db, `update public.club_roles set revoked_at = now() where user_id = $1`, [P.mod]);
  ok('when the reviewer\'s role is revoked, what they checked stops showing', (await Ali.venueUpdates()).length === 0 && (await code(Mod.venueReview(rep.id, 'withdraw'))) === 'not-publisher');
  await su(db, `update public.club_roles set revoked_at = null where user_id = $1`, [P.mod]);
  /* expired */
  await su(db, `update public.club_venue_reports set expires_at = now() - interval '1 minute' where id = $1`, [rep.id]);
  ok('a local report expires: it is shown to nobody, and nothing else happens', (await look('ali', Ali.venueUpdates())).length === 0 && (await Sara.venueUpdates()).length === 0 && (await Mod.venueQueue()).length === 0);
  /* withdrawn by the person who reported it */
  const rep2 = await Ali.venueReport(v1, 'squat-rack');
  ok('after it lapsed the same thing can be reported afresh', rep2.state === 'pending' && !!rep2.id);
  await Mod.venueReview(rep2.id, 'verify', 'venue-notice');
  ok('a check with no end date given stands for 3 days', Math.round((new Date((await Sara.venueUpdates())[0].expires_at) - Date.now()) / 864e5) === 3);
  ok('only the person who made a report can take it back', (await Sara.venueReportWithdraw(rep2.id)) === false && (await Sara.venueUpdates()).length === 1);
  await Ali.venueReportWithdraw(rep2.id);
  ok('a withdrawn report stops showing at once', (await look('sara', Sara.venueUpdates())).length === 0 && (await code(Mod.venueReview(rep2.id, 'verify', 'venue-notice', 3))) === 'state');
  /* rejected, and still pending */
  const rep3 = await Sara.venueReport(v1, 'bench'); await Mod.venueReview(rep3.id, 'reject');
  const rep4 = await Sara.venueReport(v1, 'cable');
  ok('a rejected report and one still waiting are never shown', (await Ali.venueUpdates()).length === 0 && (await code(Mod.venueReview(rep3.id, 'verify', 'staff-confirmed', 3))) === 'state');
  await Mod.venueReview(rep4.id, 'verify', 'staff-confirmed', 5);
  /* my choice of venue decides what I see */
  await Ali.venuePick(v1, false);
  ok('removing my choice of venue removes its updates from my view only', (await Ali.venueUpdates()).length === 0 && (await Sara.venueUpdates()).length === 1);
  await Ali.venuePick(v1);
  ok('choosing it again shows them again', (await Ali.venueUpdates()).length === 1);
  await Ali.leave(club);
  ok('leaving the club ends it: no updates, no venue list', (await look('ali', Ali.venueUpdates())).length === 0 && (await Ali.venues()).venues.length === 0);
  /* rate limit: the try counts even when the answer is "already reported" */
  await su(db, `delete from public.club_attempts`);
  const tries = []; for (let i = 0; i < 5; i++) tries.push((await Sara.venueReport(v1, 'cable')).duplicate === true);
  ok('five reports a day: the sixth is refused, and repeats counted towards it', tries.every(Boolean) && (await code(Sara.venueReport(v1, 'cable'))) === 'rate' && (await code(Sara.venueReport(v1, 'rower'))) === 'rate');
  await su(db, `delete from public.club_attempts`);
  /* a second venue, for the deletion checks below */
  repHira = await Hira.venueReport(v2, 'treadmill'); await Mod.venueReview(repHira.id, 'verify', 'reviewer-visit', 7);
  await api(db, P.omar).venuePick(v2);
  const forOmar = await look('omar', api(db, P.omar).venueUpdates());
  ok('updates stay with their venue: Omar at venue two sees the treadmill, not the cable machine at venue one', forOmar.length === 1 && forOmar[0].equipment === 'treadmill' && (await Sara.venueUpdates()).every(x => x.venue === v1));
  ok('no payload anyone received names a reporter or a reviewer', !seen.some(s => s.includes(P.sara) || s.includes(P.mod)) && !seen.filter((_, i) => i > 0).some(s => /reporter|reviewed_by/.test(s)) && !JSON.stringify(forOmar).includes(P.hira));
  ok('a local update changed no plan, score or profile on the server', (await su(db, `select count(*)::int n from public.scores`))[0].n === 0 && (await su(db, `select count(*)::int n from public.sessions`))[0].n === 0);
}

/* ============ 12 · export, switches off, delete ============ */
{
  const rpc = async (uid, name) => transport(db, uid).rpc(name, {});
  const ex = await rpc(P.sara, 'club_c_export');
  ok('my stage C export lists my goal choice, my venue and my reports', ex.goal_choices.length === 1 && ex.venues.length === 1 && ex.venues[0].venue === v1 && ex.venue_reports.length === 3);
  ok('…and nobody else\'s', ![P.ali, P.hira, P.mod, P.coach].some(id => JSON.stringify(ex).includes(id)));
  ok('the Stage A export and delete were not changed by this stage', Object.keys(await Sara.exportMine()).sort().join() === 'blocks,challenge_days,cheers_sent,counted,memberships,reports,used,votes,wins');
  const frozen = await snap();
  await switches(db, ['a1', 'a4']);
  ok('switches off: nothing new can start', (await code(Coach.goalSave({ id: (await su(db, `select id from public.club_goals where club_id = $1 limit 1`, [club]))[0].id, action: 'correct', rules: 'x' }))) === 'off' && (await code(Sara.venuePick(v2))) === 'off'
    && (await code(Sara.venueReport(v1, 'rower'))) === 'off' && (await code(Mod.venueReview(repHira.id, 'correct', 'venue-notice', 2))) === 'off' && (await code(Sara.venueUpdates())) === 'off');
  const g = (await su(db, `select id from public.club_goals where club_id = $1`, [club]))[0].id, mine = (await Sara.venues());
  ok('switches off: I still see what I chose, so I can remove it', mine.on === false && mine.venues.length === 1 && mine.venues[0].id === v1);
  ok('switches off: taking a yes back, withdrawing a report and removing my venue still work', (await consent(db, P.sara, g, false)).consent === false && (await Sara.venueReportWithdraw(mine.my_reports.find(x => x.state === 'verified').id)) === true && (await Sara.venuePick(v1, false)) === true);
  ok('switches off: a reviewer can still take an update down, and a coach can still end a goal or reverse a reward', (await Mod.venueReview(repHira.id, 'dispute')).disputed === true && (await code(Coach.rewardCorrect(g, 'corrected'))) === 'ok' && (await code(Coach.goalSave({ id: g, action: 'withdraw' }))) === 'ok');
  ok('switches off: export and delete still work', (await code(rpc(P.sara, 'club_c_export'))) === 'ok' && (await rpc(P.sara, 'club_c_delete_mine')) === true);
  const left = [];
  for (const [t, col] of [['club_goal_consents', 'user_id'], ['club_venue_picks', 'user_id'], ['club_venue_reports', 'reporter']]) if ((await su(db, `select 1 from public.${t} where ${col} = $1`, [P.sara])).length) left.push(t);
  ok('"delete my community data" for stage C leaves no row of mine', !left.length, left);
  ok('…my account and profile are untouched, and no shared figure moved', (await su(db, `select 1 from public.profiles where id = $1`, [P.sara])).length === 1 && (await snap()) === frozen);
  await switches(db, ['a1', 'a4', 'c8', 'c10']);
  const uuidCols = [];
  for (const t of C_TABLES) for (const c of (await su(db, `select column_name c from information_schema.columns where table_schema = 'public' and table_name = $1 and data_type = 'uuid'`, [t])).map(x => x.c)) uuidCols.push([t, c]);
  const rowsOf = async id => { const out = []; for (const [t, c] of uuidCols) if ((await su(db, `select 1 from public.${t} where ${c} = $1`, [id])).length) out.push(`${t}.${c}`); return out; };
  ok('before deletion the accounts do have stage C rows (the check below is not empty)', (await rowsOf(P.hira)).length >= 2 && (await rowsOf(G[3])).length >= 1 && (await rowsOf(P.mod)).length >= 1);
  await as(db, P.hira, `select public.delete_my_account()`); await as(db, G[3], `select public.delete_my_account()`); await as(db, P.mod, `select public.delete_my_account()`);
  ok('deleting the whole account removes every stage C row: a member\'s, a contributor\'s and a reviewer\'s', !(await rowsOf(P.hira)).length && !(await rowsOf(G[3])).length && !(await rowsOf(P.mod)).length, [...await rowsOf(P.hira), ...await rowsOf(G[3]), ...await rowsOf(P.mod)]);
  ok('…and the frozen totals stay as released', (await snap()) === frozen);
  ok('a refusal from this stage reaches the app as a short code', clubError(new Error('club:window')).code === 'window' && clubError(new Error('club:not-venue')).code === 'not-venue' && clubError(new Error('club:state')).code === 'state');
}

await db.close();
console.log(`\nclub-c.pglite: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
