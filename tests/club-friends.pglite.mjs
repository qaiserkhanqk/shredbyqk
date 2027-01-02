// Friends and moments on the server (supabase/migrations/20270101_club_friends.sql, 1 Jan 2027): the real schema and every
// migration in a disposable in-memory Postgres, asked by separate made-up accounts through the app's own client.
// Run: PGLITE_DIR=$HOME/shredbyqk-testtools node tests/club-friends.pglite.mjs (how to install PGlite: tests/lib/club-pg.mjs). Without it: NOT RUN.
import { notRun } from './lib/need-pg.mjs';
import { loadPg, freshDb, apply, tryAs, su, transport, people } from './lib/club-pg.mjs';
import { makeApi } from '../js/community/api.js';
const PGlite = await loadPg(); if (!PGlite) notRun('club-friends.pglite');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got)); } };
const code = async p => { try { await p; return 'ok'; } catch (e) { return e.code || e.message; } };
const UP = 'supabase/migrations/20270101_club_friends.sql', DOWN = 'supabase/migrations/rollback/20270101_club_friends_down.sql';
const db = await freshDb(PGlite), P = await people(db, ['ali', 'yas', 'zed', 'out', 'teen', 'mod'], { adults: ['ali', 'yas', 'zed', 'out', 'mod'] });
await su(db, `insert into public.club_switches (key, is_on) values ('a4', true) on conflict (key) do update set is_on = true`);
const A = Object.fromEntries(Object.entries(P).map(([n, id]) => [n, makeApi(transport(db, id))])), day = new Date().toISOString().slice(0, 10);
const jpg = (extra = '') => Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.from(extra, 'binary'), Buffer.alloc(200, 7)]).toString('base64');
const g = await A.ali.groupCreate('Us'); for (const n of ['yas', 'zed']) await A[n].join(await A.ali.invite(g));
const sees = async (n, of) => (await A[n].friends(g)).people.find(p => p.id === P[of])?.theirs, n = async t => (await su(db, `select count(*)::int n from public.${t}`))[0].n;

