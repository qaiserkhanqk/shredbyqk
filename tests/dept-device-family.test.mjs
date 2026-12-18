// Department check: device and backend, family and genetics (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Pins current behaviour only. The DST checks switch the process time zone to
// London (UAE and Pakistan have no clock change, so the main suites never see one).
// Run: TZ=Asia/Dubai node tests/dept-device-family.test.mjs
import fs from 'node:fs';
import * as WS from '../js/workoutsync.js';
import * as F from '../js/family.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');

/* ---------- Workout sync: replaced accounts, failed acknowledgement, retries ---------- */
const clock = { seq: 0 }, base = { device: 'phone', account: 'A', workoutId: 'w1' };
const ops = [WS.op(clock, base, { type: 'start', name: 'Legs' }), WS.op(clock, base, { type: 'addExercise', exId: 'e1', key: 'squat', name: 'Squat' }),
  WS.op(clock, base, { type: 'logSet', exId: 'e1', setId: 's1', kg: 60, reps: 5 })];
const m1 = WS.merge([], ops, 'A'), m2 = WS.merge(m1.log, ops, 'A');
ok('a retried batch adds nothing the second time', m2.added === 0);
const other = WS.merge(m1.log, [WS.op(clock, { ...base, account: 'B' }, { type: 'logSet', exId: 'e1', setId: 's9', kg: 100, reps: 1 })], 'A');
ok('a replaced or different account\'s operations are dropped, not merged', other.added === 0 && other.dropped.length === 1);
ok('a failed acknowledgement: unacknowledged changes are dropped on sign-out, acknowledged history kept', WS.revoke(m1.log, new Set([ops[0].opId])).length === 1);
/* ---------- DST (London): week and day keys stay on the right calendar day ---------- */
process.env.TZ = 'Europe/London';
const LB = await import('../js/leaderboard.js?london');
const H = await import('../js/hybrid.js?london');
ok('DST start (29 Mar 2026): Sunday 23:30 is still in the week of Monday 23 March', LB.weekKey(new Date(2026, 2, 29, 23, 30).getTime()) === '2026-03-23');
ok('DST end (25 Oct 2026): Sunday 23:30 is still in the week of Monday 19 October', LB.weekKey(new Date(2026, 9, 25, 23, 30).getTime()) === '2026-10-19');
ok('adding a day across the clock change lands on the next date', H.addDaysIso('2026-10-24', 1) === '2026-10-25' && H.addDaysIso('2026-10-25', 1) === '2026-10-26' && H.addDaysIso('2026-03-28', 2) === '2026-03-30');
process.env.TZ = 'Asia/Dubai';
/* ---------- Family history: access, deletion, sync boundaries, no inference ---------- */
const kid = { profile: { age: 15 } };
ok('under 18: family history cannot be saved', F.save(kid, 'reported', [{ who: 'mother', k: 'diabetes' }], { kept: true }) === null && !kid.family);
const S = { profile: { age: 34 } };
F.save(S, 'reported', [{ who: 'father', k: 'heart', age: 'before50' }], { kept: true });
ok('an adult can save a reported row', F.history(S).status === 'reported', F.history(S));
ok('sharing with the coach is off until the person turns it on', F.sharesCoach(S) === false);
ok('using it in the plan is off until the person turns it on', F.usesPlan(S) === false);
ok('"forget" deletes every family entry from the phone', F.forget(S) === true && !('family' in S) && F.history(S).status !== 'reported');
// Sync boundary, read from the source: family data is read only by the family files; nothing uploads it.
const readers = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && /S\.family\b|S\?\.family\b|sharesCoach\(/.test(src(f)));
ok('only js/family.js and js/family-ui.js read family history (no sync, referral, board or coach path)', readers.sort().join() === 'family-ui.js,family.js', readers);
// BRCA appears only as the key of a published screening guideline (USPSTF 2019) for the doctor list.
ok('no genetic result is inferred: no carrier, gene result, risk figure or score in the family module', !/\b(carrier of|you carry|gene test result|genetic risk|polygenic|risk score|APOE)\b/i.test(src('family.js')));
// Audit finding F1: the screen offers "Share the condition names with my coach" and js/family.js has forCoach(), but
// no other file calls it, so nothing is sent. Safe (nothing leaks) but the switch does nothing yet.
const callers = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'family.js' && /\b(F|FAM|FH|family)\.forCoach\(/.test(src(f)));
// 18 Dec 2026: F1 fixed. The switch is now a preview (exact fields, destination) and an approval; sync.js sends the
// approved snapshot through family.js shareForSync (tests/family-share.test.mjs). forCoach() is still only called
// inside family.js.
ok('F1 fixed: the approved share goes through the coach sync (shareForSync), forCoach stays inside family.js', /export function forCoach/.test(src('family.js')) && callers.length === 0 && /shareForSync\(S\)/.test(src('sync.js')) && /export function sharePreview/.test(src('family.js')), callers);
const nullShare = (() => { const x = { profile: { age: 40 } }; F.save(x, 'reported', [{ who: 'mother', k: 'diabetes' }], { kept: true }); return F.forCoach(x); })();
ok('forCoach() gives nothing while sharing is off', nullShare === null);
ok('cycle information never goes to a coach: sync.js sends cycle_flag as null only', /cycle_flag: null/.test(src('sync.js')) && !/cycle_flag: (?!null)/.test(src('sync.js')));
console.log(fail ? `dept-device-family: ${fail} of ${pass + fail} FAILED` : `dept-device-family: all ${pass} pass`);
process.exit(fail ? 1 : 0);
