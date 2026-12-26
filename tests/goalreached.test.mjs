// Goal reached (owner's brief §4, 17 Dec 2026): js/membership.js options, each previewed before anything changes.
// Run: TZ=Asia/Dubai node tests/goalreached.test.mjs
// Gaps reproduced before the fix: "Finish" left no plan summary (only "you can export them in Settings"); "Check in
// less often" changed the preference with no preview of where it is stored or who sees it; "Keep my routine" and "Try
// something new" had no preview at all (goalPreview did not exist).
import * as M from '../js/membership.js';
let n = 0, f = 0; const ok = (m, c) => { n++; if (!c) { f++; console.log('FAIL', m); } else console.log('ok  ', m); };

const NOW = new Date(2026, 11, 17, 10).getTime(), D = 864e5;
// 26 Dec 2026: the sample sets now carry reps, as every set the app saves does. Since the shared rule of that day
// (js/evidence.js validSet, 29e829dc) a set with no reps, time or distance is not proof of training; check 4b2 pins that.
const mk = () => ({ plan: { days: [1, 3, 5], minutes: 40 }, sessions: [{ at: NOW - 2 * D, ex: 'squat', reps: 8 }, { at: NOW - 4 * D, ex: 'row', reps: 10 }, { at: NOW - 40 * D, ex: 'row', reps: 10 }, { at: NOW - D, ex: 'x', reps: 8, demo: true }],
  membership: { source: 'fixture', name: 'Coaching', status: 'active', price: { amount: 100, currency: 'AED', interval: 'month' } } });
ok('0 the goal preview exists', typeof M.goalPreview === 'function');
const prev = (S, c, o) => (M.goalPreview ? M.goalPreview(S, c, NOW, o) : null);

const keep = prev(mk(), 'keep');
ok('1a "Keep my routine" previews maintenance: the same days and minutes', /Monday, Wednesday, Friday, about 40 minutes/.test(keep?.lines?.[0] || '') && /maintenance/i.test(keep?.lines?.join(' ') || ''));
ok('1b nothing changes on preview', (() => { const S = mk(), b = JSON.stringify(S); prev(S, 'keep'); prev(S, 'less'); prev(S, 'finish'); return JSON.stringify(S) === b; })());

const nw = prev(mk(), 'new', { goalOptions: [{ id: 'strength', label: 'Get stronger' }], goalText: 'Squat my bodyweight' });
ok('2a "Try something new" shows relevant next goals and their words', nw?.goalOptions?.length === 1 && /Squat my bodyweight/.test(nw.lines[0]));
ok('2b …and says nothing changes until they pick', /before anything changes|Nothing changes until/.test(nw?.lines?.join(' ') || ''));

const lessLocal = prev(mk(), 'less', { synced: false }), lessSync = prev({ ...mk(), contactPrefs: { checkIn: 'weekly' } }, 'less', { synced: true });
ok('3a "Check in less" shows now and after', /Now: As agreed with QK\. After: Monthly\./.test(lessLocal?.lines?.[0] || '') && /Now: Weekly\. After: Monthly\./.test(lessSync?.lines?.[0] || ''));
ok('3b …where it is kept: this phone only when not signed in', /this phone only/.test(lessLocal?.lines?.[1] || '') && !/after your next sync/.test(lessLocal?.lines?.[1] || ''));
ok('3c …and that the team sees it after the next sync when connected', /after your next sync/.test(lessSync?.lines?.[1] || ''));
ok('3d confirming sets monthly and nothing else', (() => { const S = mk(), b = JSON.stringify(S.membership); M.afterGoal(S, 'less', NOW); return S.contactPrefs.checkIn === 'monthly' && JSON.stringify(S.membership) === b; })());

const fin = prev(mk(), 'finish', { goalText: 'Squat my bodyweight' });
ok('4a "Finish" previews a private plan summary', !!fin?.summary?.private && /Your plan to keep/.test(fin.summary.text));
ok('4b …with the last verified progress from real sessions only (demo ignored, 2 days in 4 weeks)', /2 training days logged in the last 4 weeks/.test(fin?.summary?.text || ''));
ok('4b2 …and an empty or deleted set adds no training day', (() => { const S = mk(); S.sessions.push({ at: NOW - 6 * D, ex: 'row' }, { at: NOW - 7 * D, ex: 'row', reps: 0 }, { at: NOW - 8 * D, ex: 'row', reps: 8, deleted: true }); return /2 training days logged in the last 4 weeks/.test(prev(S, 'finish', {})?.summary?.text || ''); })());
ok('4c …the next steps from their own plan, and a voluntary way back', /Keep training on Monday, Wednesday, Friday/.test(fin?.summary?.text || '') && /Coming back: open Shred any time/.test(fin?.summary?.text || ''));
ok('4d …no sessions logged: says so, never invents a figure', /no sessions logged/i.test(prev({ plan: {} }, 'finish')?.summary?.text || ''));
ok('4e confirming keeps the summary on the phone (S.goalNext.summary)', (() => { const S = mk(); M.afterGoal(S, 'finish', NOW, { goalText: 'Squat my bodyweight' }); return /Goal reached: Squat my bodyweight/.test(S.goalNext.summary || ''); })());

ok('5a every preview says billing is untouched', ['keep', 'new', 'less', 'finish'].every(c => (prev(mk(), c)?.lines || []).includes(M.NO_BILLING)));
ok('5b no choice changes the membership', ['keep', 'new', 'less', 'finish'].every(c => { const S = mk(), b = JSON.stringify(S.membership); M.afterGoal(S, c, NOW); return JSON.stringify(S.membership) === b; }));
ok('5c the same words for every client, whatever their membership', JSON.stringify(prev({ ...mk(), membership: null }, 'keep')) === JSON.stringify(prev(mk(), 'keep')));
ok('5d no banned or sales words', !['keep', 'new', 'less', 'finish'].some(c => /accurate|validated|diagnos|treat|cure|unlock|elevate|upgrade|offer|discount|premium/i.test(JSON.stringify(prev(mk(), c)))));

console.log(f ? `goalreached: ${f} FAILED of ${n}` : `goalreached: all ${n} pass`); if (f) process.exit(1);