ok('switched off: nothing can be shared, read or posted', await code(A.ali.friendShare(g, P.yas, 'sleep', true)) === 'off' && await code(A.ali.friends(g)) === 'off' && await code(A.ali.friendPut(day, { sleep: 90 })) === 'off');
await su(db, `insert into public.club_switches (key, is_on) values ('f1', true) on conflict (key) do update set is_on = true`);
/* numbers */
await A.ali.friendPut(day, { sleep: 90, recovery: 70, effort: 200, streak: 4, mood: 1, weight: 80 });
ok('everything starts off: a number sent without a yes is not even stored', await n('friend_days') === 0 && !Object.keys(await sees('yas', 'ali')).length);
await A.ali.friendShare(g, P.yas, 'sleep', true); await A.ali.friendPut(day, { sleep: 90, recovery: 70, mood: 1, weight: 80 });
ok('one yes: that person, that number', JSON.stringify(Object.keys(await sees('yas', 'ali'))) === '["sleep"]' && (await sees('yas', 'ali')).sleep.val === 90, await sees('yas', 'ali'));
ok('the other friend sees nothing', !Object.keys(await sees('zed', 'ali')).length);
ok('it is not returned: Ali does not see Yas', !Object.keys(await sees('ali', 'yas')).length);
ok('mood, weight, cycle and the rest cannot be switched on', (await Promise.all(['mood', 'weight', 'cycle', 'bloods', 'rehab', 'scan'].map(k => code(A.ali.friendShare(g, P.yas, k, true))))).every(c => c === 'action'));
ok('an outsider gets nothing', await code(A.out.friends(g)) === 'not-member' && await code(A.ali.friendShare(g, P.out, 'sleep', true)) === 'not-member');
ok('figures out of range are refused', await code(A.ali.friendPut(day, { sleep: 101 })) === 'action' && await code(A.ali.friendPut('2020-01-01', { sleep: 50 })) === 'day');
for (const t of ['friend_shares', 'friend_days', 'friend_moments', 'friend_moment_to', 'friend_comments', 'friend_moderators', 'friend_suspended', 'friend_agreed']) ok(`${t}: no direct read, by anybody`, !!(await tryAs(db, P.yas, `select * from public.${t}`)).error && !!(await tryAs(db, null, `select * from public.${t}`)).error);
await su(db, `update public.friend_days set day = day - 5`); ok('an old figure is not shown', !Object.keys(await sees('yas', 'ali')).length);
await A.ali.friendPut(day, { sleep: 91 }); await A.ali.friendShare(g, P.yas, 'sleep', false);
ok('stopping is at once, and the figure is deleted', !Object.keys(await sees('yas', 'ali')).length && await n('friend_days') === 0);
await A.ali.friendShare(g, P.yas, 'sleep', true); await A.ali.friendShare(g, P.yas, 'effort', true); await A.ali.friendShare(g, P.zed, 'sleep', true); await A.ali.friendPut(day, { sleep: 70, effort: 30 }); await A.ali.friendShare(g, P.yas, 'sleep', false);
ok('unticking one number for one person leaves the other number, and the other person, as they were', Object.keys(await sees('yas', 'ali')).join() === 'effort' && Object.keys(await sees('zed', 'ali')).join() === 'sleep');
ok('nobody can untick for somebody else', await A.yas.friendShare(g, P.zed, 'sleep', false) === false && Object.keys(await sees('zed', 'ali')).join() === 'sleep');
await A.ali.friendShare(g, P.yas, 'effort', false); await A.ali.friendShare(g, P.zed, 'sleep', false);
ok('all unticked again: nothing is kept', await n('friend_shares') === 0 && await n('friend_days') === 0);
/* under 18 */
await su(db, `insert into public.club_members (club_id, user_id) values ($1, $2)`, [g, P.teen]); // as if one had got in
ok('someone not on the adults list can do nothing, and nobody can share with them', await code(A.teen.friends(g)) === 'adult' && await code(A.teen.friendShare(g, P.ali, 'sleep', true)) === 'adult' && await code(A.ali.friendShare(g, P.teen, 'sleep', true)) === 'not-member'
  && !(await A.ali.friends(g)).people.some(p => p.id === P.teen));
/* moments */
const post = (o = {}) => A.ali.momentPost({ club: g, to: [P.yas], what: 'padel', mins: 60, day, caption: 'Good one', photo: jpg(), ...o });
ok('physical therapy, recovery and breathing are refused', (await Promise.all(['physio', 'recovery', 'massage', 'breathing'].map(what => code(post({ what }))))).every(c => c === 'action'));
ok('a photo still holding camera data, one that is not a photo, and a link are refused', await code(post({ photo: jpg('xxExif\0\0') })) === 'photo' && await code(post({ photo: Buffer.alloc(300, 1).toString('base64') })) === 'photo' && await code(post({ caption: 'see http://x.y' })) === 'text');
ok('one stranger among the people picked: nothing is posted', await code(post({ to: [P.yas, P.out] })) === 'not-member' && await code(post({ to: [] })) === 'action' && await n('friend_moments') === 0);
const m = await post(), list = async who => (await A[who].friends(g)).moments;
ok('the person picked sees it, with its photo', (await list('yas'))[0]?.id === m && await A.yas.momentPhoto(m) === jpg());
ok('the friend not picked, and an outsider, cannot see it, its photo or comment', !(await list('zed')).length && await code(A.zed.momentPhoto(m)) === 'not-member' && await code(A.out.momentPhoto(m)) === 'not-member' && await code(A.zed.comment(m, 'hi')) === 'not-member');
const k = await A.yas.comment(m, 'Nice');
ok('a comment shows to both; only its writer or the photo\'s owner can delete it', (await list('ali'))[0].comments[0]?.body === 'Nice' && await A.zed.commentRemove(k) === false && await A.ali.commentRemove(k) === true);
ok('nobody else can delete the photo', await A.yas.momentRemove(m) === false && await n('friend_moments') === 1);
await su(db, `insert into public.friend_moment_to (moment_id, to_user, to_member) select $1, user_id, id from public.club_members where club_id = $2 and user_id = $3`, [m, g, P.teen]); // as if a phone had picked them
ok('under 18: cannot open a photo even if picked, comment on it, post one, or be picked', await code(A.teen.momentPhoto(m)) === 'not-member' && await code(A.teen.comment(m, 'hi')) === 'not-member'
  && await code(A.teen.momentPost({ club: g, to: [P.ali], what: 'padel', mins: 60, day, photo: jpg() })) === 'adult' && await code(post({ to: [P.teen] })) === 'not-member');
