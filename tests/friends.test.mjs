// Friends and moments, the phone's rules (js/community/friends.js; 1 Jan 2027, QK: "yes, build moments and friends").
// The server's rules are tested in tests/club-friends.pglite.mjs. Run: TZ=Asia/Dubai node tests/friends.test.mjs
import { readFileSync } from 'node:fs';
import * as FR from '../js/community/friends.js';
import * as F from '../js/community/flags.js';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got)); } };
const NOW = new Date(2026, 11, 10, 18, 0).getTime(), D = '2026-12-10', H = 3600e3;
const base = (x = {}) => ({ profile: { age: 32, sex: 'male', ageBand: '18+' }, sessions: [], loads: [], readiness: [], plan: { days: [] }, ...x });
/* ---------- who ---------- */
ok('an adult may use it', FR.allowed(base()));
ok('never under 18, and never when the age is not known', !FR.allowed(base({ profile: { age: 17 } })) && !FR.allowed(base({ profile: {} })) && !FR.allowed({}));
/* ---------- which numbers ---------- */
ok('four numbers and no others', FR.KINDS.map(k => k.id).join() === 'sleep,recovery,effort,streak');
{
  const S = base({ loads: [{ at: NOW - 2 * H, rpe: 7, minutes: 40, kind: 'gym' }, { at: NOW - H, rpe: 3, minutes: 20, kind: 'rehab' }],
    sleepLog: { nights: { [D]: { sleepH: 7, at: NOW - 10 * H } } }, moodLog: [{ day: D, at: NOW, mood: 1 }], scans: [{ weight: 80 }], bloods: [{ id: 'x' }] });
  const all = FR.numbers(S, FR.KINDS.map(k => k.id), NOW);
  ok('effort is today\'s training points, with rehab left out', all.effort === 280, all);
  ok('nothing but the four can come out', Object.keys(all).every(k => ['sleep', 'recovery', 'effort', 'streak'].includes(k)) && Object.values(all).every(v => Number.isInteger(v) && v >= 0), all);
  ok('hours she typed are shared', all.sleep === 100, all);
  const night = (o = {}) => ({ end: NOW - 10 * H, start: NOW - 17 * H, asleepMin: 420, sourceName: 'Watch', tz: undefined, ...o }), health = { data: { nights: { [D]: night() } } };
  ok('sleep from Apple Health never is: recorded only, or a check-in saved as it was filled in from it', !('sleep' in FR.numbers(base({ health }), ['sleep'], NOW)) && !('sleep' in FR.numbers(base({ health, readiness: [{ at: NOW - 9 * H, sleepH: 7, sleepFrom: 'device' }] }), ['sleep'], NOW)) && !('sleep' in FR.numbers(base({ readiness: [{ at: NOW - 9 * H, sleepH: 7, sleepFrom: 'device' }] }), ['sleep'], NOW)));
  ok('last night\'s only: a night typed two days ago is not today\'s', !('sleep' in FR.numbers(base({ sleepLog: { nights: { '2026-12-08': { sleepH: 7, at: NOW - 58 * H } } } }), ['sleep'], NOW)));
  ok('only the numbers asked for', Object.keys(FR.numbers(S, ['effort'], NOW)).join() === 'effort' && !Object.keys(FR.numbers(S, [], NOW)).length);
  ok('a number nobody has is left out, never a zero', !('recovery' in all) && !('effort' in FR.numbers(base(), ['effort'], NOW)) && !('sleep' in FR.numbers(base(), ['sleep'], NOW)));
  ok('an unknown kind is ignored', !Object.keys(FR.numbers(S, ['mood', 'weight', 'cycle', 'bloods', '__proto__'], NOW)).length);
  ok('under 18: no numbers at all', !Object.keys(FR.numbers({ ...S, profile: { age: 16 } }, ['effort'], NOW)).length);
}
ok('sleep is hours against the usual need, never over 100', FR.sleepPct(7, 32) === 100 && FR.sleepPct(3.5, 32) === 50 && FR.sleepPct(11, 32) === 100 && FR.sleepPct(null, 32) === null);
/* ---------- the list ---------- */
{
  const P = (name, day, me) => ({ id: name, name, me: !!me, theirs: day ? { sleep: { val: 80, day } } : {}, mine: [] });
  const l = FR.listed([P('Zed', null), P('Me', D, 1), P('Yas', '2026-12-09'), P('Ali', D)], D);
  ok('you are not in the list; today\'s numbers come first, then yesterday\'s, then none', l.map(x => x.name).join() === 'Ali,Yas,Zed', l);
  ok('a number from yesterday says so', FR.dayWord('2026-12-09', D) === 'yesterday' && FR.dayWord(D, D) === '');
}
/* ---------- moments ---------- */
{
  const S = base({ acts: { log: [{ id: 'a', kind: 'activity', activity: 'padel', start: NOW - 3 * H, mins: 60 }, { id: 'b', kind: 'activity', activity: 'physio', start: NOW - 5 * H, mins: 30 }, { id: 'c', kind: 'activity', activity: 'breathing', start: NOW - 6 * H, mins: 10 }, { id: 'd', kind: 'activity', activity: 'cycling', start: NOW - 90 * H, mins: 30 }] } });
  const m = FR.shareable(S, NOW);
  ok('a recent activity can carry a photo', m.some(x => x.what === 'padel' && x.mins === 60 && x.day === D), m);
  ok('an activity from Apple Health never can, whatever it was', !FR.shareable(base({ outside: [{ uuid: 'u', activity: 'cycling', label: 'Cycling', start: NOW - 2 * H, end: NOW - H, mins: 60, source: 'Watch' }] }), NOW).length);
  ok('physical therapy, recovery and breathing never can', !m.some(x => ['physio', 'breathing', 'recovery', 'massage', 'other'].includes(x.what)), m);
  ok('nor one from days ago', !m.some(x => x.what === 'cycling'), m);
  ok('heart rate and calories are not in it', m.every(x => Object.keys(x).sort().join() === 'day,id,label,mins,what'), m);
  ok('under 18: nothing to share', !FR.shareable({ ...S, profile: { age: 15 } }, NOW).length);
  ok('no photo or nobody picked: not ready', !FR.ready({ photo: 'x', to: [] }) && !FR.ready({ photo: null, to: ['a'] }) && FR.ready({ photo: 'x', to: ['a'], act: m[0] }));
  ok('a big photo is made smaller, keeping its shape; a small one is left', JSON.stringify(FR.fit(4000, 3000)) === JSON.stringify({ w: 1080, h: 810 }) && FR.fit(600, 400).w === 600);
}
/* ---------- the switch and the files ---------- */
ok('ships off, and needs its own server switch', F.CLUB_FLAGS.clubFriends === false && F.SERVER_SWITCH.clubFriends === 'f1');
const sql = readFileSync(new URL('../supabase/migrations/20270101_club_friends.sql', import.meta.url), 'utf8');
ok('the server refuses the same private activities', FR.PRIVATE_ACTS.every(k => new RegExp(`'${k}'`).test(sql)));
ok('the server knows the same four numbers', /check \(kind in \('sleep', 'recovery', 'effort', 'streak'\)\)/.test(sql));
/* ---------- the daily clean-up and removing a friend (QK, 1 Jan 2027) ---------- */
const down = readFileSync(new URL('../supabase/migrations/rollback/20270101_club_friends_down.sql', import.meta.url), 'utf8');
ok('the server file sets up one daily clean-up, and the rollback stops it', /cron\.schedule\('club-friends-daily', '\d+ \d+ \* \* \*'/.test(sql) && /cron\.unschedule/.test(down) && /drop function if exists clubx\.friend_clean/.test(down));
ok('Remove is offered only to the person who runs the group, and never for yourself', FR.canRemove({ lead: true }, { id: 'a', me: false }) && !FR.canRemove({ lead: false }, { id: 'a', me: false }) && !FR.canRemove({ lead: true }, { id: 'b', me: true }) && !FR.canRemove(null, { id: 'a' }) && !FR.canRemove({}, { id: 'a' }));
/* ---------- the moderator page and the policy (QK, 1 Jan 2027) ---------- */
{
  const { modHTML } = await import('../js/community/friends-moderate.js'), M = (d, pics = {}) => modHTML(d, pics);
  const h = M({ items: [{ id: 'r1', kind: 'moment', n: 2, at: '2026-12-10T08:00:00Z', words: '<b>x</b>' }, { id: 'r2', kind: 'comment', n: 1, at: '2026-12-10T08:00:00Z', words: 'Rude words' }], own: 1 });
  ok('each report can be removed or kept, and its words are shown as plain text', ['r1', 'r2'].every(i => h.includes(`data-fm="remove:${i}"`) && h.includes(`data-fm="keep:${i}"`)) && h.includes('&lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b>') && /Reported 2 times/.test(h));
  ok('a photo stays closed until it is asked for', h.includes('data-fm="photo:r1"') && !/<img/.test(h) && !h.includes('photo:r2') && /<img/.test(M({ items: [{ id: 'r1', kind: 'moment', n: 1, at: '2026-12-10T08:00:00Z' }], own: 0 }, { r1: 'AAAA' })));
  ok('a report about the moderator\'s own post goes to somebody else', /another moderator/i.test(h) && /nothing to review/i.test(M({ items: [], own: 0 })));
  // 2 Jan 2027: friends is off, so its words are held in docs/community/friends-policy.patch and the live policy says nothing about it
  // (tests/whoop-join.test.mjs). Turning the switch on means applying that patch, and then these read the same words on the page.
  const held = readFileSync(new URL('../docs/community/friends-policy.patch', import.meta.url), 'utf8').split('\n').filter(l => /^[ +](?!\+\+)/.test(l)).map(l => l.slice(1)).join('\n'), pol = (held + ' ' + readFileSync(new URL('../privacy.html', import.meta.url), 'utf8')).replace(/\s+/g, ' '); // what the whole policy will say
  ok('the policy says what friends see, that it starts off, how long it is kept, who moderates and how to delete it', ['Sharing with friends', 'Everything starts off', '30 days', 'moderator', 'Delete my community data', 'screenshot'].every(w => pol.includes(w)));
  ok('and says that nothing from Apple Health goes to friends', /Nothing from Apple Health is shared with friends/.test(pol) && /Nothing else from Apple Health leaves your phone/.test(pol) && !/Sleep for a friend/.test(pol));
  ok('and what happens to a deleted post that was reported, and who can be suspended', /a moderator can still see it until/.test(pol) && /suspend/.test(pol));
  const says = k => held.split(`<key>${k}</key>`)[1].split('</string>')[0];
  ok('the iPhone\'s photo and camera questions say a photo can go to friends', ['NSPhotoLibraryUsageDescription', 'NSCameraUsageDescription'].every(k => /share a photo with friends, it is sent to our server/.test(says(k))));
  ok('a report carries a reason the person chose', FR.REASONS.map(r => r.id).join() === 'unkind,unsafe,spam,wrong,other' && FR.REASONS.every(r => r.label) && /Unkind/.test(M({ items: [{ id: 'r1', kind: 'comment', n: 1, at: '2026-12-10T08:00:00Z', words: 'x', why: ['unkind'] }], own: 0 })) && h.includes('data-fm="suspend:r1"'));
  ok('the server keeps moderators on its own list', /create table if not exists public\.friend_moderators/.test(sql) && !/insert into public\.friend_moderators/.test(sql));
}
/* the photo check (js/community/photo-check.js) and the moderators' phone alert (tools/push-checkins.mjs), 1 Jan 2027 */
{
  const PC = await import('../js/community/photo-check.js').catch(() => ({})), PU = await import('../tools/push-checkins.mjs');
  const s = (o = {}) => ({ neutral: 0, drawing: 0, sexy: 0, porn: 0, hentai: 0, ...o }), tryIt = async load => { try { await PC.checkPhoto({}, load); return 'ok'; } catch (e) { return e.message; } };
  ok('an explicit photo is refused, real or drawn, and when the two only add up to it', ['porn', 'hentai'].every(k => PC.refused?.(s({ [k]: 0.9 }))) && PC.refused(s({ porn: 0.3, hentai: 0.3, neutral: 0.4 })));
  ok('an ordinary photo passes, and so does one that only looks a little revealing, like a swim or a shirtless run', PC.refused?.(s({ neutral: 1 })) === false && PC.refused(s({ neutral: 0.4, sexy: 0.6 })) === false);
  ok('a very revealing one is refused', PC.refused?.(s({ sexy: 0.95, neutral: 0.05 })) === true);
  ok('an answer that makes no sense counts as refused', [null, {}, s({ porn: NaN }), s(), { neutral: 1 }].every(x => PC.refused?.(x) === true));
  ok('no checker, a broken one and a silent one all stop the photo', await tryIt(async () => { throw new Error('x'); }) === 'no-check' && await tryIt(async () => async () => { throw new Error('x'); }) === 'no-check' && await tryIt(async () => null) === 'no-check');
  ok('checked: explicit stops, ordinary goes on', await tryIt(async () => async () => s({ porn: 1 })) === 'refused' && await tryIt(async () => async () => s({ neutral: 1 })) === 'ok');
  const pcSrc = ['photo-check', 'photo-model'].map(f => { try { return readFileSync(new URL(`../js/community/${f}.js`, import.meta.url), 'utf8'); } catch { return 'fetch('; } }).join('');
  ok('the check sends nothing anywhere and keeps no result: it only reads its own files from the app', (pcSrc.match(/fetch\(/g) || []).length === 1 && pcSrc.includes('fetch(at(f))') && pcSrc.includes('new URL(`../../models/photo-check/${f}`, import.meta.url)') && !/XMLHttp|sendBeacon|localStorage|indexedDB|https?:\/\//.test(pcSrc));
  const log = [], dep = (o = {}) => ({ day: '2027-01-01', rpc: async (n, a) => { log.push([n, a]); return n === 'club_friend_alerts' ? [{ user_id: 'm1', n: 2 }, { user_id: 'm2', n: 1 }, { user_id: 'm3', n: 1 }] : null; }, get: async q => (/push_subs/.test(q) ? [{ client_id: 'm1', endpoint: 'e1' }, { client_id: 'm1', endpoint: 'dead' }, { client_id: 'm2', endpoint: 'e2' }, { client_id: 'm3', endpoint: 'e3' }] : [{ id: 'm3', notify: 'off' }]), push: async (sub, msg) => { log.push(['push', sub.endpoint, msg]); return sub.endpoint === 'e1' ? 201 : sub.endpoint === 'dead' ? 410 : 500; }, drop: async e => log.push(['drop', e]), ...o });
  const r = await PU.reportAlerts?.(dep()), pushed = log.filter(x => x[0] === 'push');
  ok('each moderator\'s phones are told, except somebody who turned notifications off', pushed.map(x => x[1]).join() === 'e1,dead,e2', pushed);
  ok('the lock screen gives nothing away, and the tap opens the reports', pushed.length && pushed.every(x => x[2].title === 'Shred' && !/report|photo|friend|\d/i.test(x[2].body) && x[2].url === './coach.html#reports'));
  ok('only somebody really reached counts as told; a dead phone is forgotten', JSON.stringify(log.find(x => x[0] === 'club_friend_alerted')?.[1]) === '{"who":["m1"]}' && log.some(x => x[0] === 'drop' && x[1] === 'dead') && r?.sent === 1);
  log.length = 0; await PU.reportAlerts?.(dep({ rpc: async n => { log.push([n]); return []; } })); ok('nothing waiting: nothing sent and nobody marked', log.length === 1);
  ok('a server without this feature is left alone; any other fault is not hidden', (await PU.reportAlerts?.(dep({ rpc: async () => { throw Object.assign(new Error('x'), { status: 404 }); } })))?.sent === 0 && await Promise.resolve().then(() => PU.reportAlerts(dep({ rpc: async () => { throw Object.assign(new Error('x'), { status: 500 }); } }))).then(() => false, e => e.status === 500));
  const pol = readFileSync(new URL('../docs/community/friends-policy.patch', import.meta.url), 'utf8').replace(/\n[+ ]/g, ' ').replace(/\s+/g, ' ');
  ok('the policy says the photo is checked on the phone', /checks each photo on your phone/.test(pol));
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
