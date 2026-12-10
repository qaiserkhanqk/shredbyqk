// "Your picture" (js/picture.js): the "N of M connected" count, each source's status, and the bloods loop.
// Run: node tests/picture.test.mjs
import * as P from '../js/picture.js';
import * as B from '../js/bloods.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date(2026, 11, 10, 12).getTime(), DAY = 864e5;
const dk = t => B.dayKey(t);
const row = (p, id) => p.rows.find(r => r.id === id);

// Nothing yet: a man on the website. Apple Health is shown but can't be connected there, so it isn't counted.
const empty = P.picture({ profile: { sex: 'male' } }, { now: NOW, platform: null });
check('new person on the website: 0 of 6 (sleep, bloods, weight, fitness age, skin, hair; the strength-test row went with the Your checks card)', empty.connected === 0 && empty.total === 6, `${empty.connected}/${empty.total}`);
check('website: Apple Health is listed as "iPhone app only", not counted', row(empty, 'health').state === 'app' && /iPhone/.test(row(empty, 'health').status));
check('cycle row hidden for men with tracking off; joints diary hidden until used', !row(empty, 'cycle') && !row(empty, 'joints'));
check('every "not yet" row answers the cost inline ("Free. About …")', empty.rows.filter(r => r.state === 'off').every(r => /^Free/.test(r.friction) && /minute|second/.test(r.friction)));
check('the next thing to connect is the first one not yet connected', empty.next && empty.next.id === 'sleep');

// In the iPhone app: Apple Health counts.
const ios = P.picture({ profile: { sex: 'male' } }, { now: NOW, platform: 'ios' });
check('iPhone app: Apple Health counts (0 of 7)', ios.total === 7 && row(ios, 'health').state === 'off' && row(ios, 'health').title === 'Apple Health');
check('Android app: the row is called Health Connect', P.picture({}, { now: NOW, platform: 'android' }).rows[0].title === 'Health Connect');

// A fuller picture, with some old data.
const S = {
  profile: { sex: 'female' },
  health: { granted: ['sleep'], at: NOW - 2 * DAY, data: { nights: { [dk(NOW - DAY)]: { asleepMin: 420 } } } },
  readiness: [],
  longevity: { bloods: [{ id: 'vitd', si: 50, unit: 'nmol/L', at: NOW - 400 * DAY }], tests: [{ id: 'pushups', value: 12, at: NOW - 10 * DAY }, { id: 'waist', value: 80, at: NOW - DAY }] },
  food: { weights: [{ at: NOW - 3 * DAY, kg: 64 }] },
  fitage: [{ at: NOW - 100 * DAY, fitnessAge: 30 }],
  skinCheck: { checks: [] },
  beauty: { hair: { pulls: [{ at: NOW - 5 * DAY, r: 'few' }] } },
  joints: { diary: { [dk(NOW - 30 * DAY)]: { pain: 3 } }, flares: [] },
};
const p = P.picture(S, { now: NOW, platform: 'ios', cycleOn: true });
check('fuller picture: the right sources apply (cycle for a woman, joints diary because it was used)', p.total === 9 && !!row(p, 'cycle') && !!row(p, 'joints'), `${p.total}`);
check('connected = up to date + out of date: 8 of 9', p.connected === 8 && p.upToDate === 5 && p.stale === 3, `${p.connected} ${p.upToDate} ${p.stale}`);
check('Apple Health read 2 days ago: connected', row(p, 'health').state === 'on' && /2 days ago/.test(row(p, 'health').status));
check('sleep from the watch counts even with no morning check-in', row(p, 'sleep').state === 'on');
check('bloods 400 days old: out of date, opens the Bloods screen', row(p, 'bloods').state === 'stale' && row(p, 'bloods').go === 'bloods' && /Out of date/.test(row(p, 'bloods').status));
check('no strength-test row any more (Your checks card removed); the saved tests stay', !row(p, 'strength') && S.longevity.tests.length === 2);
check('fitness age 100 days ago: out of date', row(p, 'fitage').state === 'stale');
check('skin check never done: not yet', row(p, 'skin').state === 'off' && row(p, 'skin').go === 'skincheck');
check('hair pull test counts as hair data', row(p, 'hair').state === 'on');
check('cycle tracking on: connected, opens the Cycle tab', row(p, 'cycle').state === 'on' && row(p, 'cycle').go === 'cycle');
check('joints diary last used a month ago: out of date', row(p, 'joints').state === 'stale');
const off = P.picture(S, { now: NOW, platform: 'ios', cycleOn: false });
check('cycle tracking off for a woman: not yet, and it opens Settings', row(off, 'cycle').state === 'off' && row(off, 'cycle').go === 'progress' && row(off, 'cycle').focus === '#profileCard');
check('scale weigh-ins from body scans count too', P.picture({ scans: [{ at: NOW - DAY, weight: 70 }] }, { now: NOW }).rows.find(r => r.id === 'weight').state === 'on');
check('weight 20 days old: out of date (weekly check-in missed)', P.picture({ food: { weights: [{ at: NOW - 20 * DAY, kg: 70 }] } }, { now: NOW }).rows.find(r => r.id === 'weight').state === 'stale');
check('every row knows where to go', p.rows.every(r => typeof r.go === 'string' && r.go.length));