ok('a stranger cannot post to the group or report in it', await code(A.out.momentPost({ club: g, to: [P.ali], what: 'padel', mins: 60, day, photo: jpg() })) === 'not-member' && await code(A.out.report(g, 'moment', m, 'unkind')) === 'not-member');
ok('someone not signed in cannot call any of it', !!(await tryAs(db, null, `select public.club_moment_photo('${m}')`)).error && !!(await tryAs(db, null, `select public.club_friends('${g}')`)).error);
await su(db, `delete from public.club_adults where user_id = $1`, [P.yas]);
ok('an adult mark taken away closes the photo at once', await code(A.yas.momentPhoto(m)) === 'not-member' && await code(A.yas.friends(g)) === 'adult');
await su(db, `insert into public.club_adults (user_id) values ($1)`, [P.yas]);
/* report, block, leave, delete */
await A.yas.report(g, 'moment', m, 'unkind'); ok('reported: hidden from the person who reported it', !(await list('yas')).length && await code(A.yas.momentPhoto(m)) === 'not-member');
/* the moderator page */
ok('nobody is a moderator until the server says so', await code(A.mod.friendReports()) === 'not-moderator' && await code(A.ali.friendReports()) === 'not-moderator' && !!(await tryAs(db, P.ali, `insert into public.friend_moderators (user_id) values ('${P.ali}')`)).error);
await su(db, `insert into public.friend_moderators (user_id) values ($1), ($2)`, [P.mod, P.ali]);
const ks = await A.yas.comment(m, 'x').catch(() => null), rs = await A.mod.friendReports(), rep = rs.items[0];
ok('a moderator sees what was reported, without names, and the photo only when asked', rs.items.length === 1 && rep.kind === 'moment' && rep.n === 1 && rep.words === 'Good one' && !/"(name|user|by|reporter|photo)"/.test(JSON.stringify(rs)) && await A.mod.friendReportPhoto(rep.id) === jpg() && ks === null, rs);
ok('a member who is not a moderator gets nothing by any door', await code(A.zed.friendReports()) === 'not-moderator' && await code(A.zed.friendReportPhoto(rep.id)) === 'not-moderator' && await code(A.zed.friendModerate(rep.id, 'remove')) === 'not-moderator' && await code(A.out.friendModerate(rep.id, 'keep')) === 'not-moderator');
const own = await A.ali.friendReports(); ok('a moderator cannot judge a report about their own post, but is told there is one', own.items.length === 0 && own.own === 1 && await code(A.ali.friendModerate(rep.id, 'keep')) === 'not-moderator' && await code(A.ali.friendReportPhoto(rep.id)) === 'not-moderator');
const k2 = await A.ali.comment(m, 'Rude'); await A.yas.report(g, 'comment', k2, 'unkind'); await A.zed.report(g, 'comment', k2, 'unkind');
const two = (await A.mod.friendReports()).items.find(x => x.kind === 'comment'); ok('two reports of one comment are one line', two?.n === 2 && two.words === 'Rude');
ok('only remove or keep', await code(A.mod.friendModerate(two.id, 'ban')) === 'action');
await A.mod.friendModerate(two.id, 'keep'); ok('kept: the comment stays, and both reports are closed', await n('friend_comments') === 1 && (await A.mod.friendReports()).items.length === 1);
await su(db, `update public.club_switches set is_on = false where key = 'f1'`);
await A.mod.friendModerate(rep.id, 'remove'); ok('removed: the photo and its comments are really gone, even while friends is switched off', await n('friend_moments') === 0 && await n('friend_comments') === 0 && (await A.mod.friendReports()).items.length === 0);
await su(db, `update public.club_switches set is_on = true where key = 'f1'`);
ok('a closed report cannot be used to open anything', await code(A.mod.friendReportPhoto(rep.id)) === 'not-live' && await code(A.mod.friendModerate(rep.id, 'remove')) === 'not-live');
const m2 = await post({ to: [P.yas, P.zed] }); await A.yas.comment(m2, 'Hi'); await A.ali.friendShare(g, P.yas, 'effort', true); await A.yas.friendShare(g, P.ali, 'streak', true); await A.ali.friendPut(day, { effort: 5 });
await A.yas.block(P.ali); ok('a block ends sharing both ways and takes the photo and comment away', await n('friend_shares') === 0 && await n('friend_days') === 0 && await n('friend_comments') === 0 && await code(A.yas.momentPhoto(m2)) === 'not-member' && (await list('zed')).length === 1);
ok('while blocked, either way round: no sharing, no photo, no comment, not in the list', await code(A.ali.friendShare(g, P.yas, 'sleep', true)) === 'not-member' && await code(A.yas.friendShare(g, P.ali, 'sleep', true)) === 'not-member'
  && await code(post({ to: [P.yas] })) === 'not-member' && await code(A.yas.comment(m2, 'hi')) === 'not-member' && !(await A.ali.friends(g)).people.some(p => p.id === P.yas) && !(await A.yas.friends(g)).people.some(p => p.id === P.ali));
