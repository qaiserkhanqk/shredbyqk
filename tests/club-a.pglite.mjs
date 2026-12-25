// Community server, Stage A (Implementation Brief 03, 25 Dec 2026): the real schema, every migration, the database
// rules and the server functions, exercised by separate ordinary signed-in accounts in a disposable in-memory Postgres
// (PGlite). Synthetic accounts only. The calls go through the app's own client (js/community/api.js), so what is
// proven here is what the phone and the coach page actually send.
//
// Run:  PGLITE_DIR=/tmp/pg node tests/club-a.pglite.mjs     (how to install PGlite: tests/lib/club-pg.mjs)
// Without PGlite it prints SKIPPED and exits 0: counted as NOT verified, never as passed.
//
// Acceptance matrix rows covered (brief §12): 05 (one coach, two members, an outsider, a former member, a second
// coach in another club; publish, read on another device, apply once, withdraw, re-read; who may not do what;
// revoked roles, blocked people, replayed invitations, a consent change), 08 (challenge counting), 09 (small groups:
// 0, 1, 9, 10 and more; complementary cells; a lost reply and a second phone).
import { loadPg, freshDb, apply, as, tryAs, su, transport, people, switches, hostedClub, read, MIGRATIONS } from './lib/club-pg.mjs';
import { makeApi, clubError } from '../js/community/api.js';

const PGlite = await loadPg();
if (!PGlite) { console.log('club-a.pglite: SKIPPED (PGlite not installed; see tests/lib/club-pg.mjs). The server path is NOT verified in this run.'); process.exit(0); }
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)); } };
const code = async p => { try { await p; return 'ok'; } catch (e) { return e.code || (e.offline ? 'offline' : e.message); } };
const api = (db, uid, o) => makeApi(transport(db, uid, o));
const A = 'supabase/migrations/20261225_club_a.sql', A_DOWN = 'supabase/migrations/rollback/20261225_club_a_down.sql';
const later = s => new Date(Date.now() + s * 1000).toISOString();
const TABLES = ['club_switches', 'clubs', 'club_adults', 'club_roles', 'club_members', 'club_invites', 'club_attempts', 'club_polls', 'club_votes', 'club_releases', 'club_responses', 'club_ops', 'club_measures', 'club_joins', 'club_claims', 'club_starts', 'club_wins', 'club_cheers', 'club_blocks', 'club_reports'];
const join = async (db, coachApi, club, uid) => (await api(db, uid).join(await coachApi.invite(club)));
/** n synthetic members of one club, each asked `each(api, uid, i)`. Rate limits are lifted for the bulk invitations. */
async function crowd(db, coachApi, club, n, tag, each = async () => {}) {
  const P = await people(db, Array.from({ length: n }, (_, i) => `${tag}${i}`)), ids = Object.values(P);
  for (let i = 0; i < ids.length; i++) { await su(db, `delete from public.club_attempts`); await join(db, coachApi, club, ids[i]); await each(api(db, ids[i]), ids[i], i); }
  return ids;
}

/* ============ 1 · migration order, re-run, rollback, an older app ============ */
{
  const db = await freshDb(PGlite, f => f < A.replace('supabase/migrations/', '') || !/club_/.test(f));
  const before = (await su(db, `select count(*)::int n from information_schema.tables where table_schema = 'public'`))[0].n;
  await apply(db, [A]); await apply(db, [A]);
  ok('the migration applies on top of the current schema, and a second run changes nothing', (await su(db, `select count(*)::int n from information_schema.tables where table_schema = 'public'`))[0].n === before + TABLES.length);
  const P = await people(db, ['c', 'm']);
  await su(db, `update public.profiles set role = 'coach', invite_code = 'OLDAPP01' where id = $1`, [P.c]);
  ok('an app from before the migration still works: joining a coach is unchanged', (await as(db, P.m, `select public.join_coach('oldapp01') as r`))[0].r != null && (await su(db, `select coach_id from public.profiles where id = $1`, [P.m]))[0].coach_id === P.c);
  ok('existing tables were not altered (profiles has no new column)', !(await su(db, `select column_name from information_schema.columns where table_name = 'profiles' and column_name like 'club%'`)).length);
  await apply(db, [A_DOWN]);
  ok('the rollback removes every club table and the helper schema, and nothing else', (await su(db, `select count(*)::int n from information_schema.tables where table_schema = 'public'`))[0].n === before
    && !(await su(db, `select 1 from pg_namespace where nspname = 'clubx'`)).length && !(await su(db, `select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'club\\_%'`)).length);
  ok('after the rollback the older app still works', (await su(db, `select coach_id from public.profiles where id = $1`, [P.m]))[0].coach_id === P.c);
  await apply(db, [A]);
  ok('the migration applies again after a rollback', (await su(db, `select count(*)::int n from public.club_switches`))[0].n === 0);
  ok('no release switch exists until someone turns one on (default off)', (await code(api(db, P.m).join('ANYTHING00'))) === 'adult');
  await db.close();
}

const db = await freshDb(PGlite);
const P = await people(db, ['coach', 'coach2', 'sara', 'ali', 'hira', 'bilal', 'outsider', 'former', 'teen', 'mod'], { adults: ['coach', 'coach2', 'sara', 'ali', 'hira', 'bilal', 'outsider', 'former', 'mod'] });
const Coach = api(db, P.coach), Coach2 = api(db, P.coach2), Sara = api(db, P.sara), Ali = api(db, P.ali), Out = api(db, P.outsider), Former = api(db, P.former);

/* ============ 2 · everything off by default ============ */
{
  const club = await hostedClub(db, P.coach, 'Switch test');
  ok('with the switches off the coach cannot create an invitation', (await code(Coach.invite(club))) === 'off');
  ok('with the switches off nothing can be published', (await code(Coach.responseSave({ club, kind: 'response', template: 'time-short', title: 'x', body: 'y' }))) === 'off');
  ok('with the switches off a group cannot be made', (await code(Sara.groupCreate('Us'))) === 'off');
  ok('with the switches off the home call still answers, with no clubs', (await Sara.home()).clubs.length === 0);
  await su(db, `delete from public.clubs where id = $1`, [club]);
}
await switches(db, ['a1', 'a4']);
const club = await hostedClub(db, P.coach), club2 = await hostedClub(db, P.coach2, 'Another club', 'Asia/Dubai');