// Wording: it measures completeness, never health.
const words = JSON.stringify(P.SOURCES.map(s => s.friction)) + JSON.stringify(p.rows.map(r => r.status));
check('no health score, diagnosis or promise in the wording', !/score|out of 100|healthy|diagnos|cure|treat|prevent|accurate|validated/i.test(words));
check('British spelling and plain words in the loop line', !/analyze|color|center/i.test(P.loopLine({ step: 1, dueAt: NOW + 30 * DAY }, NOW)));

// Ages
check('ago(): today, yesterday, days, weeks, months', P.ago(NOW, NOW) === 'today' && P.ago(NOW - DAY, NOW) === 'yesterday' && P.ago(NOW - 5 * DAY, NOW) === '5 days ago' && P.ago(NOW - 21 * DAY, NOW) === '3 weeks ago' && P.ago(NOW - 120 * DAY, NOW) === '4 months ago');

// Bloods loop: Upload → Act → Retest → See the change.
const r = (id, si, at) => ({ id, si, unit: B.marker(id).units[0], at });
let l = P.bloodLoop([], 'male', NOW);
check('no reports: at Upload', l.step === 0 && l.done.every(x => !x));
l = P.bloodLoop([r('vitd', 40, NOW - 20 * DAY)], 'male', NOW);
check('one report 20 days ago: at Act, retest in about 9 weeks', l.step === 1 && l.done[0] && /about 9 weeks/.test(P.loopLine(l, NOW)), P.loopLine(l, NOW));
l = P.bloodLoop([r('vitd', 40, NOW - 100 * DAY)], 'male', NOW);
check('one report 100 days ago: at Retest', l.step === 2 && l.done[0] && l.done[1] && !l.done[3] && /retest/i.test(P.loopLine(l, NOW)));
const two = [r('vitd', 40, NOW - 120 * DAY), r('ferritin', 30, NOW - 120 * DAY), r('vitd', 70, NOW - 10 * DAY), r('ferritin', 30.1, NOW - 10 * DAY)];
l = P.bloodLoop(two, 'male', NOW);
check('two reports, the newest recent: at See the change, 1 result moved', l.step === 3 && l.reports === 2 && l.changed === 1 && /1 result moved/.test(P.loopLine(l, NOW)), JSON.stringify(l));
l = P.bloodLoop(two, 'male', NOW + 90 * DAY);
check('two reports, the newest now old: round again to Retest, the change stays done', l.step === 2 && l.done[3]);
check('loop names are short', P.LOOP.join('|') === 'Upload|Act|Retest|See the change');

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