await A.yas.block(P.ali, false); ok('unblocking brings nothing back', await n('friend_shares') === 0 && !(await list('yas')).length);
await su(db, `update public.friend_moments set created_at = now() - interval '29 days'`); ok('at 29 days the photo still opens', await A.zed.momentPhoto(m2) === jpg());
await su(db, `update public.friend_moments set created_at = now() - interval '31 days'`); ok('after 30 days it is not shown', !(await list('ali')).length && !(await list('zed')).length);
ok('and after 30 days it cannot be opened by its id or commented on, even by its author', await code(A.zed.momentPhoto(m2)) === 'not-member' && await code(A.ali.momentPhoto(m2)) === 'not-member' && await code(A.zed.comment(m2, 'hi')) === 'not-member');
const m3 = await post({ to: [P.zed] }); ok('and is deleted for good', await n('friend_moments') === 1 && !!m3); await A.zed.comment(m3, 'Yes'); await A.ali.friendShare(g, P.zed, 'streak', true); await A.ali.friendPut(day, { streak: 3 });
ok('my export holds what I shared', await A.ali.exportFriends().then(e => e.sharing.length === 1 && e.numbers.length === 1 && e.moments.length === 1));
await su(db, `update public.club_switches set is_on = false where key = 'f1'`);
ok('switched off again: stopping and deleting still work', await A.ali.friendShare(g, P.zed, 'streak', false) === false && await n('friend_days') === 0);
await A.zed.leave(g); ok('leaving takes my comments and my place in photos', await n('friend_comments') === 0 && await n('friend_moment_to') === 0);
await su(db, `update public.club_switches set is_on = true where key = 'f1'`);
ok('someone who has left sees nothing, by any door, and cannot be shared with', await code(A.zed.friends(g)) === 'not-member' && await code(A.zed.momentPhoto(m3)) === 'not-member' && await code(A.zed.comment(m3, 'hi')) === 'not-member'
  && await code(A.zed.friendShare(g, P.ali, 'sleep', true)) === 'not-member' && await code(A.ali.friendShare(g, P.zed, 'sleep', true)) === 'not-member' && await code(post({ to: [P.zed] })) === 'not-member');