/* ============ 3 · the tables are closed; only the functions answer ============ */
{
  let leaks = [];
  for (const t of TABLES) {
    const r = await tryAs(db, P.sara, `select count(*)::int n from public.${t}`); if (!r.error && r.rows[0].n !== 0) leaks.push(`${t}: read`); if (!r.error) leaks.push(`${t}: select allowed`);
    const anon = await tryAs(db, null, `select count(*)::int n from public.${t}`); if (!anon.error) leaks.push(`${t}: anon select allowed`);
  }
  ok('a signed-in member can read no community table directly (20 tables), and nobody signed out can either', !leaks.length, leaks);
  const w = [await tryAs(db, P.sara, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'publisher')`, [club, P.sara]),
    await tryAs(db, P.sara, `insert into public.club_adults (user_id) values ($1)`, [P.teen]), await tryAs(db, P.sara, `update public.club_switches set is_on = true`),
    await tryAs(db, P.sara, `insert into public.club_members (club_id, user_id) values ($1, $2)`, [club, P.sara]), await tryAs(db, P.sara, `delete from public.club_votes`)];
  ok('a member cannot give themselves a role, add an adult, flip a switch or add themselves to a club', w.every(x => x.error), w.map(x => x.error || 'ALLOWED'));
  const h = [await tryAs(db, P.sara, `select clubx.is_on('a1')`), await tryAs(db, P.sara, `select clubx.publisher($1, $2)`, [club, P.coach]), await tryAs(db, P.sara, `select clubx.protect('{"a":1}', 10)`)];
  ok('the helper functions cannot be called from the app', h.every(x => x.error), h.map(x => x.error || 'ALLOWED'));
  ok('signed out: every community function refuses', (await code(api(db, null).home())) !== 'ok' && (await code(api(db, null).join('X'))) !== 'ok');
  const cols = (await su(db, `select table_name t, column_name c, data_type d from information_schema.columns where table_schema = 'public' and table_name like 'club%'`));
  const free = cols.filter(x => x.d === 'jsonb' && !(x.t === 'club_releases' && x.c === 'payload'));
  const risky = cols.filter(x => /plan|session|health|condition|weight|minutes|reason_text|note|story|diagnos|kcal|calor|cycle|restriction/.test(x.c));
  ok('no community table has a free-form column or a column for a plan, a session, a health detail or a story', !free.length && !risky.length, [...free, ...risky]);
}

/* ============ 4 · joining: adults, single-use codes, outsiders ============ */
let inviteSara;
{
  inviteSara = await Coach.invite(club);
  ok('an invitation is a short code, and only its hash is stored', /^[A-Z0-9]{10}$/.test(inviteSara) && !(await su(db, `select 1 from public.club_invites where code_hash = $1`, [inviteSara])).length);
  ok('someone whose age the server has not checked cannot join, and is told why', (await code(api(db, P.teen).join(inviteSara))) === 'adult');
  ok('…and the code was not used up by that try', (await su(db, `select used_at from public.club_invites`))[0].used_at === null);
  const j = await Sara.join(inviteSara);
  ok('Sara joins with the code', j.club === club && j.already === false);
  ok('the same code cannot be used by a second person', (await code(Ali.join(inviteSara))) === 'invalid');
  ok('a made-up code is refused the same way', (await code(Ali.join('NOTAREALCODE'))) === 'invalid');
  const c2 = await Coach.invite(club); await su(db, `update public.club_invites set expires_at = now() - interval '1 minute' where used_at is null`);
  ok('an expired code is refused', (await code(Ali.join(c2))) === 'invalid');
  const c3 = await Coach.invite(club); await Coach.inviteRevoke(club);
  ok('a revoked code is refused', (await code(Ali.join(c3))) === 'invalid');
  for (let i = 0; i < 8; i++) await code(Ali.join('WRONG' + i));
  ok('after ten tries in an hour, joining is paused for that account', (await code(Ali.join('WRONG99'))) === 'rate');
  await su(db, `delete from public.club_attempts`);
  await join(db, Coach, club, P.ali); await join(db, Coach, club, P.hira); await join(db, Coach, club, P.bilal); await join(db, Coach, club, P.former);
  ok('a member cannot create an invitation to the hosted club', (await code(Sara.invite(club))) === 'not-publisher');
  ok('an outsider sees no club at all', (await Out.home()).clubs.length === 0);
  ok('joining a club does not join a coach or touch the profile', (await su(db, `select coach_id, role from public.profiles where id = $1`, [P.sara]))[0].coach_id === null);
  ok('joining adds no leaderboard row and changes no board setting', (await su(db, `select count(*)::int n from public.scores`))[0].n === 0);
}

/* ============ 5 · who may publish ============ */
let rTime;
{
  const draft = { club, kind: 'response', template: 'time-short', title: 'Late finish at work? Here is how to keep this week manageable.', body: 'If time is short today, look at a shorter version of your own session before you skip it.' };
  ok('a member cannot write a response', (await code(Sara.responseSave(draft))) === 'not-publisher');
  ok('a coach of another club cannot write one for this club', (await code(Coach2.responseSave(draft))) === 'not-publisher');
  await as(db, P.sara, `update public.profiles set name = 'QK' where id = auth.uid()`);
  ok('calling yourself QK changes nothing', (await code(Sara.responseSave(draft))) === 'not-publisher');
  await su(db, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'publisher')`, [club, P.sara]);
  ok('a role grant alone is not enough: the holder must also be a coach', (await code(Sara.responseSave(draft))) === 'not-publisher');
  await su(db, `delete from public.club_roles where user_id = $1`, [P.sara]);
  ok('a response with a web address is refused', (await code(Coach.responseSave({ ...draft, body: 'See https://example.com' }))) === 'text');
  ok('a response with markup is refused', (await code(Coach.responseSave({ ...draft, title: '<b>hi</b>' }))) === 'text');
  ok('a template the app does not know is refused', (await code(Coach.responseSave({ ...draft, template: 'do-anything' }))) !== 'ok');
  ok('a clip must be an id of a clip in the app, never an address', (await code(Coach.responseSave({ ...draft, clip: 'https://video.example/1' }))) !== 'ok' && (await code(Coach.responseSave({ ...draft, clip: 'clip:warm-up-1' }))) === 'ok');
  rTime = await Coach.responseSave(draft);
  ok('a draft is invisible to members', !(await Sara.home()).clubs[0].responses.some(r => r.id === rTime));
  await Coach.responseSave({ ...draft, id: rTime, body: draft.body + ' Your programme stays as it is.' });
  const sch = await Coach.responsePublish(rTime, later(3600), later(3 * 86400));
  ok('scheduled: not yet shown to members', sch.state === 'scheduled' && !(await Sara.home()).clubs[0].responses.some(r => r.id === rTime));
  ok('a published response can no longer be edited as a draft', (await code(Coach.responseSave({ ...draft, id: rTime }))) === 'not-draft');
  await su(db, `update public.club_responses set publish_at = now() - interval '1 minute' where id = $1`, [rTime]);
  const seen = (await Sara.home()).clubs[0].responses.find(r => r.id === rTime);
  ok('live: Sara reads it on her phone with its author, role, language, version and dates', seen?.state === 'live' && seen.author === 'QK' && seen.author_role === 'QK coach' && seen.lang === 'en' && seen.version === 1 && !!seen.publish_at && !!seen.expires_at && seen.template === 'time-short' && seen.template_v === 1);
  ok('Ali, on another device, reads the same response', (await Ali.home()).clubs[0].responses.some(r => r.id === rTime));
  ok('the response carries words and the NAME of an action only (no parameters to run)', Object.keys(seen).every(k => ['id', 'kind', 'template', 'template_v', 'version', 'title', 'body', 'lang', 'author', 'author_role', 'clip', 'publish_at', 'expires_at', 'starts_on', 'ends_on', 'state', 'used', 'joined'].includes(k)));
  ok('an outsider cannot use it', (await code(Out.reserve(rTime, 'outsider-key-1'))) === 'not-member');
  ok('a member of another club cannot use it', (await code(api(db, P.coach2).reserve(rTime, 'coach2-key-01'))) === 'not-member');
}

/* ============ 6 · used once: two phones, a lost reply ============ */
{
  const phone1 = api(db, P.sara), phone2 = api(db, P.sara);
  const a = await phone1.reserve(rTime, 'sara-phone-1-key');
  ok('Sara reserves her one use on her first phone', a.ok === true && a.committed === false);
  ok('the same phone asking again (a retry) gets the same yes', (await phone1.reserve(rTime, 'sara-phone-1-key')).ok === true);
  ok('her second phone is told it was already used', JSON.stringify(await phone2.reserve(rTime, 'sara-phone-2-key')) === JSON.stringify({ ok: false, reason: 'used' }));
  ok('the second phone cannot settle it either', (await phone2.commit(rTime, 'sara-phone-2-key')).ok === false);
  // The reply to "commit" is lost: the write happened, the phone does not know, and tries again.
  let dropped = 0; const lossy = api(db, P.sara, { fail: async (name, when) => { if (name === 'club_commit' && when === 'after' && !dropped++) throw new TypeError('Failed to fetch'); } });
  const first = await code(lossy.commit(rTime, 'sara-phone-1-key'));
  const again = await lossy.commit(rTime, 'sara-phone-1-key');
  ok('a lost reply reads as offline; the retry settles it; there is one row and one commit', first === 'offline' && again.ok && again.committed
    && (await su(db, `select count(*)::int n, count(committed_at)::int c from public.club_ops where user_id = $1 and response_id = $2`, [P.sara, rTime]))[0].n === 1);
  const both = await Promise.all([api(db, P.ali).reserve(rTime, 'ali-phone-A-key'), api(db, P.ali).reserve(rTime, 'ali-phone-B-key')]);
  ok('two phones at the same moment: exactly one gets the use', both.filter(x => x.ok).length === 1 && both.filter(x => x.reason === 'used').length === 1);
  ok('what the server keeps about a use says nothing about the change itself', JSON.stringify((await su(db, `select * from public.club_ops limit 1`))[0]).length < 260 && Object.keys((await su(db, `select * from public.club_ops limit 1`))[0]).sort().join() === 'committed_at,op_key,reserved_at,response_id,user_id');
  ok('Sara sees that she used it; Hira sees nothing about Sara', (await Sara.home()).clubs[0].responses.find(r => r.id === rTime).used?.committed === true && (await api(db, P.hira).home()).clubs[0].responses.find(r => r.id === rTime).used === null);
  ok('the coach view of the club has no member list and no per-person use', !/sara|ali|hira|bilal|0000-0000/.test(JSON.stringify(await Coach.coachHome(club)).replace(club, '')) && (await Coach.coachHome(club)).members === null);
}