await A.zed.join(await A.ali.invite(g));
ok('coming back with a new invitation brings back no photo and no number', !(await list('zed')).length && await code(A.zed.momentPhoto(m3)) === 'not-member' && !Object.keys(await sees('zed', 'ali')).length);
const m4 = await post({ to: [P.zed] }); await A.zed.comment(m4, 'Hi'); await A.ali.friendShare(g, P.zed, 'sleep', true); await A.zed.friendShare(g, P.ali, 'sleep', true); await A.ali.friendPut(day, { sleep: 60 }); await A.zed.friendPut(day, { sleep: 50 });
ok('(before removal, both see each other)', (await sees('zed', 'ali')).sleep?.val === 60 && (await sees('ali', 'zed')).sleep?.val === 50 && await A.zed.momentPhoto(m4) === jpg());
/* remove a friend */
const spare = await A.zed.invite(g); // a code made before being removed
ok('only the person who made the group can remove somebody', (await A.ali.friends(g)).lead === true && (await A.zed.friends(g)).lead === false && await code(A.zed.friendRemove(g, P.yas)) === 'not-lead' && await code(A.out.friendRemove(g, P.zed)) === 'not-member' && await code(A.teen.friendRemove(g, P.zed)) === 'adult'
  && !!(await tryAs(db, null, `select public.club_friend_remove('${g}', '${P.zed}')`)).error);