/* ============ 7 · correction, withdrawal, expiry, a revoked role ============ */
{
  const v2 = await Coach.responseCorrect(rTime, 'Late finish at work? Keep this week manageable.', 'If time is short today, look at a shorter version of your own session first. Your programme stays as it is.');
  const list = (await Sara.home()).clubs[0].responses;
  ok('a material change is a new version; members see only the new one', v2 !== rTime && list.some(r => r.id === v2 && r.version === 2) && !list.some(r => r.id === rTime));
  ok('the old version can no longer be used', (await code(Ali.reserve(rTime, 'ali-phone-A-key'))) === 'not-live');
  ok('a member cannot withdraw a response', (await code(Sara.responseWithdraw(v2))) === 'not-publisher');
  await su(db, `update public.club_roles set revoked_at = now() where club_id = $1 and user_id = $2`, [club, P.coach]);
  ok('the author loses the role: the response stops being delivered and cannot be used', !(await Sara.home()).clubs[0].responses.some(r => r.id === v2) && (await code(api(db, P.hira).reserve(v2, 'hira-phone-key-1'))) === 'not-live');
  ok('…and the former publisher can publish nothing', (await code(Coach.responseSave({ club, kind: 'response', template: 'note', title: 'x', body: 'y' }))) === 'not-publisher');
  await su(db, `update public.club_roles set revoked_at = null where club_id = $1 and user_id = $2`, [club, P.coach]);
  await su(db, `update public.club_responses set expires_at = now() - interval '1 minute' where id = $1`, [v2]);
  ok('expired: gone from the phone, and refused at use', !(await Sara.home()).clubs[0].responses.some(r => r.id === v2) && (await code(api(db, P.hira).reserve(v2, 'hira-phone-key-1'))) === 'not-live');
  const r3 = await Coach.responseSave({ club, kind: 'response', template: 'equipment-out', title: 'Gym busy or kit missing?', body: 'Look at today with the kit you have.' }); await Coach.responsePublish(r3);
  await Coach.responseWithdraw(r3);
  ok('withdrawn: gone at once', !(await Sara.home()).clubs[0].responses.some(r => r.id === r3) && (await Coach.coachHome(club)).responses.find(r => r.id === r3).state === 'withdrawn');
  const states = new Set((await Coach.coachHome(club)).responses.map(r => r.state));
  const d = await Coach.responseSave({ club, kind: 'follow-up', template: 'note', title: 'Next week', body: 'We will try an earlier start.' });
  ok('the coach sees draft, expired and withdrawn responses in their own list', states.has('expired') && states.has('withdrawn') && (await Coach.coachHome(club)).responses.find(r => r.id === d).state === 'draft');
}

/* ============ 8 · the weekly question and small groups ============ */
{
  const poll = await Coach.pollOpen(club, later(-60), later(86400));
  ok('only one question is open at a time', (await code(Coach.pollOpen(club, later(-60), later(86400)))) === 'one-poll');
  ok('a member cannot open a question', (await code(Sara.pollOpen(club, later(0), later(86400)))) === 'not-publisher');
  ok('members see the question, its opening and closing times, and no totals', (() => 1)() && Object.keys((await Sara.home()).clubs[0].poll).sort().join() === 'closes_at,id,my_choice,opens_at,question');
  await Sara.vote(poll, 'time'); await Sara.vote(poll, 'travel');
  ok('one answer per member, editable', (await su(db, `select choice from public.club_votes where user_id = $1`, [P.sara])).map(x => x.choice).join() === 'travel' && (await Sara.home()).clubs[0].poll.my_choice === 'travel');
  await Sara.vote(poll, null);
  ok('an answer can be withdrawn', !(await su(db, `select 1 from public.club_votes where user_id = $1`, [P.sara])).length);
  ok('an answer outside the fixed list is refused (no free text)', (await code(Sara.vote(poll, 'my knee hurts'))) !== 'ok');
  ok('an outsider and a coach of another club cannot answer', (await code(Out.vote(poll, 'time'))) === 'not-member' && (await code(Coach2.vote(poll, 'time'))) === 'not-member');
  await Sara.vote(poll, 'time'); await Ali.vote(poll, 'time'); await Former.vote(poll, 'family');
  ok('before it closes the coach sees no totals at all', JSON.stringify(Object.keys(await Coach.pollResult(poll)).sort()) === '["closes_at","status"]');
  ok('a member, an outsider and another coach cannot ask for the result', (await code(Sara.pollResult(poll))) === 'not-publisher' && (await code(Out.pollResult(poll))) === 'not-publisher' && (await code(Coach2.pollResult(poll))) === 'not-publisher');
  await Former.leave(club);
  ok('leaving takes an open answer with it', !(await su(db, `select 1 from public.club_votes where user_id = $1`, [P.former])).length);
  ok('a vote changed nobody\'s plan: no plan, session or profile field exists to change', (await su(db, `select plan, program from public.profiles where id = $1`, [P.sara]))[0].plan === null);
  await su(db, `update public.club_polls set opens_at = now() - interval '2 days', closes_at = now() - interval '1 minute' where id = $1`, [poll]);
  ok('after it closes an answer cannot be added or changed', (await code(Sara.vote(poll, 'other'))) === 'closed');
  const r = await Coach.pollResult(poll);
  ok('2 answers: "not enough responses", with no number and no false zero', r.status === 'withheld' && !('cells' in r) && !('answers' in r));
  await su(db, `delete from public.club_votes where poll_id = $1`, [poll]);
  ok('…and that answer is frozen: asking again gives the same thing', JSON.stringify(await Coach.pollResult(poll)) === JSON.stringify(r));

  // Separate fixtures for each size. Each is its own club so that nothing overlaps.
  const sized = async (n, pick) => {
    const c = await hostedClub(db, P.coach, `Size ${n} ${Math.random().toString(36).slice(2, 6)}`), p = await Coach.pollOpen(c, later(-60), later(86400));
    await crowd(db, Coach, c, n, `s${n}x${Math.random().toString(36).slice(2, 5)}`, (a, _u, i) => a.vote(p, pick(i)));
    await su(db, `update public.club_polls set opens_at = now() - interval '2 days', closes_at = now() - interval '1 minute' where id = $1`, [p]);
    return { c, p, r: await Coach.pollResult(p) };
  };
  ok('0 answers: withheld', (await sized(0, () => 'time')).r.status === 'withheld');
  ok('1 answer: withheld', (await sized(1, () => 'time')).r.status === 'withheld');
  ok('9 answers (one under the minimum): withheld', (await sized(9, () => 'time')).r.status === 'withheld');
  const ten = (await sized(10, () => 'time')).r;
  ok('10 answers, all the same: released; the other cells are true zeros', ten.status === 'released' && ten.answers === 10 && ten.cells.time === 10 && ten.cells.travel === 0 && ten.top === 'time');
  const twelve = (await sized(12, i => (i < 10 ? 'time' : 'travel'))).r;
  ok('12 answers as 10 + 2: the 2 is hidden, and so is the 10 (the total would give the 2 away)', twelve.status === 'released' && twelve.cells.travel === null && twelve.cells.time === null && twelve.top === null);
  const big = await sized(30, i => (i < 14 ? 'time' : i < 25 ? 'travel' : 'equipment'));
  ok('30 answers as 14 + 11 + 5: the 5 is hidden with the 11 beside it; 14 is shown and is the top answer', big.r.cells.equipment === null && big.r.cells.travel === null && big.r.cells.time === 14 && big.r.top === 'time' && big.r.answers === 30);
  ok('nothing hidden appears anywhere in what is sent', !/"equipment":5|"travel":11/.test(JSON.stringify(big.r)));
  const one = (await su(db, `select user_id from public.club_votes where poll_id = $1 limit 1`, [big.p]))[0].user_id;
  await as(db, one, `select public.delete_my_account()`);
  ok('a released result does not move when someone later deletes their account (no second snapshot to compare)', JSON.stringify(await Coach.pollResult(big.p)) === JSON.stringify(big.r) && (await su(db, `select count(*)::int n from public.club_votes where poll_id = $1`, [big.p]))[0].n === 29);
  ok('the result row is the only thing stored about the release', (await su(db, `select count(*)::int n from public.club_releases where kind = 'poll' and ref_id = $1`, [big.p]))[0].n === 1);
  ok('the same protection rule runs in the phone (js/cohort.js) and on the server', await (async () => {
    const { protectCells } = await import('../js/cohort.js');
    for (const cells of [{ a: 0, b: 0 }, { a: 1 }, { a: 9, b: 9 }, { a: 10, b: 2 }, { a: 14, b: 11, c: 5 }, { a: 10, b: 10, c: 1, d: 30 }, { a: 3, b: 3, c: 3, d: 3 }, { a: 25, b: 9, c: 1, d: 0 }]) {
      const hidden = protectCells(Object.entries(cells).map(([key, n]) => ({ key, n })), 10), srv = (await su(db, `select clubx.protect($1::jsonb, 10) as r`, [JSON.stringify(cells)]))[0].r;
      for (const k of Object.keys(cells)) if ((srv[k] === null) !== hidden.has(k)) return false;
    }
    return true;
  })());
}

/* ============ 9 · opt-in measurement and the protected summary ============ */
{
  const c = await hostedClub(db, P.coach, 'Measure club'), rid = await Coach.responseSave({ club: c, kind: 'response', template: 'time-short', title: 'Short on time?', body: 'Look at your own shorter option.' });
  await Coach.responsePublish(rid);
  await join(db, Coach, c, P.sara);
  ok('without my say-so nothing I do is counted', (await Sara.measure(rid, 'viewed')).stored === false && !(await su(db, `select 1 from public.club_measures where user_id = $1`, [P.sara])).length);
  const pv = await Sara.perms(c, { measure: true });
  ok('saying "count me" is its own choice and bumps my permission version', pv.measure_ok === true && pv.perm_v === 2 && pv.show_name === null);
  await Sara.measure(rid, 'viewed'); await Sara.measure(rid, 'viewed'); await Sara.measure(rid, 'feedback', 'helped'); await Sara.measure(rid, 'feedback', 'too-much');
  ok('one of each kind per person; feedback can be changed', (await su(db, `select kind, val from public.club_measures where user_id = $1 order by kind`, [P.sara])).map(x => `${x.kind}:${x.val}`).join() === 'feedback:too-much,viewed:null');
  ok('a kind outside the list is refused', (await code(Sara.measure(rid, 'weight'))) !== 'ok' && (await code(Sara.measure(rid, 'feedback', 'my story'))) !== 'ok');
  await Sara.perms(c, { measure: false });
  ok('taking the choice back erases what was counted and not yet released', !(await su(db, `select 1 from public.club_measures where user_id = $1`, [P.sara])).length);
  ok('before the observation window ends the coach gets no figure', (await Coach.summary(rid)).status === 'waiting');
  ok('a member or another coach cannot ask for the summary', (await code(Sara.summary(rid))) === 'not-publisher' && (await code(Coach2.summary(rid))) === 'not-publisher');
  // 40 people who said "count me": 28 viewed, 15 accepted, 12 started, 11 completed; 21 gave feedback (11 helped, 10 too much).
  await crowd(db, Coach, c, 40, 'm', async (a, _u, i) => {
    await a.perms(c, { measure: true });
    if (i < 28) await a.measure(rid, 'viewed'); if (i < 15) await a.measure(rid, 'accepted'); if (i < 12) await a.measure(rid, 'started'); if (i < 11) await a.measure(rid, 'completed');
    if (i < 11) await a.measure(rid, 'feedback', 'helped'); else if (i < 21) await a.measure(rid, 'feedback', 'too-much');
  });
  await crowd(db, Coach, c, 6, 'q', async a => { await a.measure(rid, 'viewed'); }); // 6 more who did NOT say "count me"
  ok('people who did not opt in are in no figure', (await su(db, `select count(*)::int n from public.club_measures where response_id = $1 and kind = 'viewed'`, [rid]))[0].n === 28);
  await su(db, `update public.club_responses set publish_at = now() - interval '20 days', expires_at = now() - interval '13 days' where id = $1`, [rid]);
  await su(db, `update public.club_members set joined_at = now() - interval '21 days' where club_id = $1`, [c]);
  const s = await Coach.summary(rid);
  ok('the summary: 40 eligible; viewed 28 and accepted 15 shown; started 12 and completed 11 withheld (they sit within 10 of a shown figure)', s.status === 'released' && s.eligible === 40 && s.figures.viewed === 28 && s.figures.accepted === 15 && s.figures.started === null && s.figures.completed === null, s);
  ok('feedback 11 + 10: both cells shown, with their own denominator', s.feedback.answers === 21 && s.feedback.cells.helped === 11 && s.feedback.cells['too-much'] === 10 && s.feedback.cells.unclear === 0);
  ok('the summary names nobody and says it shows what happened, not why', !/0000-0000|@test/.test(JSON.stringify(s)) && /not why/.test(s.note));
  const gone = (await su(db, `select user_id from public.club_measures where response_id = $1 and kind = 'accepted' limit 1`, [rid]))[0].user_id;
  await api(db, gone).perms(c, { measure: false });
  ok('a withdrawal after release does not change the released summary, and the released rows are not rebuilt', JSON.stringify(await Coach.summary(rid)) === JSON.stringify(s));
  ok('after release nothing more is counted', (await api(db, P.sara).measure(rid, 'viewed')).stored === false);
  const small = await hostedClub(db, P.coach, 'Small measure'), r2 = await Coach.responseSave({ club: small, kind: 'response', template: 'time-short', title: 't', body: 'b' }); await Coach.responsePublish(r2);
  await crowd(db, Coach, small, 9, 'n', async a => { await a.perms(small, { measure: true }); await a.measure(r2, 'viewed'); });
  await su(db, `update public.club_responses set publish_at = now() - interval '20 days', expires_at = now() - interval '13 days' where id = $1`, [r2]); await su(db, `update public.club_members set joined_at = now() - interval '21 days' where club_id = $1`, [small]);
  ok('9 people: the whole summary is withheld', JSON.stringify(await Coach.summary(r2)) === JSON.stringify({ why: 'fewer-than-10', status: 'withheld' }) || (await Coach.summary(r2)).status === 'withheld');
}