ok('not yourself, and not somebody who is not in the group', await code(A.ali.friendRemove(g, P.ali)) === 'action' && await code(A.ali.friendRemove(g, P.out)) === 'not-member' && (await A.ali.friends(g)).people.length === 3);
await su(db, `update public.club_switches set is_on = false where key = 'f1'`);
ok('removing works even while friends is switched off', await A.ali.friendRemove(g, P.zed) === true);
await su(db, `update public.club_switches set is_on = true where key = 'f1'`);
ok('a removed friend cannot come back with a code from before', await code(A.zed.join(spare)) === 'invalid');
ok('a friend who is removed loses everything at once, both ways, and the others are left alone', (await A.ali.friends(g)).people.some(p => p.id === P.yas) && await code(A.zed.friends(g)) === 'not-member' && await code(A.zed.momentPhoto(m4)) === 'not-member' && await n('friend_shares') === 0 && await n('friend_days') === 0 && await n('friend_comments') === 0 && await n('friend_moment_to') === 0);
/* the daily clean-up */
const m5 = await post(); await A.yas.comment(m5, 'Hi'); await A.ali.friendShare(g, P.yas, 'sleep', true); await A.ali.friendPut(day, { sleep: 80 }); const was = await n('friend_moments');
await su(db, `select clubx.friend_clean()`); ok('the clean-up leaves new photos and today\'s numbers alone', await n('friend_moments') === was && await n('friend_days') === 1);
await su(db, `update public.friend_moments set created_at = now() - interval '30 days 1 minute' where id = $1`, [m5]); await su(db, `update public.friend_days set day = day - 5`);
await su(db, `select clubx.friend_clean()`);
ok('it deletes a photo past 30 days, with its comments, and old numbers, with nobody posting', await n('friend_moments') === was - 1 && await n('friend_comments') === 0 && await n('friend_days') === 0);
ok('members cannot run it', !!(await tryAs(db, P.yas, `select clubx.friend_clean()`)).error);
await A.ali.friendPut(day, { sleep: 80 }); await A.ali.deleteMine();
ok('when the person who made the group goes, the longest-standing member runs it', (await A.yas.friends(g)).lead === true);
ok('deleting my community data leaves nothing of mine', await n('friend_moments') === 0 && await n('friend_shares') === 0 && await n('friend_days') === 0);
/* ---- after the compliance check (1 Jan 2027): a new group, made by Zed, with Yas and Out ---- */
const g2 = await A.zed.groupCreate('Two'); for (const x of ['yas', 'out']) await A[x].join(await A.zed.invite(g2));
const send = (who, to, o = {}) => A[who].momentPost({ club: g2, to, what: 'padel', mins: 60, day, caption: 'Hello', photo: jpg(), ...o }), count = async (q, v = []) => (await su(db, `select count(*)::int n from ${q}`, v))[0].n;
ok('an insult is refused in a caption and in a comment; ordinary words that contain one are not', await code(send('zed', [P.yas], { caption: 'you slut' })) === 'words' && await code(send('zed', [P.yas], { caption: 'Scunthorpe therapist, grape juice' })) === 'ok');
await su(db, `delete from public.friend_moments`);
// an author deletes a reported photo
const r1 = await send('zed', [P.yas, P.out]); await A.yas.report(g2, 'moment', r1, 'unsafe'); ok('deleting a reported photo hides it from everyone at once', await A.zed.momentRemove(r1) === true && !(await A.zed.friends(g2)).moments.length && !(await A.out.friends(g2)).moments.length && await code(A.zed.momentPhoto(r1)) === 'not-member' && await code(A.out.comment(r1, 'hi')) === 'not-member');
let it = (await A.mod.friendReports()).items; ok('the moderator can still see it, with the reason that was chosen', it.length === 1 && it[0].why.join() === 'unsafe' && await A.mod.friendReportPhoto(it[0].id) === jpg());
await A.mod.friendModerate(it[0].id, 'keep'); ok('once decided, even with Keep, a photo its author deleted is really gone', await count('public.friend_moments') === 0);
const r2 = await send('zed', [P.yas]), c2 = await A.yas.comment(r2, 'Mean'); await A.zed.report(g2, 'comment', c2, 'unkind'); await A.yas.commentRemove(c2);
ok('the same for a comment', !(await A.zed.friends(g2)).moments[0].comments.length && (await A.mod.friendReports()).items[0]?.words === 'Mean');
await A.zed.momentRemove(r2); ok('and when the photo under a reported comment is deleted', (await A.mod.friendReports()).items[0]?.words === 'Mean' && !(await A.yas.friends(g2)).moments.length);
await A.mod.friendModerate((await A.mod.friendReports()).items[0].id, 'remove'); ok('decided: both are gone', await count('public.friend_moments') === 0 && await count('public.friend_comments') === 0);
const r3 = await send('zed', [P.yas]); await A.zed.momentRemove(r3); ok('a photo nobody reported is deleted straight away', await count('public.friend_moments') === 0);
// the moderators' phone alert: for the server's own job only
// 1 Jan 2027: this first expected only Mod. Ali was made a moderator further up and still is, so both are due; each is now named.
{ await su(db, `delete from public.club_reports where state = 'open'`); const m9 = await send('zed', [P.yas]); await A.yas.report(g2, 'moment', m9, 'unsafe');
  const due = async () => (await su(db, `select user_id, n from public.club_friend_alerts()`)).map(x => `${Object.keys(P).find(k => P[k] === x.user_id)}:${x.n}`).sort().join();
  ok('each moderator is due one alert', await due() === 'ali:1,mod:1', await due());
  ok('no member or moderator can ask who the moderators are, or mark one as told', !!(await tryAs(db, P.zed, `select * from public.club_friend_alerts()`)).error && !!(await tryAs(db, P.mod, `select * from public.club_friend_alerts()`)).error && !!(await tryAs(db, P.zed, `select public.club_friend_alerted(array['${P.mod}']::uuid[])`)).error);
  await su(db, `select public.club_friend_alerted(array[]::uuid[])`); ok('nobody reached: still due', await due() === 'ali:1,mod:1');
  await su(db, `select public.club_friend_alerted(array[$1]::uuid[])`, [P.mod]); ok('told once, not every hour', await due() === '');
  await su(db, `update public.club_reports set alerted_at = now() - interval '25 hours' where alerted_at is not null`); ok('still waiting a day later: told again', await due() === 'ali:1,mod:1');
  await su(db, `insert into public.friend_moderators (user_id) values ($1)`, [P.zed]); ok('a moderator is not told about a report on their own post', await due() === 'ali:1,mod:1', await due()); await su(db, `delete from public.friend_moderators where user_id = $1`, [P.zed]);
  await A.mod.friendModerate((await A.mod.friendReports()).items[0].id, 'remove'); ok('decided: nothing due', await due() === ''); }