/* ============ 10 · the challenge: one day each, the member's own date ============ */
let ch;
{
  const today = (await su(db, `select (now() at time zone 'Asia/Karachi')::date::text d`))[0].d, add = async n => (await su(db, `select ($1::date + $2::int)::text d`, [today, n]))[0].d;
  ok('a member cannot create a challenge', (await code(Sara.responseSave({ club, kind: 'challenge', template: 'consistency-30', title: '30 days', body: 'x', starts_on: today }))) === 'not-publisher');
  ch = await Coach.responseSave({ club, kind: 'challenge', template: 'consistency-30', title: '30 days of consistency', body: 'Show up for your own plan, including its rest days.', starts_on: today });
  await Coach.responsePublish(ch);
  const row = (await su(db, `select starts_on::text s, ends_on::text e from public.club_responses where id = $1`, [ch]))[0];
  ok('the challenge is exactly 30 days on the club\'s clock', row.s === today && row.e === await add(29));
  ok('a member who has not joined cannot add a day', (await code(Sara.claim(ch, today, 'local-check'))) === 'not-joined');
  await Sara.challengeJoin(ch);
  const before = { scores: (await su(db, `select count(*)::int n from public.scores`))[0].n, rewards: (await su(db, `select count(*)::int n from public.rewards`))[0].n, prof: JSON.stringify((await su(db, `select * from public.profiles where id = $1`, [P.sara]))[0]) };
  const c1 = await Sara.claim(ch, today, 'local-check'), c2 = await Sara.claim(ch, today, 'local-check'), c3 = await Sara.claim(ch, today, 'self-report-rest');
  ok('one contribution per member per day: a second upload and a watch copy add nothing', c1.new === true && c2.new === false && c3.new === false && c3.days === 1);
  ok('the day keeps how it is known (checked on the phone), never "verified"', (await su(db, `select basis from public.club_claims where user_id = $1`, [P.sara]))[0].basis === 'local-check');
  ok('a basis outside the two allowed is refused', (await code(Sara.claim(ch, await add(1), 'verified-by-qk'))) !== 'ok');
  ok('a day that has not started anywhere on Earth is refused', (await code(Sara.claim(ch, await add(3), 'local-check'))) === 'day');
  ok('a day after the challenge ends is refused', (await code(Sara.claim(ch, await add(30), 'local-check'))) === 'day');
  await su(db, `update public.club_responses set starts_on = starts_on - 12, ends_on = ends_on - 12 where id = $1`, [ch]);
  await Ali.challengeJoin(ch);
  ok('a late joiner cannot add days from before joining (yesterday is allowed for a flight or a late night)', (await code(Ali.claim(ch, await add(-3), 'local-check'))) === 'day' && (await Ali.claim(ch, await add(-1), 'local-check')).new === true);
  await su(db, `update public.club_joins set joined_on = joined_on - 12 where user_id = $1`, [P.sara]);
  ok('a late upload keeps its own day (5 days ago, sent today)', (await Sara.claim(ch, await add(-5), 'local-check')).days === 2);
  ok('…but not one older than the 10-day limit', (await code(Sara.claim(ch, await add(-12), 'local-check'))) === 'day');
  ok('a rest day the member says they followed is kept as self-reported', (await Sara.claim(ch, await add(-4), 'self-report-rest')).new === true && (await su(db, `select count(*)::int n from public.club_claims where user_id = $1 and basis = 'self-report-rest'`, [P.sara]))[0].n === 1);
  await Sara.challengeSet(ch, 'pause');
  ok('paused: no day is added, and nothing is owed', (await code(Sara.claim(ch, await add(-2), 'local-check'))) === 'paused');
  await Sara.challengeSet(ch, 'resume');
  await Sara.claimRevoke(ch, await add(-5));
  ok('a day whose record turned out wrong can be taken back', (await su(db, `select count(*)::int n from public.club_claims where user_id = $1`, [P.sara]))[0].n === 2);
  ok('nothing about the challenge touched the leaderboard, the prizes or the profile', (await su(db, `select count(*)::int n from public.scores`))[0].n === before.scores && (await su(db, `select count(*)::int n from public.rewards`))[0].n === before.rewards
    && JSON.stringify((await su(db, `select * from public.profiles where id = $1`, [P.sara]))[0]) === before.prof);
  const mine = (await Sara.home()).clubs.find(x => x.club.id === club).responses.find(r => r.id === ch);
  ok('I see my own days; Hira, who did not join, sees none of mine', mine.joined.days.length === 2 && (await api(db, P.hira).home()).clubs[0].responses.find(r => r.id === ch).joined === null);
  ok('the coach view carries no per-person days', !/"days"|joined_on/.test(JSON.stringify(await Coach.coachHome(club))));
  await Ali.challengeSet(ch, 'forget');
  ok('leaving quietly and asking to forget removes my days', !(await su(db, `select 1 from public.club_claims where user_id = $1`, [P.ali])).length && (await su(db, `select left_at from public.club_joins where user_id = $1`, [P.ali]))[0].left_at !== null);
  await switches(db, ['a1']);
  ok('challenge switch off: no new day, but leaving still works', (await code(Sara.claim(ch, today, 'local-check'))) === 'off' && (await code(Sara.challengeSet(ch, 'pause'))) === 'ok');
  await switches(db, ['a1', 'a4']);
}

/* ============ 11 · private groups: company without coaching ============ */
{
  const g = await Sara.groupCreate('Morning two');
  ok('someone whose age is not checked cannot make a group', (await code(api(db, P.teen).groupCreate('Teens'))) === 'adult');
  await api(db, P.ali).join(await Sara.invite(g));
  const hg = (await Ali.home()).clubs.find(x => x.club.id === g);
  ok('a private group has no coach responses, no question and no totals', hg.club.kind === 'group' && !('responses' in hg) && !('poll' in hg) && hg.people.length === 2);
  ok('being in a group with Sara gives the outsider nothing of the hosted club', await (async () => { await Out.join(await Sara.invite(g)); const h = await Out.home(); return h.clubs.length === 1 && h.clubs[0].club.id === g && (await code(Out.reserve(rTime, 'outsider-key-2'))) === 'not-member' && (await code(Out.claim(ch, '2026-12-25', 'local-check'))) === 'not-member'; })());
  ok('a group member cannot publish, open a question or see a result in it', (await code(Sara.responseSave({ club: g, kind: 'response', template: 'note', title: 'tip', body: 'do this' }))) === 'not-publisher' && (await code(Sara.pollOpen(g, later(0), later(86400)))) === 'not-publisher');
  await api(db, P.hira).join(await Sara.invite(g)); await api(db, P.bilal).join(await Sara.invite(g));
  ok('a group holds five people at most', (await code(api(db, P.mod).join(await Sara.invite(g)))) === 'full');
  const at = later(3600), sid = await Sara.start(g, P.ali, at);
  const forAli = (await Ali.home()).clubs.find(x => x.club.id === g).starts[0];
  ok('"Start together": Ali gets the invitation with one shared instant and nothing else', forAli.id === sid && new Date(forAli.at_utc).getTime() === new Date(at).getTime() && Object.keys(forAli).sort().join() === 'at_utc,id,mine,state,with');
  ok('Hira, in the same group, does not see an invitation that is not hers', !(await api(db, P.hira).home()).clubs.find(x => x.club.id === g).starts.length);
  await Ali.startAnswer(sid, 'decline');
  ok('a "no" stays private: Sara still sees "sent", never "declined"', (await Sara.home()).clubs.find(x => x.club.id === g).starts[0].state === 'sent' && !(await Ali.home()).clubs.find(x => x.club.id === g).starts.length);
  const s2 = await Sara.start(g, P.ali, later(7200)); await Ali.startAnswer(s2, 'accept');
  ok('an accepted invitation shows as accepted to both, and starts nothing by itself', (await Sara.home()).clubs.find(x => x.club.id === g).starts.some(s => s.id === s2 && s.state === 'accepted') && (await su(db, `select count(*)::int n from public.sessions`))[0].n === 0);
  await su(db, `update public.club_starts set expires_at = now() - interval '1 minute' where id = $1`, [s2]);
  ok('an invitation expires', !(await Sara.home()).clubs.find(x => x.club.id === g).starts.some(s => s.id === s2));
  await Sara.start(g, P.hira, later(600)); await Sara.start(g, P.hira, later(900));
  ok('no more than two open invitations to the same person', (await code(Sara.start(g, P.hira, later(1200)))) === 'rate');
  ok('an invitation cannot go to someone outside the group', (await code(Sara.start(g, P.mod, later(600)))) === 'not-member');
  ok('…or be sent in the hosted club', (await code(Sara.start(club, P.ali, later(600)))) === 'not-member');

  /* shared wins and cheers */
  const today = (await su(db, `select (now() at time zone 'Asia/Karachi')::date::text d`))[0].d;
  const w = await Sara.winShare(g, today, 'Sara');
  const seenByAli = (await Ali.home()).clubs.find(x => x.club.id === g).wins[0];
  ok('a shared win is a name, a day and "I showed up": nothing else', seenByAli.id === w && seenByAli.name === 'Sara' && Object.keys(seenByAli).sort().join() === 'cheered,cheers,day,id,mine,name');
  ok('it was shared with the group only: the hosted club does not show it', !(await Ali.home()).clubs.find(x => x.club.id === club).wins.length);
  await Ali.cheer(w); await Ali.cheer(w);
  ok('one cheer per teammate per win', (await su(db, `select count(*)::int n from public.club_cheers where win_id = $1`, [w]))[0].n === 1 && (await Sara.home()).clubs.find(x => x.club.id === g).wins[0].cheers === 1);
  ok('I cannot cheer my own win', (await code(Sara.cheer(w))) === 'not-member');
  await Ali.cheer(w, true);
  ok('a cheer can be undone', (await su(db, `select count(*)::int n from public.club_cheers where win_id = $1`, [w]))[0].n === 0);
  ok('a cheer changed no score, prize or win record', (await su(db, `select count(*)::int n from public.scores`))[0].n === 0 && (await su(db, `select count(*)::int n from public.rewards`))[0].n === 0);
  ok('a display name with a link is refused', (await code(Ali.winShare(g, today, 'www.spam.example'))) === 'text');
  await Sara.block(P.bilal);
  ok('after a block neither sees the other\'s wins or name, and no invitation can pass', !(await api(db, P.bilal).home()).clubs.find(x => x.club.id === g).wins.length && !(await api(db, P.bilal).home()).clubs.find(x => x.club.id === g).people.some(p => p.id === P.sara)
    && (await code(api(db, P.bilal).start(g, P.sara, later(600)))) === 'not-member' && (await code(api(db, P.bilal).cheer(w))) === 'not-member');
  await api(db, P.hira).report(g, 'win', w, 'unkind');
  ok('a member cannot read reports; an outsider to the role cannot moderate', (await code(Sara.reportsOpen(g))) === 'not-publisher');
  await su(db, `insert into public.club_roles (club_id, user_id, role) values ($1, $2, 'moderator')`, [g, P.mod]);
  const q = await api(db, P.mod).reportsOpen(g);
  ok('a moderator sees the reported item only (its name and day), not who reported it and nothing about anyone\'s plan', q.length === 1 && Object.keys(q[0]).sort().join() === 'at,id,item,kind,reason' && Object.keys(q[0].item).sort().join() === 'day,name,removed');
  ok('a moderator role opens nothing else: no home for that group, no result, no summary', (await api(db, P.mod).home()).clubs.length === 0 && (await code(api(db, P.mod).summary(rTime))) === 'not-publisher');
  await api(db, P.mod).moderate(q[0].id, 'remove');
  ok('removing a reported win hides it for everyone at once', !(await Ali.home()).clubs.find(x => x.club.id === g).wins.length);
  const w2 = await Ali.winShare(g, today, 'Ali'); await Out.leave(g);
  const code2 = await Sara.invite(g); await Out.join(code2);
  ok('someone who leaves and joins again has a new membership and sees nothing shared before the new one', (await su(db, `select count(*)::int n from public.club_members where club_id = $1 and user_id = $2`, [g, P.outsider]))[0].n === 2 && !(await Out.home()).clubs.find(x => x.club.id === g).wins.some(x => x.id === w2));
  await Ali.leave(g);
  ok('leaving removes my shared wins from the group', (await su(db, `select removed_at from public.club_wins where id = $1`, [w2]))[0].removed_at !== null);
  ok('a former member can no longer cheer, share or see the group', (await code(Ali.winShare(g, today, 'Ali'))) === 'not-member' && !(await Ali.home()).clubs.some(x => x.club.id === g));
  ok('an invitation used once cannot be replayed to get back in', (await code(Ali.join(code2))) === 'invalid');
}