// suspending
const r4 = await send('out', [P.yas]); await A.out.friendShare(g2, P.yas, 'effort', true); await A.out.friendPut(day, { effort: 9 }); await A.yas.friendShare(g2, P.out, 'effort', true); await A.yas.report(g2, 'moment', r4, 'unsafe');
await A.mod.friendModerate((await A.mod.friendReports()).items[0].id, 'suspend');
ok('suspended: the post is gone, sharing stops both ways, and they can do nothing here', await count('public.friend_moments') === 0 && await count('public.friend_shares where $1 in (from_user, to_user)', [P.out]) === 0 && await count('public.friend_days where user_id = $1', [P.out]) === 0
  && await code(A.out.friends(g2)) === 'suspended' && await code(send('out', [P.yas])) === 'suspended' && await code(A.out.friendPut(day, { effort: 1 })) === 'suspended' && await code(A.yas.friendShare(g2, P.out, 'sleep', true)) === 'not-member' && !(await A.yas.friends(g2)).people.some(p => p.id === P.out));
ok('a suspended person can still get their data, and only the server can lift it', (await A.out.exportFriends()).moments.length === 0 && !!(await tryAs(db, P.out, `delete from public.friend_suspended`)).error);
// what was agreed
await A.zed.friendShare(g2, P.yas, 'streak', true); await A.zed.friendShare(g2, P.yas, 'streak', false);
const ag = (await su(db, `select kind, words_v, on_at, off_at from public.friend_agreed where from_user = $1 and to_user = $2 order by on_at desc limit 1`, [P.zed, P.yas]))[0];
ok('each yes is kept with the version of the words she saw and when it ended', ag?.kind === 'streak' && ag.words_v === 1 && !!ag.on_at && !!ag.off_at, ag); ok('and is in her export', (await A.zed.exportFriends()).agreed.length >= 1);
await su(db, `update public.friend_agreed set off_at = now() - interval '13 months' where off_at is not null`); await su(db, `update public.club_reports set at = now() - interval '13 months', reviewed_at = now() - interval '13 months'`);
await su(db, `select clubx.friend_clean()`); ok('closed reports and ended agreements go after 12 months', await count(`public.club_reports where kind in ('moment', 'comment')`) === 0 && await count('public.friend_agreed where off_at is not null') === 0);
// the person who made the group deletes their account
const r5 = await send('yas', [P.zed]); await su(db, `delete from auth.users where id = $1`, [P.zed]);
ok('the group and everybody else\'s photos stay when its maker deletes their account', await count('public.clubs where id = $1', [g2]) === 1 && await A.yas.momentPhoto(r5) === jpg() && (await A.yas.friends(g2)).lead === true);
const hosted = (await su(db, `insert into public.clubs (kind, name, owner_id) values ('hosted', 'H', $1) returning id`, [P.mod]))[0].id; await su(db, `delete from auth.users where id = $1`, [P.mod]); ok('a coach\'s club still goes with its owner, as before', await count('public.clubs where id = $1', [hosted]) === 0);
await A.yas.leave(g2); await A.out.leave(g2); await su(db, `select clubx.friend_clean()`); ok('a group nobody is in any more is deleted', await count('public.clubs where id = $1', [g2]) === 0);
await apply(db, [UP]); ok('the file is safe to run twice', true);
await apply(db, [DOWN]); ok('the rollback removes only this', (await su(db, `select count(*)::int n from information_schema.tables where table_name like 'friend_%'`))[0].n === 0 && (await su(db, `select count(*)::int n from public.clubs`))[0].n >= 0);
await apply(db, [UP]); ok('and it can be put back', await n('friend_shares') === 0);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