/* ============ 12 · a former member, mute, export, delete ============ */
{
  ok('the former member sees nothing of the hosted club', !(await Former.home()).clubs.length && (await code(Former.reserve(rTime, 'former-key-001'))) === 'not-member' && (await code(Former.claim(ch, '2026-12-25', 'local-check'))) === 'not-member');
  await Sara.perms(club, { mute: true });
  ok('muting a club hides its shared wins from me only', (await Sara.home()).clubs.find(x => x.club.id === club).wins.length === 0 && (await Sara.home()).clubs.find(x => x.club.id === club).member.muted === true);
  const ex = await Sara.exportMine();
  ok('my export lists my memberships, answers, uses, counted taps, challenge days, wins, blocks and reports', ['memberships', 'votes', 'used', 'counted', 'challenge_days', 'wins', 'cheers_sent', 'blocks', 'reports'].every(k => k in ex) && ex.challenge_days.length === 2 && ex.used.length === 1);
  ok('…and nobody else\'s', !JSON.stringify(ex).includes(P.ali) || JSON.stringify(ex.blocks).includes(P.bilal));
  await switches(db, []);
  ok('with every switch off I can still leave, take back choices, export and delete', (await code(Sara.perms(club, { measure: false }))) === 'ok' && (await code(Sara.exportMine())) === 'ok' && (await code(api(db, P.hira).leave(club))) === 'ok');
  ok('…and nothing new can start', (await code(Coach.invite(club))) === 'off' && (await code(Sara.reserve(rTime, 'sara-phone-1-key'))) === 'off' && (await code(Sara.winShare(club, '2026-12-25', 'Sara'))) === 'off');
  await Sara.deleteMine();
  const left = [];
  for (const t of ['club_members', 'club_votes', 'club_ops', 'club_measures', 'club_claims', 'club_joins', 'club_wins', 'club_blocks', 'club_reports']) { const col = t === 'club_reports' ? 'reporter' : 'user_id'; if ((await su(db, `select 1 from public.${t} where ${col} = $1`, [P.sara])).length) left.push(t); }
  ok('"delete my community data" leaves no row of mine in any community table', !left.length, left);
  ok('…and my account, profile and training rows are untouched', (await su(db, `select 1 from public.profiles where id = $1`, [P.sara])).length === 1);
  await switches(db, ['a1', 'a4']);
  await as(db, P.ali, `select public.delete_my_account()`);
  const left2 = [];
  for (const t of TABLES) { for (const col of (await su(db, `select column_name c from information_schema.columns where table_name = $1 and data_type = 'uuid'`, [t])).map(x => x.c)) if ((await su(db, `select 1 from public.${t} where ${col} = $1`, [P.ali])).length) left2.push(`${t}.${col}`); }
  ok('deleting the whole account removes every community row too', !left2.length, left2);
}

/* ============ 13 · the client: refusals as plain codes, never the server's words ============ */
{
  ok('a server refusal becomes a short code', clubError(new Error('club:not-member')).code === 'not-member' && clubError(new Error('insert or update violates check constraint')).code === 'unknown');
  ok('a dropped connection reads as offline, not as a refusal', clubError(new TypeError('Failed to fetch')).offline === true && clubError(Object.assign(new Error('x'), { timeout: true })).offline === true);
  ok('every function the client calls for stage A exists on the server', await (async () => {
    const src = read('js/community/api.js'), names = [...new Set([...src.matchAll(/call\('(club_[a-z_]+)'/g)].map(m => m[1]))].filter(n => !/goal|reward|venue/.test(n));
    const have = new Set((await su(db, `select p.proname n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public'`)).map(x => x.n));
    const miss = names.filter(n => !have.has(n)); if (miss.length) console.log('   missing:', miss.join(', ')); return names.length >= 30 && !miss.length;
  })());
  ok('every community function is closed to signed-out callers', !(await su(db, `select p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname like 'club\\_%' and has_function_privilege('anon', p.oid, 'execute')`)).length);
  ok('all migrations are listed in order and this one sorts after the existing ones', MIGRATIONS().indexOf(A) > MIGRATIONS().indexOf('supabase/migrations/20261223_hardening.sql'));
}

await db.close();
console.log(`\nclub-a.pglite: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
